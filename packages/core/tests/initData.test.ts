import { describe, expect, it } from 'vitest';
import {
  DEMO_PERSONAS,
  DEV_BOT_TOKEN,
  signTelegramInitData,
  verifyTelegramInitData,
} from '../src/index.js';

describe('Telegram WebApp initData HMAC-SHA-256', () => {
  it('signs and verifies valid initData strings', () => {
    const now = 1765500000;
    const raw = signTelegramInitData({
      user: DEMO_PERSONAS[0],
      botToken: DEV_BOT_TOKEN,
      authDate: now,
      startParam: 'trip-tokyo-26',
      chatType: 'supergroup',
    });

    const verified = verifyTelegramInitData(raw, DEV_BOT_TOKEN, { nowSeconds: now + 60 });
    expect(verified.valid).toBe(true);
    expect(verified.data?.user.id).toBe(1001);
    expect(verified.data?.startParam).toBe('trip-tokyo-26');
  });

  it('rejects tampered initData payloads or wrong bot tokens', () => {
    const now = 1765500000;
    const raw = signTelegramInitData({
      user: DEMO_PERSONAS[0],
      botToken: DEV_BOT_TOKEN,
      authDate: now,
    });

    const tampered = raw.replace('Alice', 'Mallory');
    expect(verifyTelegramInitData(tampered, DEV_BOT_TOKEN, { nowSeconds: now + 10 }).valid).toBe(
      false
    );
    expect(verifyTelegramInitData(raw, 'wrong:token', { nowSeconds: now + 10 }).valid).toBe(false);
  });

  it('rejects expired auth_date sessions', () => {
    const old = 1700000000;
    const raw = signTelegramInitData({
      user: DEMO_PERSONAS[1],
      botToken: DEV_BOT_TOKEN,
      authDate: old,
    });
    const res = verifyTelegramInitData(raw, DEV_BOT_TOKEN, {
      nowSeconds: old + 90_000,
      maxAgeSeconds: 3600,
    });
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('Expired');
  });
});
