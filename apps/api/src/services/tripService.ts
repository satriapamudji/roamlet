import crypto from 'node:crypto';
import {
  calculateEqualSplit,
  computeTripBalances,
  convertToBaseMinor,
  formatMoney,
  getOfflineFxRate,
  type BotChatMessage,
  type BotInlineButton,
  type CreateExpenseInput,
  type CreateStopInput,
  type CurrencyCode,
  type ExpenseRecord,
  type ItineraryStop,
  type StopCategory,
  type TripDetail,
  type TripMember,
  type TripSummary,
} from '@roamlet/core';
import type { RoamletDb } from '../db/database.js';

export class BotService {
  constructor(private readonly db: RoamletDb) {}

  listMessages(): BotChatMessage[] {
    const rows = this.db
      .prepare(
        `SELECT id, sender_type, sender_user_id, sender_name, text, buttons_json, created_at
         FROM bot_messages ORDER BY created_at ASC`
      )
      .all() as Array<{
      id: string;
      sender_type: 'user' | 'bot';
      sender_user_id: number | null;
      sender_name: string;
      text: string;
      buttons_json: string;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      senderType: r.sender_type,
      senderUserId: r.sender_user_id,
      senderName: r.sender_name,
      text: r.text,
      buttons: JSON.parse(r.buttons_json) as BotInlineButton[],
      createdAt: r.created_at,
    }));
  }

  postBotMessage(text: string, buttons: BotInlineButton[] = []): BotChatMessage {
    const id = `msg-${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO bot_messages (id, sender_type, sender_user_id, sender_name, text, buttons_json, created_at)
         VALUES (?, 'bot', NULL, 'RoamletBot', ?, ?, ?)`
      )
      .run(id, text, JSON.stringify(buttons), createdAt);

    return {
      id,
      senderType: 'bot',
      senderUserId: null,
      senderName: 'RoamletBot',
      text,
      buttons,
      createdAt,
    };
  }

  postUserMessage(userId: number, senderName: string, text: string): BotChatMessage {
    const id = `msg-${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO bot_messages (id, sender_type, sender_user_id, sender_name, text, buttons_json, created_at)
         VALUES (?, 'user', ?, ?, ?, '[]', ?)`
      )
      .run(id, userId, senderName, text, createdAt);

    return {
      id,
      senderType: 'user',
      senderUserId: userId,
      senderName,
      text,
      buttons: [],
      createdAt,
    };
  }
}

export class TripService {
  constructor(
    private readonly db: RoamletDb,
    private readonly bot: BotService
  ) {}

