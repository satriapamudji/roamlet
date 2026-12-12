import React, { useState } from 'react';
import {
  CURRENCY_DECIMALS,
  formatMoney,
  type CreateExpenseInput,
  type CurrencyCode,
  type TripDetail,
} from '@roamlet/core';

interface ExpensesPanelProps {
  trip: TripDetail;
  currentUserId: number;
  offline: boolean;
  onAddExpense: (input: CreateExpenseInput) => Promise<void>;
}

export const ExpensesPanel: React.FC<ExpensesPanelProps> = ({
  trip,
  currentUserId,
  offline,
  onAddExpense,
}) => {
  const [title, setTitle] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(trip.baseCurrency);
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState('Food & Drinks');
  const [paidBy, setPaidBy] = useState(currentUserId);
  const [participants, setParticipants] = useState<number[]>(() =>
    trip.members.map((m) => m.telegramUserId)
  );
  const [saving, setSaving] = useState(false);

  const toggleParticipant = (uid: number) => {
    setParticipants((prev) =>
      prev.includes(uid)
        ? prev.length > 1
          ? prev.filter((x) => x !== uid)
          : prev
        : [...prev, uid]
    );
  };

  const handleSubmit: React.FormEventHandler = async (e) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    if (!title.trim() || !Number.isFinite(numeric) || numeric <= 0) return;

    const decimals = CURRENCY_DECIMALS[currency];
    const amountMinor = Math.round(numeric * 10 ** decimals);
    setSaving(true);
    try {
      await onAddExpense({
        title: title.trim(),
        category,
        currency,
        amountMinor,
        paidByUserId: paidBy,
        participantUserIds: participants,
      });
      setTitle('');
      setAmountInput('');
    } finally {
      setSaving(false);
    }
  };

  const memberName = (uid: number) =>
    trip.members.find((m) => m.telegramUserId === uid)?.displayName.split(' ')[0] ?? `#${uid}`;

  return (
    <div className="space-y-3">
      {/* Net Balances */}
      <div style={{ backgroundColor: 'var(--tg-bg-color)' }} className="rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Net Balances ({trip.baseCurrency})
          </h3>
          <span className="text-[10px]" style={{ color: 'var(--tg-hint-color)' }}>
            Frozen FX snapshots
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {trip.balances.map((b) => (
            <div key={b.telegramUserId} className="rounded-lg bg-black/20 p-2 text-xs">
              <div className="font-semibold">{b.displayName.split(' ')[0]}</div>
              <div
                className={`mt-0.5 font-mono text-sm font-bold ${
                  b.netBaseMinor >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {b.netBaseMinor >= 0 ? '+' : ''}
                {formatMoney(b.netBaseMinor, trip.baseCurrency)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Multi-Currency Expense */}
      {!offline && (
        <form
          onSubmit={handleSubmit}
          style={{ backgroundColor: 'var(--tg-bg-color)' }}
          className="space-y-2 rounded-xl p-3 text-xs"
        >
          <div className="font-semibold">Log Multi-Currency Expense</div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Shinjuku Ramen or Airport Taxi"
            className="w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 text-xs"
            required
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs"
            >
              {(['JPY', 'USD', 'EUR', 'GBP', 'SGD'] as CurrencyCode[]).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              step={CURRENCY_DECIMALS[currency] === 0 ? '1' : '0.01'}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder={currency === 'JPY' ? '4800' : '42.50'}
              className="col-span-2 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={paidBy}
              onChange={(e) => setPaidBy(Number(e.target.value))}
              className="rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs"
            >
              {trip.members.map((m) => (
                <option key={m.telegramUserId} value={m.telegramUserId}>
                  Paid by {m.displayName.split(' ')[0]}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs"
            >
              <option>Food &amp; Drinks</option>
              <option>Lodging</option>
              <option>Transit</option>
              <option>Activities</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {trip.members.map((m) => {
              const active = participants.includes(m.telegramUserId);
              return (
                <button
                  type="button"
                  key={m.telegramUserId}
                  onClick={() => toggleParticipant(m.telegramUserId)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    active ? 'bg-sky-500/25 text-sky-300 ring-1 ring-sky-400/50' : 'bg-black/20 opacity-50'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {m.displayName.split(' ')[0]}
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            disabled={saving}
            style={{
              backgroundColor: 'var(--tg-button-color)',
              color: 'var(--tg-button-text-color)',
            }}
            className="w-full rounded-lg py-2 text-xs font-semibold"
          >
            {saving ? 'Logging...' : 'Split Equally & Post Digest'}
          </button>
        </form>
      )}

      {/* Expense Ledger */}
      <div className="space-y-2">
        {trip.expenses.map((exp) => (
          <div
            key={exp.id}
            style={{ backgroundColor: 'var(--tg-bg-color)' }}
            className="flex items-center justify-between gap-2 rounded-xl p-3 text-xs"
          >
            <div>
              <div className="font-semibold">{exp.title}</div>
              <div className="text-[11px]" style={{ color: 'var(--tg-hint-color)' }}>
                Paid by {memberName(exp.paidByUserId)} · Split {exp.splits.length} ways ·{' '}
                {exp.category}
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono font-bold">
                {formatMoney(exp.amountMinor, exp.currency)}
              </div>
              {exp.currency !== trip.baseCurrency && (
                <div className="font-mono text-[10px]" style={{ color: 'var(--tg-hint-color)' }}>
                  ≈ {formatMoney(exp.baseAmountMinor, trip.baseCurrency)}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
