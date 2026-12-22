// Database connection (lazy singleton). Connection failures surface as 503 errors.
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { AppError } = require('./errors');

let db = null;

function getDb() {
  if (db) return db;
  let candidate = null;
  try {
    fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
    candidate = new Database(config.dbPath);
    candidate.pragma('foreign_keys = ON');
    candidate.pragma('journal_mode = WAL');
    const ok = candidate.prepare("SELECT name FROM sqlite_master WHERE name='cash_advances'").get();
    if (!ok) throw new Error('Schema missing. Run: npm run db:init');
    db = candidate;
    return db;
  } catch (err) {
    if (candidate) { try { candidate.close(); } catch { /* already closed */ } }
    db = null;
    throw new AppError(503, 'Database connection error: ' + err.message, 'DB_CONNECTION');
  }
}

function closeDb() { if (db) { db.close(); db = null; } }

module.exports = { getDb, closeDb };
