import { z } from 'zod';

export const CurrencyCodeSchema = z.enum(['USD', 'JPY', 'EUR', 'GBP', 'SGD']);

export const CreateStopSchema = z.object({
  dayNumber: z.number().int().min(1).max(30),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  title: z.string().trim().min(2).max(120),
  neighborhood: z.string().trim().min(1).max(80).default('City Center'),
  category: z.enum(['sight', 'food', 'transit', 'lodging', 'activity']),
  poiId: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  notes: z.string().trim().max(400).default(''),
});

export type CreateStopInput = z.infer<typeof CreateStopSchema>;

export const CreateExpenseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(40).default('Food & Drinks'),
  currency: CurrencyCodeSchema,
  amountMinor: z.number().int().positive(),
  paidByUserId: z.number().int().positive(),
  participantUserIds: z.array(z.number().int().positive()).min(1),
});

export type CreateExpenseInput = z.infer<typeof CreateExpenseSchema>;

export const BotCommandSchema = z.object({
  text: z.string().trim().min(1).max(500),
  senderUserId: z.number().int().positive(),
  senderName: z.string().trim().min(1).max(60),
});

export type BotCommandInput = z.infer<typeof BotCommandSchema>;
