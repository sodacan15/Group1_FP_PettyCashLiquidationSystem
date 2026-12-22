// Database setup: node init-db.js [--reset]
// Creates tables, loads sample data and the seeded admin account.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const config = require('./src/config');

const dbDir = path.join(__dirname, '..', 'db');
const reset = process.argv.includes('--reset');
fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
if (reset) {
  // Remove the database together with its WAL side files, otherwise a stale
  // -wal/-shm pair can be replayed into the freshly created database.
  for (const suffix of ['', '-wal', '-shm']) {
    const file = config.dbPath + suffix;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

const db = new Database(config.dbPath);
db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8'));
db.exec(fs.readFileSync(path.join(dbDir, 'seed.sql'), 'utf8'));
db.prepare(`INSERT OR IGNORE INTO users (username, password_hash, full_name, role) VALUES (?,?,?,'admin')`)
  .run(config.adminUsername, bcrypt.hashSync(config.adminPassword, 10), 'System Administrator');
db.close();
console.log(`Database ready at ${config.dbPath}`);
console.log(`Login: ${config.adminUsername} / ${config.adminPassword}`);
