import React from 'react';
import type { TripDetail } from '@roamlet/core';

interface MembersPanelProps {
  trip: TripDetail;
  currentUserId: number;
  offline: boolean;
  onRequestWriteAccess: () => void;
}

export const MembersPanel: React.FC<MembersPanelProps> = ({
  trip,
  currentUserId,
  offline,
  onRequestWriteAccess,
}) => {
  const me = trip.members.find((m) => m.telegramUserId === currentUserId);

  return (
    <div className="space-y-3">
      {/* Telegram Bot invite-link write access banner */}
      {me && !me.botWriteAccess && (
        <div
          style={{ backgroundColor: 'var(--tg-bg-color)' }}
          className="rounded-xl border border-amber-500/40 p-3 text-xs"
        >
          <div className="font-semibold text-amber-300">Enable Bot Trip Alerts</div>
          <p className="mt-1 text-[11px]" style={{ color: 'var(--tg-hint-color)' }}>
            You joined via a shared group link. Telegram blocks bots from sending DM reminders until
            you grant write access.
          </p>
          <button
            disabled={offline}
            onClick={onRequestWriteAccess}
            className="mt-2 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-45"
          >
            Grant Bot Write Access
          </button>
        </div>
      )}

      <div className="space-y-2">
        {trip.members.map((m) => (
          <div
            key={m.telegramUserId}
            style={{ backgroundColor: 'var(--tg-bg-color)' }}
            className="rounded-xl p-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold">{m.displayName}</span>{' '}
                <span style={{ color: 'var(--tg-hint-color)' }}>@{m.username}</span>
                {m.telegramUserId === currentUserId && (
                  <span className="ml-1.5 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                    You
                  </span>
                )}
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  m.botWriteAccess
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {m.botWriteAccess ? 'Bot DM On' : 'Link-Only'}
              </span>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg bg-black/20 p-2 text-[11px]">
              <div>
                <div style={{ color: 'var(--tg-hint-color)' }}>Arrives</div>
                <div className="font-mono">{m.arrivalAt.slice(0, 16).replace('T', ' ')}</div>
              </div>
              <div>
                <div style={{ color: 'var(--tg-hint-color)' }}>Flight</div>
                <div>{m.flightRef ?? 'TBA'}</div>
              </div>
            </div>

            {m.dietaryTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {m.dietaryTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] text-rose-200"
                  >
                    🍽 {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
