import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  BotCommandSchema,
  CreateExpenseSchema,
  CreateStopSchema,
  DEV_BOT_TOKEN,
  OFFLINE_CITY_PACKS,
} from '@roamlet/core';
import { openDatabase, type RoamletDb } from './db/database.js';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { createTmaAuthHook } from './middleware/tmaAuth.js';
import { BotService, TripService } from './services/tripService.js';

export interface BuildAppOptions {
  dbPath: string;
  botToken?: string;
  logger?: boolean;
}

export async function buildApp(options: BuildAppOptions): Promise<{
  app: FastifyInstance;
  db: RoamletDb;
}> {
  const db = openDatabase(options.dbPath);
  seedDatabaseIfEmpty(db);

  const botToken = options.botToken ?? process.env.ROAMLET_BOT_TOKEN ?? DEV_BOT_TOKEN;
  const botService = new BotService(db);
  const tripService = new TripService(db, botService);
  const authHook = createTmaAuthHook(botToken);

  const app = Fastify({ logger: options.logger ?? false });
  await app.register(cors, { origin: true });

  app.get('/api/health', async () => ({
    status: 'ok',
    service: 'roamlet-api',
    version: '0.5.0',
  }));

  app.get('/api/city-packs', async () => ({
    cityPacks: OFFLINE_CITY_PACKS,
  }));

  // Mock Telegram Bot Group Chat endpoints (used by apps/tg-emulator)
  app.get('/api/bot/messages', async () => ({
    messages: botService.listMessages(),
  }));

  app.post('/api/bot/command', async (req, reply) => {
    const parsed = BotCommandSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid bot command', details: parsed.error.flatten() });
    }
    const created = tripService.handleSlashCommand(
      parsed.data.text,
      parsed.data.senderUserId,
      parsed.data.senderName
    );
    return reply.status(201).send({ messages: created });
  });

  // Authenticated Mini App / PWA routes
  app.get('/api/me', { preHandler: authHook }, async (req) => ({
    user: req.authUser,
    authMode: req.authMode,
  }));

  app.get('/api/trips', { preHandler: authHook }, async () => ({
    trips: tripService.listTrips(),
  }));

  app.get<{ Params: { tripId: string } }>(
    '/api/trips/:tripId',
    { preHandler: authHook },
    async (req, reply) => {
      const detail = tripService.getTripDetail(req.params.tripId);
      if (!detail) return reply.status(404).send({ error: 'Trip not found' });
      return detail;
    }
  );

  app.post<{ Params: { tripId: string } }>(
    '/api/trips/:tripId/stops',
    { preHandler: authHook },
    async (req, reply) => {
      const parsed = CreateStopSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid stop payload', details: parsed.error.flatten() });
      }
      const user = req.authUser!;
      const actorName = [user.first_name, user.last_name].filter(Boolean).join(' ');
      const stop = tripService.addStop(req.params.tripId, parsed.data, {
        id: user.id,
        name: actorName,
      });
      if (!stop) return reply.status(404).send({ error: 'Trip not found' });
      return reply.status(201).send(stop);
    }
  );

  app.post<{ Params: { tripId: string } }>(
    '/api/trips/:tripId/expenses',
    { preHandler: authHook },
    async (req, reply) => {
      const parsed = CreateExpenseSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply
          .status(400)
          .send({ error: 'Invalid expense payload', details: parsed.error.flatten() });
      }
      const user = req.authUser!;
      const actorName = [user.first_name, user.last_name].filter(Boolean).join(' ');
      const expense = tripService.addExpense(req.params.tripId, parsed.data, actorName);
      if (!expense) return reply.status(404).send({ error: 'Trip not found' });
      return reply.status(201).send(expense);
    }
  );

  app.post<{ Params: { tripId: string } }>(
    '/api/trips/:tripId/write-access',
    { preHandler: authHook },
    async (req, reply) => {
      const user = req.authUser!;
      const ok = tripService.grantBotWriteAccess(req.params.tripId, user.id);
      if (!ok) return reply.status(404).send({ error: 'Member not found in trip' });
      return { granted: true, telegramUserId: user.id };
    }
  );

  app.addHook('onClose', async () => {
    db.close();
  });

  return { app, db };
}
