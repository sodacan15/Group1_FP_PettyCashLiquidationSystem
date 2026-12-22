# Database Guide

The system uses **SQLite 3** through [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3)
(synchronous API, WAL journal mode, `foreign_keys = ON`). There is no separate database server -
the database is a single file, `db/petty_cash.db` by default (configurable with `DB_PATH`).

## Entity-relationship overview

```
departments 1 --- n cash_advances 1 --- n liquidations n --- 1 categories
     (RESTRICT)              (RESTRICT)             (RESTRICT)

users  (standalone - login accounts)
```

- One department has many cash advances.
- One cash advance has many liquidation entries.
- One category is used by many liquidation entries.
- Foreign keys use `ON DELETE RESTRICT`, so referenced rows can never be deleted by accident.

## Tables

### `users`
| Column | Type | Constraints |
|---|---|---|
| id | INTEGER | PK AUTOINCREMENT |
| username | TEXT | NOT NULL UNIQUE |
| password_hash | TEXT | NOT NULL (bcrypt, 10 rounds) |
| full_name | TEXT | NOT NULL |
| role | TEXT | NOT NULL DEFAULT `'admin'`, CHECK in (`admin`,`custodian`) |
| created_at | TEXT | NOT NULL DEFAULT `datetime('now')` |

Only the `admin` role is used in the current version; there is no per-role authorization.

### `departments`
| Column | Type | Constraints |
|---|---|---|
| id | INTEGER | PK AUTOINCREMENT |
| code | TEXT | NOT NULL UNIQUE (max 10, `[A-Za-z0-9_-]`) |
| name | TEXT | NOT NULL UNIQUE (max 100) |
| created_at | TEXT | NOT NULL DEFAULT `datetime('now')` |

### `categories`
| Column | Type | Constraints |
|---|---|---|
| id | INTEGER | PK AUTOINCREMENT |
| name | TEXT | NOT NULL UNIQUE (max 60) |
| description | TEXT | NOT NULL DEFAULT `''` (max 200) |
| created_at | TEXT | NOT NULL DEFAULT `datetime('now')` |

### `cash_advances`
| Column | Type | Constraints |
|---|---|---|
| id | INTEGER | PK AUTOINCREMENT |
| voucher_no | TEXT | NOT NULL UNIQUE (max 30, `[A-Za-z0-9-]`) |
| department_id | INTEGER | NOT NULL REFERENCES departments(id) ON DELETE RESTRICT |
| custodian | TEXT | NOT NULL (max 100) |
| purpose | TEXT | NOT NULL (max 200) |
| amount | REAL | NOT NULL CHECK (`amount > 0 AND amount <= 1000000`) |
| date_issued | TEXT | NOT NULL (ISO `YYYY-MM-DD`) |
| status | TEXT | NOT NULL DEFAULT `'Pending'`, CHECK in (`Pending`,`Approved`,`Partially Liquidated`,`Liquidated`,`Reconciled`) |
| remarks | TEXT | NOT NULL DEFAULT `''` (max 200) |
| created_at / updated_at | TEXT | NOT NULL DEFAULT `datetime('now')` |

### `liquidations`
| Column | Type | Constraints |
|---|---|---|
| id | INTEGER | PK AUTOINCREMENT |
| advance_id | INTEGER | NOT NULL REFERENCES cash_advances(id) ON DELETE RESTRICT |
| category_id | INTEGER | NOT NULL REFERENCES categories(id) ON DELETE RESTRICT |
| or_number | TEXT | NOT NULL (max 30), UNIQUE together with `advance_id` |
| description | TEXT | NOT NULL (max 200) |
| amount | REAL | NOT NULL CHECK (`amount > 0 AND amount <= 1000000`) |
| expense_date | TEXT | NOT NULL (ISO `YYYY-MM-DD`) |
| created_at | TEXT | NOT NULL DEFAULT `datetime('now')` |

### Indexes
`idx_adv_dept (cash_advances.department_id)`, `idx_adv_status (cash_advances.status)`,
`idx_liq_adv (liquidations.advance_id)`, `idx_liq_cat (liquidations.category_id)`.

## Derived values (never stored)

The advance list/detail queries compute, at read time:

```sql
liquidated_total  = COALESCE(SUM(l.amount) FROM liquidations WHERE advance_id = a.id), 0)
remaining_balance = a.amount - liquidated_total
```

Both are rounded to 2 decimals. Because they are computed from the rows, the balance can never
drift out of sync with the entries.

## Status workflow

| From | To | Trigger |
|---|---|---|
| - | `Pending` | Advance is created |
| `Pending` | `Approved` | Manual - **Approve** button |
| `Approved` | `Partially Liquidated` | Automatic - first liquidation recorded, balance still > 0 |
| `Partially Liquidated` | `Liquidated` | Automatic - liquidated total equals the amount |
| `Liquidated` | `Partially Liquidated` / `Approved` | Automatic - an entry is edited or deleted |
| `Liquidated` | `Reconciled` | Manual - **Reconcile** button (locks the advance) |
| `Reconciled` | `Liquidated` | Manual - **Reopen** button |

Automatic transitions are handled by `syncStatus()` in `src/services/advanceService.js`; it never
touches `Pending` or `Reconciled` advances. Manual transitions are validated by `changeStatus()`
with the `TRANSITIONS` map; anything else returns `409 BAD_TRANSITION`.

## Setup

```bash
npm run db:init     # create tables + seed data + admin account (idempotent)
npm run db:reset    # delete the DB (and its -wal/-shm files) and rebuild
```

`db/init.js` runs `schema.sql`, then `seed.sql`, then inserts the admin user with a
bcrypt-hashed password from `.env` (`ADMIN_USERNAME` / `ADMIN_PASSWORD`). Because the insert is
`INSERT OR IGNORE`, changing the password later has no effect on an existing database - use
`npm run db:reset`.

## Seed data

| Record | Value |
|---|---|
| Departments | `CCS`, `ACCT`, `REG`, `HR` |
| Categories | Office Supplies, Transportation, Meals & Snacks, Utilities, Repairs |
| Advances | `PCV-2026-001` (5,000.00, Partially Liquidated), `PCV-2026-002` (3,000.00, Pending), `PCV-2026-003` (2,000.00, Approved) |
| Liquidations | `OR-1001` 1,750.00 and `OR-1002` 1,200.00, both against `PCV-2026-001` |

## Money and dates

- Amounts are SQLite `REAL`, validated and rounded to 2 decimals in JavaScript. This is adequate
  for an academic demo; a production system would store integer centavos.
- Dates are ISO `YYYY-MM-DD` strings, so lexicographic comparisons are valid date comparisons
  (`expense_date >= date_issued`).
