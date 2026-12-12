import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { DEMO_PERSONAS, DEV_BOT_TOKEN, signTelegramInitData } from '@roamlet/core';
import { buildApp } from '../src/app.js';

describe('Roamlet API & TMA HMAC auth integration', () => {
  let app: FastifyInstance;
  let aliceInitData: string;

  beforeAll(async () => {
    const built = await buildApp({ dbPath: ':memory:', botToken: DEV_BOT_TOKEN, logger: false });
    app = built.app;
    aliceInitData = signTelegramInitData({
      user: DEMO_PERSONAS[0],
      botToken: DEV_BOT_TOKEN,
      startParam: 'trip-tokyo-26',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated and tampered TMA initData requests with 401', async () => {
    const noAuth = await app.inject({ method: 'GET', url: '/api/trips' });
    expect(noAuth.statusCode).toBe(401);

    const badAuth = await app.inject({
      method: 'GET',
      url: '/api/trips',
      headers: { authorization: `tma ${aliceInitData.replace('Alice', 'Eve')}` },
    });
    expect(badAuth.statusCode).toBe(401);
  });

  it('authenticates valid TMA HMAC initData and returns seeded Tokyo & Lisbon trips', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/trips',
      headers: { authorization: `tma ${aliceInitData}` },
    });
    expect(res.statusCode).toBe(200);
    const trips = res.json().trips;
    expect(trips).toHaveLength(2);
    expect(trips[0].id).toBe('trip-tokyo-26');
  });

  it('adds an itinerary stop and multi-currency expense, posting bot digests to group chat', async () => {
    const stopRes = await app.inject({
      method: 'POST',
      url: '/api/trips/trip-tokyo-26/stops',
      headers: { authorization: `tma ${aliceInitData}` },
      payload: {
        dayNumber: 2,
        startTime: '17:00',
        endTime: '18:30',
        title: 'Shimokitazawa Coffee Walk',
        neighborhood: 'Setagaya',
        category: 'activity',
        notes: 'Afternoon thrift walk.',
      },
    });
    expect(stopRes.statusCode).toBe(201);

    const expRes = await app.inject({
      method: 'POST',
      url: '/api/trips/trip-tokyo-26/expenses',
      headers: { authorization: `tma ${aliceInitData}` },
      payload: {
        title: 'Ichiran Ramen Dinner',
        category: 'Food & Drinks',
        currency: 'JPY',
        amountMinor: 6400,
        paidByUserId: 1001,
        participantUserIds: [1001, 1002, 1003, 1004],
      },
    });
    expect(expRes.statusCode).toBe(201);

    const chatRes = await app.inject({ method: 'GET', url: '/api/bot/messages' });
    const messages = chatRes.json().messages as Array<{ text: string }>;
    expect(messages.some((m) => m.text.includes('Shimokitazawa Coffee Walk'))).toBe(true);
    expect(messages.some((m) => m.text.includes('Ichiran Ramen Dinner'))).toBe(true);
  });

  it('handles Mock Bot slash commands', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/bot/command',
      payload: { text: '/balance', senderUserId: 1002, senderName: 'Bob Patel' },
    });
    expect(res.statusCode).toBe(201);
    const created = res.json().messages;
    expect(created).toHaveLength(2);
    expect(created[1].text).toContain('Net balances');
  });
});
