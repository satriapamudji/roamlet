import { describe, expect, it } from 'vitest';
import {
  OFFLINE_CITY_PACKS,
  calculateEqualSplit,
  computeTripBalances,
  convertToBaseMinor,
  formatMoney,
  getOfflineFxRate,
} from '../src/index.js';

describe('minor-unit currency and equal split math', () => {
  it('distributes odd remainder minor units deterministically without drift', () => {
    const splits = calculateEqualSplit(1000, [1001, 1002, 1003]);
    expect(splits.map((s) => s.amountMinor)).toEqual([334, 333, 333]);
    expect(splits.reduce((a, b) => a + b.amountMinor, 0)).toBe(1000);
  });

  it('formats zero-decimal JPY and two-decimal USD/EUR cleanly', () => {
    expect(formatMoney(14200, 'JPY')).toBe('¥14,200');
    expect(formatMoney(4550, 'USD')).toBe('$45.50');
    expect(formatMoney(-1250, 'EUR')).toBe('-€12.50');
  });

  it('maintains zero-sum net balances across multi-currency expenses', () => {
    const fx = getOfflineFxRate('USD', 'JPY');
    const baseAmountMinor = convertToBaseMinor(10000, 'USD', 'JPY', fx); // $100 -> ¥15,200
    const members = [
      {
        tripId: 't1',
        telegramUserId: 1001,
        displayName: 'Alice',
        username: 'alice',
        role: 'organizer' as const,
        arrivalAt: '',
        departureAt: '',
        flightRef: null,
        dietaryTags: [],
        botWriteAccess: true,
      },
      {
        tripId: 't1',
        telegramUserId: 1002,
        displayName: 'Bob',
        username: 'bob',
        role: 'member' as const,
        arrivalAt: '',
        departureAt: '',
        flightRef: null,
        dietaryTags: [],
        botWriteAccess: false,
      },
    ];

    const balances = computeTripBalances(
      members,
      [
        {
          id: 'e1',
          tripId: 't1',
          title: 'Train Pass',
          category: 'Transit',
          currency: 'USD',
          amountMinor: 10000,
          fxRateToBase: fx,
          baseAmountMinor,
          paidByUserId: 1001,
          splits: calculateEqualSplit(10000, [1001, 1002]),
          createdAt: '',
        },
      ],
      'JPY'
    );

    const netSum = balances.reduce((s, b) => s + b.netBaseMinor, 0);
    expect(netSum).toBe(0);
    expect(balances[0].netBaseMinor).toBeGreaterThan(0);
    expect(balances[1].netBaseMinor).toBeLessThan(0);
  });

  it('bundles offline Tokyo and Lisbon city packs', () => {
    expect(OFFLINE_CITY_PACKS.map((c) => c.id)).toEqual(['tokyo', 'lisbon']);
    expect(OFFLINE_CITY_PACKS[0].pois.length).toBeGreaterThanOrEqual(6);
  });
});