  listTrips(): TripSummary[] {
    const rows = this.db
      .prepare(
        `SELECT t.id, t.title, t.city_id, t.city_name, t.country, t.start_date, t.end_date,
                t.day_count, t.base_currency,
                (SELECT COUNT(*) FROM trip_members m WHERE m.trip_id = t.id) AS member_count,
                (SELECT COUNT(*) FROM itinerary_stops s WHERE s.trip_id = t.id) AS stop_count,
                (SELECT COUNT(*) FROM expenses e WHERE e.trip_id = t.id) AS expense_count
         FROM trips t
         ORDER BY t.start_date ASC`
      )
      .all() as Array<{
      id: string;
      title: string;
      city_id: string;
      city_name: string;
      country: string;
      start_date: string;
      end_date: string;
      day_count: number;
      base_currency: CurrencyCode;
      member_count: number;
      stop_count: number;
      expense_count: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      cityId: r.city_id,
      cityName: r.city_name,
      country: r.country,
      startDate: r.start_date,
      endDate: r.end_date,
      dayCount: r.day_count,
      baseCurrency: r.base_currency,
      memberCount: r.member_count,
      stopCount: r.stop_count,
      expenseCount: r.expense_count,
    }));
  }

  getTripDetail(tripId: string): TripDetail | null {
    const summary = this.listTrips().find((t) => t.id === tripId);
    if (!summary) return null;

    const memberRows = this.db
      .prepare(
        `SELECT trip_id, telegram_user_id, display_name, username, role,
                arrival_at, departure_at, flight_ref, dietary_tags_json, bot_write_access
         FROM trip_members WHERE trip_id = ? ORDER BY arrival_at ASC`
      )
      .all(tripId) as Array<{
      trip_id: string;
      telegram_user_id: number;
      display_name: string;
      username: string;
      role: 'organizer' | 'member';
      arrival_at: string;
      departure_at: string;
      flight_ref: string | null;
      dietary_tags_json: string;
      bot_write_access: number;
    }>;

    const members: TripMember[] = memberRows.map((m) => ({
      tripId: m.trip_id,
      telegramUserId: m.telegram_user_id,
      displayName: m.display_name,
      username: m.username,
      role: m.role,
      arrivalAt: m.arrival_at,
      departureAt: m.departure_at,
      flightRef: m.flight_ref,
      dietaryTags: JSON.parse(m.dietary_tags_json) as string[],
      botWriteAccess: m.bot_write_access === 1,
    }));

    const stopRows = this.db
      .prepare(
        `SELECT id, trip_id, day_number, start_time, end_time, title, neighborhood, category,
                poi_id, lat, lng, notes, created_by_user_id, created_at
         FROM itinerary_stops WHERE trip_id = ?
         ORDER BY day_number ASC, start_time ASC`
      )
      .all(tripId) as Array<{
      id: string;
      trip_id: string;
      day_number: number;
      start_time: string;
      end_time: string;
      title: string;
      neighborhood: string;
      category: StopCategory;
      poi_id: string | null;
      lat: number | null;
      lng: number | null;
      notes: string;
      created_by_user_id: number;
      created_at: string;
    }>;

    const stops: ItineraryStop[] = stopRows.map((s) => ({
      id: s.id,
      tripId: s.trip_id,
      dayNumber: s.day_number,
      startTime: s.start_time,
      endTime: s.end_time,
      title: s.title,
      neighborhood: s.neighborhood,
      category: s.category,
      poiId: s.poi_id,
      lat: s.lat,
      lng: s.lng,
      notes: s.notes,
      createdByUserId: s.created_by_user_id,
      createdAt: s.created_at,
    }));

    const expRows = this.db
      .prepare(
        `SELECT id, trip_id, title, category, currency, amount_minor,
                fx_rate_to_base, base_amount_minor, paid_by_user_id, created_at
         FROM expenses WHERE trip_id = ? ORDER BY created_at DESC`
      )
      .all(tripId) as Array<{
      id: string;
      trip_id: string;
      title: string;
      category: string;
      currency: CurrencyCode;
      amount_minor: number;
      fx_rate_to_base: number;
      base_amount_minor: number;
      paid_by_user_id: number;
      created_at: string;
    }>;

    const splitStmt = this.db.prepare(
      'SELECT telegram_user_id, amount_minor FROM expense_splits WHERE expense_id = ?'
    );

    const expenses: ExpenseRecord[] = expRows.map((e) => ({
      id: e.id,
      tripId: e.trip_id,
      title: e.title,
      category: e.category,
      currency: e.currency,
      amountMinor: e.amount_minor,
      fxRateToBase: e.fx_rate_to_base,
      baseAmountMinor: e.base_amount_minor,
      paidByUserId: e.paid_by_user_id,
      splits: (
        splitStmt.all(e.id) as Array<{ telegram_user_id: number; amount_minor: number }>
      ).map((sp) => ({
        telegramUserId: sp.telegram_user_id,
        amountMinor: sp.amount_minor,
      })),
      createdAt: e.created_at,
    }));

    const balances = computeTripBalances(members, expenses, summary.baseCurrency);

    return {
      ...summary,
      members,
      stops,
      expenses,
      balances,
    };
  }

  addStop(
    tripId: string,
    input: CreateStopInput,
    actor: { id: number; name: string }
  ): ItineraryStop | null {
    const trip = this.getTripDetail(tripId);
    if (!trip) return null;

    const id = `stop-${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO itinerary_stops (
           id, trip_id, day_number, start_time, end_time, title, neighborhood, category,
           poi_id, lat, lng, notes, created_by_user_id, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        tripId,
        input.dayNumber,
        input.startTime,
        input.endTime,
        input.title,
        input.neighborhood,
        input.category,
        input.poiId ?? null,
        input.lat ?? null,
        input.lng ?? null,
        input.notes,
        actor.id,
        createdAt
      );

    this.bot.postBotMessage(
      `📍 ${actor.name} added to ${trip.title} (Day ${input.dayNumber}, ${input.startTime}): ${input.title} (${input.neighborhood}).`,
      [{ text: `Open Day ${input.dayNumber}`, startParam: tripId }]
    );

    return {
      id,
      tripId,
      dayNumber: input.dayNumber,
      startTime: input.startTime,
      endTime: input.endTime,
      title: input.title,
      neighborhood: input.neighborhood,
      category: input.category,
      poiId: input.poiId ?? null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      notes: input.notes,
      createdByUserId: actor.id,
      createdAt,
    };
  }

  addExpense(
    tripId: string,
    input: CreateExpenseInput,
    actorName: string
  ): ExpenseRecord | null {
    const trip = this.getTripDetail(tripId);
    if (!trip) return null;

    const id = `exp-${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = new Date().toISOString();
    const fxRateToBase = getOfflineFxRate(input.currency, trip.baseCurrency);
    const baseAmountMinor = convertToBaseMinor(
      input.amountMinor,
      input.currency,
      trip.baseCurrency,
      fxRateToBase
    );
    const splits = calculateEqualSplit(input.amountMinor, input.participantUserIds);

    const write = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO expenses (
             id, trip_id, title, category, currency, amount_minor,
             fx_rate_to_base, base_amount_minor, paid_by_user_id, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          tripId,
          input.title,
          input.category,
          input.currency,
          input.amountMinor,
          fxRateToBase,
          baseAmountMinor,
          input.paidByUserId,
          createdAt
        );

      const splitStmt = this.db.prepare(
        'INSERT INTO expense_splits (expense_id, telegram_user_id, amount_minor) VALUES (?, ?, ?)'
      );
      for (const sp of splits) {
        splitStmt.run(id, sp.telegramUserId, sp.amountMinor);
      }
    });

    write();

    const payerName =
      trip.members.find((m) => m.telegramUserId === input.paidByUserId)?.displayName ?? actorName;
    const origFormatted = formatMoney(input.amountMinor, input.currency);
    const baseFormatted = formatMoney(baseAmountMinor, trip.baseCurrency);

    this.bot.postBotMessage(
      `💸 ${payerName} logged "${input.title}" (${origFormatted}${
        input.currency !== trip.baseCurrency ? ` ≈ ${baseFormatted}` : ''
      }) split ${splits.length} ways in ${trip.title}.`,
      [{ text: 'View Trip Balances', startParam: tripId }]
    );

    return {
      id,
      tripId,
      title: input.title,
      category: input.category,
      currency: input.currency,
      amountMinor: input.amountMinor,
      fxRateToBase,
      baseAmountMinor,
      paidByUserId: input.paidByUserId,
      splits,
      createdAt,
    };
  }

  grantBotWriteAccess(tripId: string, telegramUserId: number): boolean {
    const res = this.db
      .prepare('UPDATE trip_members SET bot_write_access = 1 WHERE trip_id = ? AND telegram_user_id = ?')
      .run(tripId, telegramUserId);
    return res.changes > 0;
  }

  handleSlashCommand(text: string, senderUserId: number, senderName: string): BotChatMessage[] {
    const userMsg = this.bot.postUserMessage(senderUserId, senderName, text);
    const cmd = text.trim().split(/\s+/)[0].toLowerCase();

    if (cmd === '/help') {
      const reply = this.bot.postBotMessage(
        'RoamletBot commands:\n• /trips — list active group trips\n• /digest — post Tokyo trip itinerary summary\n• /balance — check net multi-currency balances',
        [{ text: 'Open Tokyo Trip', startParam: 'trip-tokyo-26' }]
      );
      return [userMsg, reply];
    }

    if (cmd === '/trips') {
      const trips = this.listTrips();
      const lines = trips.map(
        (t) => `• ${t.title} (${t.startDate} → ${t.endDate}) · ${t.stopCount} stops, ${t.expenseCount} expenses`
      );
      const reply = this.bot.postBotMessage(
        `Active group trips:\n${lines.join('\n')}`,
        trips.map((t) => ({ text: `Open ${t.cityName}`, startParam: t.id }))
      );
      return [userMsg, reply];
    }

    if (cmd === '/balance') {
      const trip = this.getTripDetail('trip-tokyo-26');
      if (!trip) return [userMsg];
      const lines = trip.balances.map((b) => {
        const prefix = b.netBaseMinor >= 0 ? '+' : '';
        return `• ${b.displayName}: ${prefix}${formatMoney(b.netBaseMinor, trip.baseCurrency)}`;
      });
      const reply = this.bot.postBotMessage(
        `Net balances for ${trip.title} (${trip.baseCurrency}):\n${lines.join('\n')}`,
        [{ text: 'Open Expenses', startParam: trip.id }]
      );
      return [userMsg, reply];
    }

    if (cmd === '/digest') {
      const trip = this.getTripDetail('trip-tokyo-26');
      if (!trip) return [userMsg];
      const day1 = trip.stops
        .filter((s) => s.dayNumber === 1)
        .map((s) => `  ${s.startTime} ${s.title}`)
        .join('\n');
      const reply = this.bot.postBotMessage(
        `📅 ${trip.title} — Day 1 Snapshot:\n${day1}`,
        [{ text: 'Open Full Itinerary', startParam: trip.id }]
      );
      return [userMsg, reply];
    }

    return [userMsg];
  }
}
