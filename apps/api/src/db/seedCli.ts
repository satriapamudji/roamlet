import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.js';
import { seedDatabaseIfEmpty } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.ROAMLET_DB_PATH ?? path.resolve(__dirname, '../../data/roamlet.db');

const db = openDatabase(dbPath);
const res = seedDatabaseIfEmpty(db);
console.log(res.seeded ? `Seeded Roamlet DB at ${dbPath}` : `Roamlet DB already seeded at ${dbPath}`);
db.close();
