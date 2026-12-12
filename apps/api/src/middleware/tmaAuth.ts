import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  DEMO_PERSONAS,
  verifyTelegramInitData,
  type TelegramUser,
} from '@roamlet/core';

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: TelegramUser;
    authMode?: 'telegram-hmac' | 'standalone-demo';
  }
}

export function createTmaAuthHook(botToken: string) {
  return async function verifyAuth(req: FastifyRequest, reply: FastifyReply) {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('tma ')) {
      const initData = authHeader.slice(4).trim();
      const verified = verifyTelegramInitData(initData, botToken);
      if (!verified.valid || !verified.data) {
        return reply.status(401).send({
          error: `Telegram initData verification failed: ${verified.reason ?? 'invalid'}`,
        });
      }
      req.authUser = verified.data.user;
      req.authMode = 'telegram-hmac';
      return;
    }

    // Standalone PWA local fallback (never accepts forged TMA headers)
    const demoHeader = req.headers['x-roamlet-demo-user'];
    if (typeof demoHeader === 'string') {
      const id = Number(demoHeader);
      const found = DEMO_PERSONAS.find((p) => p.id === id);
      if (found) {
        req.authUser = found;
        req.authMode = 'standalone-demo';
        return;
      }
    }

    return reply.status(401).send({
      error: 'Missing Authorization: tma <initData> header or standalone persona header',
    });
  };
}
