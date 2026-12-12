import type { ParsedInitData, TelegramUser } from '../types/telegram.js';
import { bytesToHex, hmacSha256, utf8ToBytes } from './hmac.js';

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function buildDataCheckString(params: URLSearchParams): string {
  const entries: Array<[string, string]> = [];
  params.forEach((value, key) => {
    if (key !== 'hash') {
      entries.push([key, value]);
    }
  });
  entries.sort(([a], [b]) => a.localeCompare(b));
  return entries.map(([k, v]) => `${k}=${v}`).join('\n');
}

function computeTelegramHash(dataCheckString: string, botToken: string): string {
  const secretKey = hmacSha256(utf8ToBytes('WebAppData'), utf8ToBytes(botToken));
  const signature = hmacSha256(secretKey, utf8ToBytes(dataCheckString));
  return bytesToHex(signature);
}

/**
 * Generates a real Telegram-spec HMAC-SHA-256 signed initData query string.
 */
export function signTelegramInitData(options: {
  user: TelegramUser;
  botToken: string;
  authDate?: number;
  startParam?: string;
  chatInstance?: string;
  chatType?: string;
}): string {
  const params = new URLSearchParams();
  params.set('auth_date', String(options.authDate ?? Math.floor(Date.now() / 1000)));
  params.set('user', JSON.stringify(options.user));
  if (options.startParam) params.set('start_param', options.startParam);
  if (options.chatInstance) params.set('chat_instance', options.chatInstance);
  if (options.chatType) params.set('chat_type', options.chatType);

  const checkString = buildDataCheckString(params);
  const hash = computeTelegramHash(checkString, options.botToken);
  params.set('hash', hash);
  return params.toString();
}

export interface VerifyInitDataResult {
  valid: boolean;
  reason?: string;
  data?: ParsedInitData;
}

/**
 * Verifies a Telegram WebApp initData query string against the bot token and optional max age.
 */
export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  options?: { maxAgeSeconds?: number; nowSeconds?: number }
): VerifyInitDataResult {
  if (!initData || !initData.trim()) {
    return { valid: false, reason: 'Empty initData' };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) {
    return { valid: false, reason: 'Missing hash field' };
  }

  const checkString = buildDataCheckString(params);
  const expected = computeTelegramHash(checkString, botToken);
  if (!constantTimeEqual(hash.toLowerCase(), expected.toLowerCase())) {
    return { valid: false, reason: 'Invalid HMAC-SHA-256 signature' };
  }

  const authDateRaw = params.get('auth_date');
  const authDate = authDateRaw ? Number(authDateRaw) : NaN;
  if (!Number.isFinite(authDate)) {
    return { valid: false, reason: 'Invalid auth_date' };
  }

  const maxAge = options?.maxAgeSeconds ?? 86400;
  const nowSec = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (nowSec - authDate > maxAge) {
    return { valid: false, reason: 'Expired initData session' };
  }

  const userRaw = params.get('user');
  if (!userRaw) {
    return { valid: false, reason: 'Missing user payload' };
  }

  let user: TelegramUser;
  try {
    user = JSON.parse(userRaw) as TelegramUser;
  } catch {
    return { valid: false, reason: 'Malformed user JSON' };
  }

  if (typeof user.id !== 'number' || typeof user.first_name !== 'string') {
    return { valid: false, reason: 'Invalid user object' };
  }

  return {
    valid: true,
    data: {
      user,
      authDate,
      startParam: params.get('start_param') ?? undefined,
      chatInstance: params.get('chat_instance') ?? undefined,
      chatType: params.get('chat_type') ?? undefined,
      hash,
    },
  };
}
