export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  city_id TEXT NOT NULL,
  city_name TEXT NOT NULL,
  country TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  day_count INTEGER NOT NULL,
  base_currency TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trip_members (
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  telegram_user_id INTEGER NOT NULL,
  display_name TEXT NOT NULL,
  username TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  arrival_at TEXT NOT NULL,
  departure_at TEXT NOT NULL,
  flight_ref TEXT,
  dietary_tags_json TEXT NOT NULL DEFAULT '[]',
  bot_write_access INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (trip_id, telegram_user_id)
);

CREATE TABLE IF NOT EXISTS itinerary_stops (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  title TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  category TEXT NOT NULL,
  poi_id TEXT,
  lat REAL,
  lng REAL,
  notes TEXT NOT NULL DEFAULT '',
  created_by_user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stops_trip_day ON itinerary_stops(trip_id, day_number, start_time);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  currency TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  fx_rate_to_base REAL NOT NULL,
  base_amount_minor INTEGER NOT NULL,
  paid_by_user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expense_splits (
  expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  telegram_user_id INTEGER NOT NULL,
  amount_minor INTEGER NOT NULL,
  PRIMARY KEY (expense_id, telegram_user_id)
);

CREATE TABLE IF NOT EXISTS bot_messages (
  id TEXT PRIMARY KEY,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('user', 'bot')),
  sender_user_id INTEGER,
  sender_name TEXT NOT NULL,
  text TEXT NOT NULL,
  buttons_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
`;
