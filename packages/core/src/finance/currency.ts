import type { CurrencyCode, ExpenseRecord, ExpenseSplit, MemberBalance, TripMember } from '../types/trip.js';

export const CURRENCY_DECIMALS: Record<CurrencyCode, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  SGD: 2,
  JPY: 0,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  SGD: 'S$',
  JPY: '¥',
};

/** Offline reference FX rates relative to 1 USD */
export const OFFLINE_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  SGD: 1.34,
  JPY: 152,
};

export function getOfflineFxRate(from: CurrencyCode, to: CurrencyCode): number {
  if (from === to) return 1;
  const usdValue = 1 / OFFLINE_USD_RATES[from];
  return Math.round(usdValue * OFFLINE_USD_RATES[to] * 1_000_000) / 1_000_000;
}

export function convertToBaseMinor(
  amountMinor: number,
  from: CurrencyCode,
  to: CurrencyCode,
  fxRateToBase: number
): number {
  const fromScale = 10 ** CURRENCY_DECIMALS[from];
  const toScale = 10 ** CURRENCY_DECIMALS[to];
  const major = amountMinor / fromScale;
  return Math.round(major * fxRateToBase * toScale);
}

/**
 * Deterministic integer equal split that distributes any remainder minor units
 * cleanly across the first N participants so splits ALWAYS sum exactly to amountMinor.
 */
export function calculateEqualSplit(amountMinor: number, memberIds: number[]): ExpenseSplit[] {
  if (memberIds.length === 0) return [];
  const baseShare = Math.floor(amountMinor / memberIds.length);
  const remainder = amountMinor - baseShare * memberIds.length;
  return memberIds.map((telegramUserId, idx) => ({
    telegramUserId,
    amountMinor: baseShare + (idx < remainder ? 1 : 0),
  }));
}

export function computeTripBalances(
  members: TripMember[],
  expenses: ExpenseRecord[],
  baseCurrency: CurrencyCode
): MemberBalance[] {
  const map = new Map<number, MemberBalance>();
  for (const m of members) {
    map.set(m.telegramUserId, {
      telegramUserId: m.telegramUserId,
      displayName: m.displayName,
      paidBaseMinor: 0,
      owedBaseMinor: 0,
      netBaseMinor: 0,
    });
  }

  for (const exp of expenses) {
    const payer = map.get(exp.paidByUserId);
    if (payer) {
      payer.paidBaseMinor += exp.baseAmountMinor;
    }

    // Convert each split to base currency cleanly and absorb rounding on the first split
    let allocated = 0;
    exp.splits.forEach((split, idx) => {
      const target = map.get(split.telegramUserId);
      if (!target) return;
      const converted =
        idx === exp.splits.length - 1
          ? exp.baseAmountMinor - allocated
          : convertToBaseMinor(split.amountMinor, exp.currency, baseCurrency, exp.fxRateToBase);
      allocated += converted;
      target.owedBaseMinor += converted;
    });
  }

  return Array.from(map.values()).map((b) => ({
    ...b,
    netBaseMinor: b.paidBaseMinor - b.owedBaseMinor,
  }));
}

export function formatMoney(amountMinor: number, currency: CurrencyCode): string {
  const decimals = CURRENCY_DECIMALS[currency];
  const symbol = CURRENCY_SYMBOLS[currency];
  const sign = amountMinor < 0 ? '-' : '';
  const abs = Math.abs(amountMinor);

  if (decimals === 0) {
    return `${sign}${symbol}${abs.toLocaleString('en-US')}`;
  }

  const scale = 10 ** decimals;
  const whole = Math.floor(abs / scale);
  const frac = abs % scale;
  return `${sign}${symbol}${whole.toLocaleString('en-US')}.${String(frac).padStart(decimals, '0')}`;
}
