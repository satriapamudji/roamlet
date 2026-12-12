import {
  calculateEqualSplit,
  convertToBaseMinor,
  getOfflineFxRate,
  type CurrencyCode,
} from '@roamlet/core';
import type { RoamletDb } from './database.js';

export function seedDatabaseIfEmpty(db: RoamletDb): { seeded: boolean } {
  const row = db.prepare('SELECT COUNT(*) as count FROM trips').get() as { count: number };
  if (row.count > 0) {
    return { seeded: false };
  }

  const run = db.transaction(() => {
    const insertTrip = db.prepare(`
      INSERT INTO trips (id, title, city_id, city_name, country, start_date, end_date, day_count, base_currency)
      VALUES (@id, @title, @cityId, @cityName, @country, @startDate, @endDate, @dayCount, @baseCurrency)
    `);

    insertTrip.run({
      id: 'trip-tokyo-26',
      title: 'Tokyo Spring Crew (5 Days)',
      cityId: 'tokyo',
      cityName: 'Tokyo',
      country: 'Japan',
      startDate: '2027-04-02',
      endDate: '2027-04-06',
      dayCount: 5,
      baseCurrency: 'JPY',
    });

    insertTrip.run({
      id: 'trip-lisbon-26',
      title: 'Lisbon Long Weekend',
      cityId: 'lisbon',
      cityName: 'Lisbon',
      country: 'Portugal',
      startDate: '2027-06-11',
      endDate: '2027-06-14',
      dayCount: 4,
      baseCurrency: 'EUR',
    });

    const insertMember = db.prepare(`
      INSERT INTO trip_members (
        trip_id, telegram_user_id, display_name, username, role,
        arrival_at, departure_at, flight_ref, dietary_tags_json, bot_write_access
      ) VALUES (
        @tripId, @telegramUserId, @displayName, @username, @role,
        @arrivalAt, @departureAt, @flightRef, @dietaryTagsJson, @botWriteAccess
      )
    `);

    // Staggered arrivals for Tokyo!
    const tokyoMembers = [
      {
        tripId: 'trip-tokyo-26',
        telegramUserId: 1001,
        displayName: 'Alice Chen',
        username: 'alice_c',
        role: 'organizer',
        arrivalAt: '2027-04-02T09:00:00+09:00',
        departureAt: '2027-04-06T19:00:00+09:00',
        flightRef: 'NH 105 → HND',
        dietaryTagsJson: JSON.stringify([]),
        botWriteAccess: 1,
      },
      {
        tripId: 'trip-tokyo-26',
        telegramUserId: 1002,
        displayName: 'Bob Patel',
        username: 'bob_p',
        role: 'member',
        arrivalAt: '2027-04-02T14:30:00+09:00',
        departureAt: '2027-04-06T16:15:00+09:00',
        flightRef: 'JL 061 → NRT',
        dietaryTagsJson: JSON.stringify(['vegetarian']),
        botWriteAccess: 0,
      },
      {
        tripId: 'trip-tokyo-26',
        telegramUserId: 1003,
        displayName: 'Charlie Kim',
        username: 'charlie_k',
        role: 'member',
        arrivalAt: '2027-04-02T18:15:00+09:00',
        departureAt: '2027-04-06T21:00:00+09:00',
        flightRef: 'SQ 634 → HND',
        dietaryTagsJson: JSON.stringify(['no-shellfish']),
        botWriteAccess: 1,
      },
      {
        tripId: 'trip-tokyo-26',
        telegramUserId: 1004,
        displayName: 'Dana Morales',
        username: 'dana_m',
        role: 'member',
        arrivalAt: '2027-04-03T10:30:00+09:00',
        departureAt: '2027-04-06T18:00:00+09:00',
        flightRef: 'UA 837 → NRT (Day 2)',
        dietaryTagsJson: JSON.stringify([]),
        botWriteAccess: 0,
      },
    ];
    for (const m of tokyoMembers) insertMember.run(m);

    const lisbonMembers = [
      {
        tripId: 'trip-lisbon-26',
        telegramUserId: 1001,
        displayName: 'Alice Chen',
        username: 'alice_c',
        role: 'organizer',
        arrivalAt: '2027-06-11T11:20:00+01:00',
        departureAt: '2027-06-14T17:45:00+01:00',
        flightRef: 'TP 208 → LIS',
        dietaryTagsJson: JSON.stringify([]),
        botWriteAccess: 1,
      },
      {
        tripId: 'trip-lisbon-26',
        telegramUserId: 1002,
        displayName: 'Bob Patel',
        username: 'bob_p',
        role: 'member',
        arrivalAt: '2027-06-11T13:05:00+01:00',
        departureAt: '2027-06-14T16:00:00+01:00',
        flightRef: 'BA 502 → LIS',
        dietaryTagsJson: JSON.stringify(['vegetarian']),
        botWriteAccess: 0,
      },
      {
        tripId: 'trip-lisbon-26',
        telegramUserId: 1004,
        displayName: 'Dana Morales',
        username: 'dana_m',
        role: 'member',
        arrivalAt: '2027-06-11T16:40:00+01:00',
        departureAt: '2027-06-14T19:30:00+01:00',
        flightRef: 'IB 3112 → LIS',
        dietaryTagsJson: JSON.stringify([]),
        botWriteAccess: 1,
      },
    ];
    for (const m of lisbonMembers) insertMember.run(m);

    const insertStop = db.prepare(`
      INSERT INTO itinerary_stops (
        id, trip_id, day_number, start_time, end_time, title, neighborhood, category,
        poi_id, lat, lng, notes, created_by_user_id, created_at
      ) VALUES (
        @id, @tripId, @dayNumber, @startTime, @endTime, @title, @neighborhood, @category,
        @poiId, @lat, @lng, @notes, @createdByUserId, @createdAt
      )
    `);

    const seedStops = [
      {
        id: 'stop-tyo-1',
        tripId: 'trip-tokyo-26',
        dayNumber: 1,
        startTime: '11:00',
        endTime: '12:00',
        title: 'Bag Drop — Shibuya Stream Hotel',
        neighborhood: 'Shibuya',
        category: 'lodging',
        poiId: null,
        lat: 35.6572,
        lng: 139.7031,
        notes: 'Alice drops bags early; room check-in at 15:00 when Bob arrives.',
        createdByUserId: 1001,
        createdAt: '2027-03-01T10:00:00Z',
      },
      {
        id: 'stop-tyo-2',
        tripId: 'trip-tokyo-26',
        dayNumber: 1,
        startTime: '16:45',
        endTime: '18:00',
        title: 'Shibuya Sky Sunset Slot',
        neighborhood: 'Shibuya',
        category: 'sight',
        poiId: 'poi-tyo-shibuya-sky',
        lat: 35.6584,
        lng: 139.7022,
        notes: 'Alice + Bob timed entry; Charlie meets us at dinner.',
        createdByUserId: 1001,
        createdAt: '2027-03-01T10:15:00Z',
      },
      {
        id: 'stop-tyo-3',
        tripId: 'trip-tokyo-26',
        dayNumber: 1,
        startTime: '19:30',
        endTime: '21:15',
        title: 'Omoide Yokocho Welcome Dinner',
        neighborhood: 'Shinjuku',
        category: 'food',
        poiId: 'poi-tyo-omoide',
        lat: 35.693,
        lng: 139.6996,
        notes: 'Vegetarian yakitori options verified for Bob; avoid shellfish skewers for Charlie.',
        createdByUserId: 1003,
        createdAt: '2027-03-02T12:00:00Z',
      },
      {
        id: 'stop-tyo-4',
        tripId: 'trip-tokyo-26',
        dayNumber: 2,
        startTime: '08:15',
        endTime: '09:45',
        title: 'Senso-ji Temple Morning Walk',
        neighborhood: 'Asakusa',
        category: 'sight',
        poiId: 'poi-tyo-sensoji',
        lat: 35.7148,
        lng: 139.7967,
        notes: 'Early crowd-free walk before Dana arrives from Narita.',
        createdByUserId: 1001,
        createdAt: '2027-03-03T09:00:00Z',
      },
      {
        id: 'stop-tyo-5',
        tripId: 'trip-tokyo-26',
        dayNumber: 2,
        startTime: '13:30',
        endTime: '15:30',
        title: 'teamLab Borderless Azabudai Hills',
        neighborhood: 'Minato',
        category: 'activity',
        poiId: 'poi-tyo-teamlab',
        lat: 35.6612,
        lng: 139.7405,
        notes: 'Full group of 4 reunited after Dana checks in!',
        createdByUserId: 1004,
        createdAt: '2027-03-04T08:00:00Z',
      },
      {
        id: 'stop-lis-1',
        tripId: 'trip-lisbon-26',
        dayNumber: 1,
        startTime: '14:30',
        endTime: '16:30',
        title: 'Alfama & Miradouro de Santa Luzia',
        neighborhood: 'Alfama',
        category: 'sight',
        poiId: 'poi-lis-alfama',
        lat: 38.7117,
        lng: -9.1303,
        notes: 'Alice & Bob warm-up walk while Dana is in transit.',
        createdByUserId: 1001,
        createdAt: '2027-05-01T10:00:00Z',
      },
      {
        id: 'stop-lis-2',
        tripId: 'trip-lisbon-26',
        dayNumber: 1,
        startTime: '19:30',
        endTime: '21:00',
        title: 'Time Out Market Lisboa Dinner',
        neighborhood: 'Cais do Sodre',
        category: 'food',
        poiId: 'poi-lis-timeout',
        lat: 38.7071,
        lng: -9.146,
        notes: 'Easy group meetup once Dana lands.',
        createdByUserId: 1004,
        createdAt: '2027-05-02T11:00:00Z',
      },
    ];
    for (const s of seedStops) insertStop.run(s);

    const insertExpense = db.prepare(`
      INSERT INTO expenses (
        id, trip_id, title, category, currency, amount_minor,
        fx_rate_to_base, base_amount_minor, paid_by_user_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSplit = db.prepare(`
      INSERT INTO expense_splits (expense_id, telegram_user_id, amount_minor) VALUES (?, ?, ?)
    `);

    const seedExpense = (
      id: string,
      tripId: string,
      baseCurrency: CurrencyCode,
      title: string,
      category: string,
      currency: CurrencyCode,
      amountMinor: number,
      paidByUserId: number,
      participants: number[],
      createdAt: string
    ) => {
      const fx = getOfflineFxRate(currency, baseCurrency);
      const baseAmountMinor = convertToBaseMinor(amountMinor, currency, baseCurrency, fx);
      insertExpense.run(
        id,
        tripId,
        title,
        category,
        currency,
        amountMinor,
        fx,
        baseAmountMinor,
        paidByUserId,
        createdAt
      );
      for (const split of calculateEqualSplit(amountMinor, participants)) {
        insertSplit.run(id, split.telegramUserId, split.amountMinor);
      }
    };

    seedExpense(
      'exp-tyo-1',
      'trip-tokyo-26',
      'JPY',
      'Shibuya Stream Hotel Deposit (2 Rooms)',
      'Lodging',
      'USD',
      64000, // $640.00
      1001,
      [1001, 1002, 1003, 1004],
      '2027-03-05T14:00:00Z'
    );
    seedExpense(
      'exp-tyo-2',
      'trip-tokyo-26',
      'JPY',
      'teamLab Borderless Tickets (x4)',
      'Activities',
      'JPY',
      16800,
      1003,
      [1001, 1002, 1003, 1004],
      '2027-03-06T09:30:00Z'
    );
    seedExpense(
      'exp-tyo-3',
      'trip-tokyo-26',
      'JPY',
      'Narita Express + Suica Group Top-Up',
      'Transit',
      'JPY',
      12600,
      1002,
      [1001, 1002, 1003],
      '2027-03-08T16:00:00Z'
    );
    seedExpense(
      'exp-lis-1',
      'trip-lisbon-26',
      'EUR',
      'Alfama Loft Airbnb Deposit',
      'Lodging',
      'EUR',
      48000, // €480.00
      1001,
      [1001, 1002, 1004],
      '2027-05-04T15:00:00Z'
    );

    const insertMsg = db.prepare(`
      INSERT INTO bot_messages (id, sender_type, sender_user_id, sender_name, text, buttons_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertMsg.run(
      'msg-1',
      'bot',
      null,
      'RoamletBot',
      'Welcome to the Tokyo & Lisbon Crew group! Open a trip workspace directly inside Telegram—zero signup required, offline-ready on flights.',
      JSON.stringify([
        { text: '🗼 Open Tokyo 5-Day Trip', startParam: 'trip-tokyo-26' },
        { text: '🚃 Open Lisbon Weekend', startParam: 'trip-lisbon-26' },
      ]),
      '2027-03-01T09:00:00Z'
    );
    insertMsg.run(
      'msg-2',
      'user',
      1001,
      'Alice Chen',
      'Added my Haneda flight (lands 09:00) and Shibuya Sky sunset slot. Bob & Charlie—check Day 1!',
      JSON.stringify([]),
      '2027-03-01T10:20:00Z'
    );
    insertMsg.run(
      'msg-3',
      'bot',
      null,
      'RoamletBot',
      '💸 Expense logged by Alice Chen: Shibuya Stream Hotel Deposit ($640.00 ≈ ¥97,280) split equally across 4 travelers.',
      JSON.stringify([{ text: 'View Trip Balances', startParam: 'trip-tokyo-26' }]),
      '2027-03-05T14:01:00Z'
    );
  });

  run();
  return { seeded: true };
}
