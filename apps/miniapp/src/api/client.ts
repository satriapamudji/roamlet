import type {
  CreateExpenseInput,
  CreateStopInput,
  ExpenseRecord,
  ItineraryStop,
  TripDetail,
  TripSummary,
} from '@roamlet/core';
import type { HostState } from '../bridge/hostBridge.js';

export class OfflineError extends Error {
  constructor() {
    super('Offline / Airplane Mode is active. Showing cached IndexedDB trip data.');
    this.name = 'OfflineError';
  }
}

async function fetchAuthJson<T>(
  url: string,
  host: HostState,
  init?: RequestInit
): Promise<T> {
  if (host.airplaneMode) {
    throw new OfflineError();
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (host.initData) {
    headers.Authorization = `tma ${host.initData}`;
  } else {
    headers['X-Roamlet-Demo-User'] = String(host.user.id);
  }

  const res = await fetch(url, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((body as { error?: string }).error ?? `API error (${res.status})`);
  }
  return body as T;
}

export const roamletApi = {
  listTrips: (host: HostState) =>
    fetchAuthJson<{ trips: TripSummary[] }>('/api/trips', host).then((r) => r.trips),
  getTrip: (host: HostState, tripId: string) =>
    fetchAuthJson<TripDetail>(`/api/trips/${encodeURIComponent(tripId)}`, host),
  addStop: (host: HostState, tripId: string, payload: CreateStopInput) =>
    fetchAuthJson<ItineraryStop>(`/api/trips/${encodeURIComponent(tripId)}/stops`, host, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addExpense: (host: HostState, tripId: string, payload: CreateExpenseInput) =>
    fetchAuthJson<ExpenseRecord>(`/api/trips/${encodeURIComponent(tripId)}/expenses`, host, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  grantWriteAccess: (host: HostState, tripId: string) =>
    fetchAuthJson<{ granted: boolean }>(
      `/api/trips/${encodeURIComponent(tripId)}/write-access`,
      host,
      { method: 'POST', body: '{}' }
    ),
};
