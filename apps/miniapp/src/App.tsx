import React, { useCallback, useEffect, useState } from 'react';
import {
  DEMO_PERSONAS,
  type CreateExpenseInput,
  type CreateStopInput,
  type EmulatorToMiniAppMessage,
  type TripDetail,
  type TripSummary,
} from '@roamlet/core';
import { OfflineError, roamletApi } from './api/client.js';
import {
  applyThemeCssVars,
  detectInitialHostState,
  parseUserFromInitData,
  postToEmulator,
  setHostBackButton,
  setHostMainButton,
  triggerHostHaptic,
  type HostState,
} from './bridge/hostBridge.js';
import { DayItinerary } from './components/DayItinerary.js';
import { ExpensesPanel } from './components/ExpensesPanel.js';
import { MembersPanel } from './components/MembersPanel.js';
import {
  cacheTripDetail,
  cacheTripList,
  readCachedTripDetail,
  readCachedTripList,
} from './storage/offlineDb.js';

type TripTab = 'itinerary' | 'expenses' | 'crew';

export const App: React.FC = () => {
  const [host, setHost] = useState<HostState>(() => detectInitialHostState());
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [activeTripId, setActiveTripId] = useState<string | null>(() => host.startParam ?? null);
  const [tripDetail, setTripDetail] = useState<TripDetail | null>(null);
  const [activeTab, setActiveTab] = useState<TripTab>('itinerary');
  const [loading, setLoading] = useState(true);
  const [cachedNotice, setCachedNotice] = useState<string | null>(null);

  useEffect(() => {
    applyThemeCssVars(host.themeParams, host.viewportStableHeight);
  }, [host.themeParams, host.viewportStableHeight]);

  // Listen for Telegram Emulator host bridge messages
  useEffect(() => {
    if (host.mode !== 'emulator') return;

    const onMessage = (event: MessageEvent<EmulatorToMiniAppMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

      if (msg.type === 'ROAMLET_HOST_INIT') {
        const parsedUser = parseUserFromInitData(msg.initData) ?? DEMO_PERSONAS[0];
        setHost((prev) => ({
          ...prev,
          initData: msg.initData,
          user: parsedUser,
          theme: msg.theme,
          themeParams: msg.themeParams,
          viewportStableHeight: msg.viewportStableHeight,
          airplaneMode: msg.airplaneMode,
          startParam: msg.startParam,
        }));
        if (msg.startParam) {
          setActiveTripId(msg.startParam);
        }
      } else if (msg.type === 'ROAMLET_HOST_BACK_CLICKED') {
        setActiveTripId(null);
      } else if (msg.type === 'ROAMLET_HOST_WRITE_ACCESS_RESULT' && msg.granted && activeTripId) {
        void roamletApi.grantWriteAccess(host, activeTripId).then(() => loadTrip(activeTripId));
      }
    };

    window.addEventListener('message', onMessage);
    postToEmulator({ type: 'ROAMLET_APP_READY' });
    return () => window.removeEventListener('message', onMessage);
  }, [host.mode, activeTripId]);

  // Sync native BackButton & MainButton visibility with current route
  useEffect(() => {
    setHostBackButton(host.mode, activeTripId !== null);
    setHostMainButton(host.mode, {
      text: activeTripId ? 'Synced with Telegram Group' : 'Select a Trip',
      visible: false,
    });
  }, [host.mode, activeTripId]);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    try {
      const fresh = await roamletApi.listTrips(host);
      setTrips(fresh);
      setCachedNotice(null);
      await cacheTripList(fresh);
    } catch (err) {
      const cached = await readCachedTripList();
      setTrips(cached);
      setCachedNotice(
        err instanceof OfflineError
          ? 'Airplane Mode — serving IndexedDB offline cache'
          : 'Network unavailable — serving cached trips'
      );
    } finally {
      setLoading(false);
    }
  }, [host]);

  const loadTrip = useCallback(
    async (tripId: string) => {
      setLoading(true);
      try {
        const detail = await roamletApi.getTrip(host, tripId);
        setTripDetail(detail);
        setCachedNotice(null);
        await cacheTripDetail(detail);
      } catch (err) {
        const cached = await readCachedTripDetail(tripId);
        if (cached) {
          setTripDetail(cached.detail);
          setCachedNotice(
            err instanceof OfflineError
              ? `Airplane Mode — cached ${new Date(cached.cachedAt).toLocaleTimeString()}`
              : 'Serving offline IndexedDB snapshot'
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [host]
  );

  useEffect(() => {
    if (host.mode === 'emulator' && !host.initData) return;
    void loadTrips();
  }, [host.mode, host.initData, host.user.id, host.airplaneMode, loadTrips]);

  useEffect(() => {
    if (!activeTripId) {
      setTripDetail(null);
      return;
    }
    if (host.mode === 'emulator' && !host.initData) return;
    void loadTrip(activeTripId);
  }, [activeTripId, host.mode, host.initData, host.airplaneMode, loadTrip]);

  const handleAddStop = async (input: CreateStopInput) => {
    if (!activeTripId) return;
    await roamletApi.addStop(host, activeTripId, input);
    triggerHostHaptic(host.mode, 'success');
    await loadTrip(activeTripId);
  };

  const handleAddExpense = async (input: CreateExpenseInput) => {
    if (!activeTripId) return;
    await roamletApi.addExpense(host, activeTripId, input);
    triggerHostHaptic(host.mode, 'success');
    await loadTrip(activeTripId);
  };

  const handleRequestWriteAccess = () => {
    if (host.mode === 'emulator') {
      postToEmulator({ type: 'ROAMLET_APP_REQUEST_WRITE_ACCESS' });
    } else if (activeTripId) {
      void roamletApi.grantWriteAccess(host, activeTripId).then(() => loadTrip(activeTripId));
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Compact Header */}
      <header
        style={{ backgroundColor: 'var(--tg-header-bg-color)' }}
        className="flex shrink-0 items-center justify-between border-b border-white/10 px-3.5 py-2.5"
      >
        <div className="flex items-center gap-2">
          {activeTripId && host.mode === 'standalone' && (
            <button
              onClick={() => setActiveTripId(null)}
              className="rounded-lg bg-white/10 px-2 py-1 text-xs"
            >
              ←
            </button>
          )}
          <div>
            <div className="text-sm font-bold leading-tight">
              {tripDetail ? tripDetail.title : 'Roamlet'}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--tg-hint-color)' }}>
              {host.mode === 'emulator'
                ? `TMA HMAC · @${host.user.username ?? host.user.first_name}`
                : host.mode === 'telegram'
                  ? `Telegram · ${host.user.first_name}`
                  : 'Standalone PWA Mode'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {host.mode === 'standalone' && (
            <select
              value={host.user.id}
              onChange={(e) => {
                const next = DEMO_PERSONAS.find((p) => p.id === Number(e.target.value));
                if (next) setHost((h) => ({ ...h, user: next }));
              }}
              className="rounded-md bg-black/30 px-2 py-1 text-[11px]"
            >
              {DEMO_PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.first_name}
                </option>
              ))}
            </select>
          )}
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              host.airplaneMode
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-emerald-500/20 text-emerald-300'
            }`}
          >
            {host.airplaneMode ? '✈ Offline' : '● Synced'}
          </span>
        </div>
      </header>

      {/* Offline Banner */}
      {cachedNotice && (
        <div className="shrink-0 bg-amber-500/20 px-3.5 py-1.5 text-[11px] font-medium text-amber-200">
          {cachedNotice}
        </div>
      )}

      {/* Main Scrollable Viewport (locked inside stable height so TMA swipes never collapse) */}
      <main className="flex-1 overflow-y-auto px-3.5 py-3">
        {!activeTripId ? (
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
              Your Group Trips ({trips.length})
            </div>
            {loading && trips.length === 0 ? (
              <div className="py-10 text-center text-xs opacity-60">Loading trips...</div>
            ) : (
              trips.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    triggerHostHaptic(host.mode, 'light');
                    setActiveTripId(t.id);
                    setActiveTab('itinerary');
                  }}
                  style={{ backgroundColor: 'var(--tg-bg-color)' }}
                  className="block w-full rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{t.title}</span>
                    <span className="rounded-md bg-black/20 px-2 py-0.5 font-mono text-[10px]">
                      {t.baseCurrency}
                    </span>
                  </div>
                  <div className="mt-1 text-xs" style={{ color: 'var(--tg-hint-color)' }}>
                    {t.cityName}, {t.country} · {t.startDate} → {t.endDate}
                  </div>
                  <div className="mt-2.5 flex gap-3 text-[11px] opacity-80">
                    <span>👥 {t.memberCount} crew</span>
                    <span>📍 {t.stopCount} stops</span>
                    <span>💸 {t.expenseCount} expenses</span>
                  </div>
                </button>
              ))
            )}
          </div>
        ) : !tripDetail ? (
          <div className="py-10 text-center text-xs opacity-60">Loading trip workspace...</div>
        ) : activeTab === 'itinerary' ? (
          <DayItinerary trip={tripDetail} offline={host.airplaneMode} onAddStop={handleAddStop} />
        ) : activeTab === 'expenses' ? (
          <ExpensesPanel
            trip={tripDetail}
            currentUserId={host.user.id}
            offline={host.airplaneMode}
            onAddExpense={handleAddExpense}
          />
        ) : (
          <MembersPanel
            trip={tripDetail}
            currentUserId={host.user.id}
            offline={host.airplaneMode}
            onRequestWriteAccess={handleRequestWriteAccess}
          />
        )}
      </main>

      {/* Bottom Tab Bar inside Trip */}
      {activeTripId && (
        <nav
          style={{ backgroundColor: 'var(--tg-header-bg-color)' }}
          className="grid shrink-0 grid-cols-3 border-t border-white/10 px-2 py-1.5 text-xs"
        >
          {(
            [
              ['itinerary', '📅 Plan'],
              ['expenses', '💸 Split'],
              ['crew', '👥 Crew'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                triggerHostHaptic(host.mode, 'light');
                setActiveTab(key);
              }}
              style={{
                color: activeTab === key ? 'var(--tg-link-color)' : 'var(--tg-hint-color)',
              }}
              className="rounded-lg py-1.5 font-semibold"
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
};
