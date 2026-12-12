import React, { useMemo, useState } from 'react';
import {
  getCityPack,
  type CreateStopInput,
  type OfflinePoi,
  type StopCategory,
  type TripDetail,
} from '@roamlet/core';

interface DayItineraryProps {
  trip: TripDetail;
  offline: boolean;
  onAddStop: (input: CreateStopInput) => Promise<void>;
}

const CATEGORY_EMOJI: Record<StopCategory, string> = {
  sight: '🏛',
  food: '🍜',
  transit: '🚄',
  lodging: '🏨',
  activity: '🎟',
};

export const DayItinerary: React.FC<DayItineraryProps> = ({ trip, offline, onAddStop }) => {
  const [activeDay, setActiveDay] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:30');
  const [category, setCategory] = useState<StopCategory>('activity');
  const [notes, setNotes] = useState('');
  const [selectedPoi, setSelectedPoi] = useState<OfflinePoi | null>(null);
  const [saving, setSaving] = useState(false);

  const cityPack = useMemo(() => getCityPack(trip.cityId), [trip.cityId]);
  const dayStops = useMemo(
    () => trip.stops.filter((s) => s.dayNumber === activeDay),
    [trip.stops, activeDay]
  );

  // Compute staggered arrivals falling on this day
  const dayDate = useMemo(() => {
    const d = new Date(`${trip.startDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + (activeDay - 1));
    return d.toISOString().slice(0, 10);
  }, [trip.startDate, activeDay]);

  const arrivalsToday = useMemo(
    () => trip.members.filter((m) => m.arrivalAt.slice(0, 10) === dayDate),
    [trip.members, dayDate]
  );

  const applyPoiPreset = (poi: OfflinePoi) => {
    setSelectedPoi(poi);
    setTitle(poi.name);
    setNeighborhood(poi.neighborhood);
    setCategory(poi.category);
    setNotes(poi.notes);
  };

  const handleSubmit: React.FormEventHandler = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onAddStop({
        dayNumber: activeDay,
        startTime,
        endTime,
        title: title.trim(),
        neighborhood: neighborhood.trim() || trip.cityName,
        category,
        poiId: selectedPoi?.id ?? null,
        lat: selectedPoi?.lat ?? null,
        lng: selectedPoi?.lng ?? null,
        notes: notes.trim(),
      });
      setTitle('');
      setNeighborhood('');
      setNotes('');
      setSelectedPoi(null);
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Day Selector Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {Array.from({ length: trip.dayCount }, (_, i) => i + 1).map((day) => {
          const count = trip.stops.filter((s) => s.dayNumber === day).length;
          const active = day === activeDay;
          return (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              style={{
                backgroundColor: active ? 'var(--tg-button-color)' : 'var(--tg-bg-color)',
                color: active ? 'var(--tg-button-text-color)' : 'var(--tg-text-color)',
              }}
              className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition"
            >
              Day {day} <span className="opacity-70">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Staggered Flight Arrivals Banner */}
      {arrivalsToday.length > 0 && (
        <div
          style={{ backgroundColor: 'var(--tg-bg-color)' }}
          className="rounded-xl border border-sky-500/30 p-3 text-xs"
        >
          <div className="mb-1 font-semibold text-sky-400">
            ✈ Staggered Arrivals on Day {activeDay} ({dayDate})
          </div>
          <ul className="space-y-1">
            {arrivalsToday.map((m) => (
              <li key={m.telegramUserId} className="flex items-center justify-between">
                <span>
                  <strong>{m.displayName}</strong>{' '}
                  <span style={{ color: 'var(--tg-hint-color)' }}>({m.flightRef ?? 'TBA'})</span>
                </span>
                <span className="font-mono text-[11px] text-emerald-400">
                  Lands {m.arrivalAt.slice(11, 16)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Stops List */}
      <div className="space-y-2">
        {dayStops.length === 0 ? (
          <div
            style={{ backgroundColor: 'var(--tg-bg-color)', color: 'var(--tg-hint-color)' }}
            className="rounded-xl p-5 text-center text-xs"
          >
            No stops planned for Day {activeDay} yet. Add one from the offline {trip.cityName} POI
            pack below.
          </div>
        ) : (
          dayStops.map((stop) => (
            <div
              key={stop.id}
              style={{ backgroundColor: 'var(--tg-bg-color)' }}
              className="rounded-xl p-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">{CATEGORY_EMOJI[stop.category]}</span>
                  <div>
                    <div className="text-sm font-semibold leading-snug">{stop.title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--tg-hint-color)' }}>
                      {stop.neighborhood}
                      {stop.lat !== null && stop.lng !== null
                        ? ` · ${stop.lat.toFixed(3)}, ${stop.lng.toFixed(3)}`
                        : ''}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-black/20 px-2 py-0.5 font-mono text-[11px]">
                  {stop.startTime}–{stop.endTime}
                </span>
              </div>
              {stop.notes && (
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--tg-hint-color)' }}>
                  {stop.notes}
                </p>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add Stop Drawer */}
      <div className="pt-1">
        <button
          disabled={offline}
          onClick={() => setShowForm((v) => !v)}
          style={{
            backgroundColor: 'var(--tg-button-color)',
            color: 'var(--tg-button-text-color)',
          }}
          className="w-full rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-45"
        >
          {offline
            ? 'Offline Mode (Read-Only)'
            : showForm
              ? 'Cancel New Stop'
              : `+ Add Stop to Day ${activeDay}`}
        </button>

        {showForm && !offline && (
          <form
            onSubmit={handleSubmit}
            style={{ backgroundColor: 'var(--tg-bg-color)' }}
            className="mt-2.5 space-y-2.5 rounded-xl p-3 text-xs"
          >
            {cityPack && (
              <div>
                <div className="mb-1 text-[11px]" style={{ color: 'var(--tg-hint-color)' }}>
                  Quick-pick bundled offline {cityPack.name} POI:
                </div>
                <div className="flex flex-wrap gap-1">
                  {cityPack.pois.map((poi) => (
                    <button
                      type="button"
                      key={poi.id}
                      onClick={() => applyPoiPreset(poi)}
                      className={`rounded-lg border px-2 py-1 text-[11px] ${
                        selectedPoi?.id === poi.id
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                          : 'border-white/10 bg-black/20'
                      }`}
                    >
                      {poi.name.split(' ')[0]} ({poi.openHour}–{poi.closeHour})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Stop title"
              className="w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 text-xs"
              required
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs"
                required
              />
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs"
                required
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StopCategory)}
                className="rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-xs"
              >
                <option value="sight">Sight</option>
                <option value="food">Food</option>
                <option value="activity">Activity</option>
                <option value="transit">Transit</option>
                <option value="lodging">Lodging</option>
              </select>
            </div>
            <input
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              placeholder="Neighborhood (e.g., Shibuya)"
              className="w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs"
            />
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Timing or group notes..."
              rows={2}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950"
            >
              {saving ? 'Saving & Posting to Chat...' : 'Save Stop'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
