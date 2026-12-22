# Architecture

## Overview

The system is a classic three-tier web application:

```
+--------------------------------------------------------------+
| Browser - single-page app                                     |
|   public/index.html + Bootstrap 5 + public/js/app.js          |
|   fetch() JSON over HTTP, session cookie, no build step       |
+------------------------------+-------------------------------+
                               | HTTP /api/*
+------------------------------v-------------------------------+
| Express 4 REST API                                           |
|   src/app.js  -> routers -> services -> validation            |
|   central error handler -> consistent JSON error envelope     |
+------------------------------+-------------------------------+
                               | better-sqlite3 (sync SQL)
+------------------------------v-------------------------------+
| SQLite 3 database file  (db/petty_cash.db, WAL mode, FKs ON)  |
+--------------------------------------------------------------+
```

The backend and frontend are separate concerns: the API knows nothing about HTML, and the SPA
contains no business rules - it only renders API data and re-fetches after every mutation.

## Backend layers

| Layer | Files | Responsibility |
|---|---|---|
| Entry point | `server.js` | Starts the HTTP server, closes the server and DB on SIGINT/SIGTERM |
| App factory | `src/app.js` | Express setup: JSON body limit, sessions, static files, route mounting, error handlers. Exported so tests can run it without a port. |
| Config | `src/config.js` | Reads `.env` once into a plain object; resolves `dbPath` to an absolute path |
| Connection | `src/db.js` | Lazy singleton `getDb()`; enables foreign keys and WAL; wraps open/schema failures in `AppError 503 DB_CONNECTION`; closes a partially opened handle on failure |
| Errors | `src/errors.js` | `AppError(status, message, code, fields)` |
| Validation | `src/validate.js` | `clean(body, rules)` (trim, type checks, per-field messages), `parseId`, strict ISO `isDate` |
| Middleware | `src/middleware.js` | `requireAuth`, `notFound`, `errorHandler` (maps SQLite constraint errors to friendly 409/400, never double-sends) |
| Services | `src/services/advanceService.js` | Advance read queries with derived totals, status sync, manual transitions |
| Routers | `src/routes/*.js` | HTTP surface per module: auth, advances, liquidations, lookups, dashboard |

### Request lifecycle

1. `express.json` parses the body (`400 BAD_JSON` on malformed input via the error handler).
2. Session middleware loads the session from the cookie.
3. For `/api/*` (except auth), `requireAuth` rejects anonymous callers with `401`.
4. The router validates input with `clean()` / `parseId()` and calls the database.
5. Business rules (balance, status, locks) run in the route/service layer.
6. Multi-table writes (liquidation create/update/delete + status sync) run inside
   `db.transaction()`.
7. Success responses are plain JSON; any thrown `AppError` is caught by Express 4 (handlers are
   synchronous) and rendered by `errorHandler` as `{ error: { code, message, fields } }`.

### Why synchronous handlers

`better-sqlite3` is synchronous, so route handlers are too. Express 4 catches synchronous throws
automatically. If you introduce an `async` handler you must wrap it (`try/catch` + `next(err)`),
otherwise rejected promises hang the request.

## Frontend architecture

`public/js/app.js` is a small vanilla-JS SPA:

- `api(method, url, body)` - fetch wrapper; throws `ApiError {status, code, fields}`; a 401 outside
  the login call returns the user to the login screen.
- `state` - current view, cached departments/categories, per-view filter objects.
- `render()` - toggles the nav, reloads the lookups, then calls `views[state.view]()`.
- **Views**: `dashboard`, `advances`, `liquidations`, `departments`, `categories`. Each view sets
  `#main.innerHTML` and binds its own events.
- `formModal()` - Bootstrap modal with per-field errors mapped from `error.fields`;
  `confirmBox()` - Promise-based confirmation; `toast()` - success/error notifications.
- **Real-time behavior**: after every mutation the affected list is re-fetched from the API
  (`draw()` or `render()`). Local table data is never mutated by hand.
- All user-visible data passes through `esc()` before being inserted into template strings.

Styling: Bootstrap 5.3 (vendored under `public/vendor/`) plus `public/css/styles.css`, a theme
built on the project palette. See `docs/UI_GUIDE.md`.

## Error handling strategy

- One error envelope for the whole API (see `docs/API.md`).
- Raw SQLite errors never reach the client: UNIQUE violations become `409 DUPLICATE`, FOREIGN KEY
  violations become `409 IN_USE`, other constraints become `400 CONSTRAINT`.
- Unknown exceptions are logged server-side and returned as `500 INTERNAL`.
- Database open failures (missing schema, unwritable path) return `503 DB_CONNECTION` with the
  underlying reason, so setup problems are obvious.

## Security measures

- bcrypt password hashing (10 rounds); credentials only from `.env` at `db:init` time.
- Session ID regenerated on login (fixation protection); `httpOnly`, `sameSite=lax` cookie.
- All SQL parameterized. The only interpolated identifiers are table/column names from hard-coded
  config in `lookups.js`.
- HTML escaping on the client for every rendered value.
- `Reconciled` advances are locked server-side, not just hidden in the UI.

## Testing

`tests/api.test.js` uses the Node built-in test runner against a temporary database:

1. unauthenticated access and bad credentials,
2. advance validation (required fields, negative amount, > 1,000,000, invalid department,
   duplicate voucher, overflow date, bad id, not found),
3. the full lifecycle (create, approve, partial liquidation, duplicate OR, over-liquidation,
   early expense date, amount-below-liquidated, full liquidation, delete fallback, lock and
   delete rules),
4. lookups CRUD, duplicates and in-use protection,
5. dashboard totals reconcile,
6. DB connection failure returns `503 DB_CONNECTION` (cross-platform: the DB path points under a
   regular file).

Run with `npm test`. The browser UI is verified manually with the screenshots in
`docs/screenshots/`.

## Known limitations

- Single admin role; no per-user permissions or audit log (`custodian` unused).
- In-memory session store (sessions lost on restart); no CSRF token or login rate limiting.
- No pagination, receipt uploads, export or printing.
- SQLite is single-node; fine for a departmental app, not for concurrent writers at scale.
- The UI has no automated browser tests (documented manual verification instead).
