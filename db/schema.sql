-- Departmental Petty Cash & Expense Liquidation System - Database Schema (SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin','custodian')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS departments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cash_advances (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  voucher_no    TEXT NOT NULL UNIQUE,
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  custodian     TEXT NOT NULL,
  purpose       TEXT NOT NULL,
  amount        REAL NOT NULL CHECK (amount > 0 AND amount <= 1000000),
  date_issued   TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'Pending'
                CHECK (status IN ('Pending','Approved','Partially Liquidated','Liquidated','Reconciled')),
  remarks       TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS liquidations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  advance_id   INTEGER NOT NULL REFERENCES cash_advances(id) ON DELETE RESTRICT,
  category_id  INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  or_number    TEXT NOT NULL,
  description  TEXT NOT NULL,
  amount       REAL NOT NULL CHECK (amount > 0 AND amount <= 1000000),
  expense_date TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (advance_id, or_number)
);

CREATE INDEX IF NOT EXISTS idx_adv_dept   ON cash_advances(department_id);
CREATE INDEX IF NOT EXISTS idx_adv_status ON cash_advances(status);
CREATE INDEX IF NOT EXISTS idx_liq_adv    ON liquidations(advance_id);
CREATE INDEX IF NOT EXISTS idx_liq_cat    ON liquidations(category_id);
