import { describe, expect, it } from 'vitest';
import { DEMO_PERSONAS, DEV_BOT_TOKEN, signTelegramInitData } from '@roamlet/core';
import { parseUserFromInitData } from '../src/bridge/hostBridge.js';

describe('miniapp host bridge helpers', () => {
  it('extracts Telegram user payload from signed initData', () => {
    const raw = signTelegramInitData({
      user: DEMO_PERSONAS[2],
      botToken: DEV_BOT_TOKEN,
      startParam: 'trip-tokyo-26',
    });
    const parsed = parseUserFromInitData(raw);
    expect(parsed?.id).toBe(1003);
    expect(parsed?.first_name).toBe('Charlie');
  });
});
