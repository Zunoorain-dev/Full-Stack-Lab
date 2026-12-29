// Deletes the database file so the next start re-creates it with sample data.
import { rmSync } from 'node:fs';
import { DEFAULT_DB_FILE } from '../src/db.js';

for (const suffix of ['', '-wal', '-shm']) rmSync(DEFAULT_DB_FILE + suffix, { force: true });
console.log('Database removed. Run "npm start" to create a fresh one with sample data.');
