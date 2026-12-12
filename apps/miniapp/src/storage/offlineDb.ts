import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { TripDetail, TripSummary } from '@roamlet/core';

interface RoamletOfflineSchema extends DBSchema {
  trips: {
    key: string;
    value: TripSummary;
  };
  tripDetails: {
    key: string;
    value: { tripId: string; detail: TripDetail; cachedAt: string };
  };
}

let dbPromise: Promise<IDBPDatabase<RoamletOfflineSchema>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<RoamletOfflineSchema>('roamlet-offline-v1', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('trips')) {
          db.createObjectStore('trips', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('tripDetails')) {
          db.createObjectStore('tripDetails', { keyPath: 'tripId' });
        }
      },
    });
  }
  return dbPromise;
}

export async function cacheTripList(trips: TripSummary[]): Promise<void> {
  try {
    const db = await getDb();
    const tx = db.transaction('trips', 'readwrite');
    for (const t of trips) {
      await tx.store.put(t);
    }
    await tx.done;
  } catch {
    // Ignore IDB errors in restricted environments
  }
}

export async function readCachedTripList(): Promise<TripSummary[]> {
  try {
    const db = await getDb();
    return await db.getAll('trips');
  } catch {
    return [];
  }
}

export async function cacheTripDetail(detail: TripDetail): Promise<void> {
  try {
    const db = await getDb();
    await db.put('tripDetails', {
      tripId: detail.id,
      detail,
      cachedAt: new Date().toISOString(),
    });
  } catch {
    // Ignore IDB errors
  }
}

export async function readCachedTripDetail(
  tripId: string
): Promise<{ detail: TripDetail; cachedAt: string } | null> {
  try {
    const db = await getDb();
    const row = await db.get('tripDetails', tripId);
    return row ? { detail: row.detail, cachedAt: row.cachedAt } : null;
  } catch {
    return null;
  }
}
