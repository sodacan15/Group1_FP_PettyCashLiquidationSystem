# AGENTS.md - Project Notebook for AI Coding Agents

Authoritative context for working on this repository. Verified against the code as delivered
(6/6 tests passing). If code and this file disagree, the code wins - then fix this file.

## 1. Project identity

| Item | Value |
|---|---|
| Name | Departmental Petty Cash & Expense Liquidation System |
| Deliverable slug | `Group1_FP_PettyCashLiquidationSystem` (docs: `Group1_FP_PettyCashLiquidationSystem.docx` / `.pdf`) |
| Context | Group 1 final project (academic). Public GitHub repo, branch/PR workflow graded |
| Leader | Valeza, Reinwald Marone |
| Members | Asis, Leinard C. (DB) - De Osio, Ella P. (Backend) - Maranan, Coilin Roden E. (Frontend) - Santiago, Rosmel N. (QA/Docs) |
| Roles | Suggested split, not confirmed by the group - do not treat as fixed |
| Purpose | Issue petty cash advances to departments, record expenses (liquidations) against them, track remaining balance and status until reconciled |

## 2. Tech stack (do not swap without being asked)

Primary backend - C# (in `backend/`):
- .NET 10 / ASP.NET Core minimal APIs, C#, nullable enabled; solution `PettyCash.slnx`
- Microsoft.Data.Sqlite (WAL mode; `foreign_keys = ON`), BCrypt.Net-Next, cookie authentication
- Tests: xUnit + `Microsoft.AspNetCore.Mvc.Testing` in `backend-tests/`

Reference backend - Node.js (in `backend-node/`):
- Node.js >= 20, CommonJS modules (`require`), Express 4.21, express-session (memory store), bcryptjs, dotenv
- SQLite via better-sqlite3 (synchronous API)
- Tests: Node built-in runner (`node:test`) with global `fetch`

Frontend (shared, in `public/`):
- HTML + **Bootstrap 5.3** (vendored in `public/vendor/`) + vanilla JS + a custom CSS theme; no build step. Design system: `docs/UI_GUIDE.md`.

## 3. Commands

C# (main backend, from the repo root):

```powershell
dotnet run --project backend                 # http://localhost:3000   (PORT in .env)
dotnet run --project backend -- --init-db    # create schema + seed + admin (add --reset to wipe)
dotnet build
dotnet test                                 # xUnit integration tests
```

Node reference backend (from `backend-node/`):

```bash
npm install
npm run db:init      # uses ../db/schema.sql and ../db/seed.sql
npm start            # http://localhost:3000
npm test             # node --test tests/api.test.js
```

Gotchas:
- Both backends default to port 3000 - run only one at a time or change `PORT`.
- Admin credentials come from `.env` (`ADMIN_USERNAME`, `ADMIN_PASSWORD`) **only at init time**. Because the insert is `OR IGNORE`, changing the password later has no effect on an existing DB - use the reset command.
- Default login: `admin` / `Admin@123`.
- Env vars: `PORT`, `NODE_ENV`, `DB_PATH` (default `db/petty_cash.db`), `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`.

## 4. File map

```
backend/                       C# ASP.NET Core backend (MAIN)
backend/Program.cs             app setup: cookie auth, static frontend, route mounting
backend/Config.cs              env/.env config, repo-root discovery
backend/Db.cs                  SQLite connections + query helpers (WAL, FKs)
backend/AppError.cs            AppError(status, message, code, fields)
backend/ErrorHandling.cs       central error handler + SQLite constraint translation
backend/Json.cs                request body parsing
backend/Validation.cs          Clean(body, rules), ParseId(), IsDate()
backend/AdvanceService.cs      GetAdvance, ListAdvances, SyncStatus, ChangeStatus, Round2
backend/AuthRoutes.cs          login / logout / me
backend/AdvanceRoutes.cs       cash advance CRUD + PATCH status
backend/LiquidationRoutes.cs   liquidation CRUD + advance checks
backend/LookupRoutes.cs        departments + categories CRUD
backend/DashboardRoutes.cs     totals / by status / by department
backend/DbInit.cs              --init-db / --reset setup
backend-tests/                 xUnit integration tests (WebApplicationFactory)
backend-node/                  Node/Express reference implementation (same REST API)
backend-node/server.js         starts Express on config.port
backend-node/init-db.js        runs schema+seed, inserts hashed admin; --reset deletes DB first
backend-node/src/              config, db, errors, validate, middleware, app, routes, services
backend-node/tests/api.test.js integration tests on a temp DB
db/schema.sql                  tables, CHECKs, FKs, indexes (shared by both backends)
db/seed.sql                    sample departments, categories, 3 advances, 2 liquidations
public/index.html              login view, app shell, modal root, toast
public/css/styles.css          Bootstrap theme (palette tokens; status badge classes use the exact status text)
public/js/app.js               SPA logic
public/assets/                 logo.svg (also favicon), bg-aurora.svg
public/vendor/bootstrap/       Bootstrap 5.3 CSS + JS bundle (offline)
docs/                          GIT_WORKFLOW.md, ARCHITECTURE.md, API.md, DATABASE.md, UI_GUIDE.md, DOCX documentation, screenshots/
```

## 5. Database

Tables: `users`, `departments`, `categories`, `cash_advances`, `liquidations`.

- `cash_advances`: `voucher_no` UNIQUE; `amount` CHECK > 0; `status` CHECK in
  `Pending | Approved | Partially Liquidated | Liquidated | Reconciled`; `department_id` FK RESTRICT.
- `liquidations`: `amount` CHECK > 0; `UNIQUE(advance_id, or_number)`; FKs to advance and category, both RESTRICT.
- `departments`: `code` UNIQUE, `name` UNIQUE. `categories`: `name` UNIQUE.
- `users.role` allows `admin` / `custodian`, but **only `admin` is used**; there is no role-based authorization.
- Dates are ISO `YYYY-MM-DD` TEXT; comparisons are string comparisons (valid for ISO format).
- **Derived, never stored:** `liquidated_total = SUM(liquidations.amount)`, `remaining_balance = amount - liquidated_total` (computed in `ADVANCE_SELECT`, rounded with `round2`).
- Seed state: PCV-2026-001 (5,000.00, Partially Liquidated, 2,950.00 liquidated), PCV-2026-002 (3,000.00, Pending), PCV-2026-003 (2,000.00, Approved).
- Runtime files `*.db`, `-wal`, `-shm` are git-ignored.

## 6. Business rules (single source of truth: `backend/AdvanceService.cs`, `backend/AdvanceRoutes.cs`, `backend/LiquidationRoutes.cs`; the Node equivalents in `backend-node/src/` mirror them)

**Status transitions**
- New advance -> `Pending`.
- Manual (`PATCH /api/advances/:id/status`): `Pending -> Approved`; `Liquidated -> Reconciled`; `Reconciled -> Liquidated` (UI "Reopen"). Anything else -> 409 `BAD_TRANSITION`.
- Automatic (`syncStatus`, called after liquidation create/update/delete and advance update): for advances **not** `Pending`/`Reconciled`: no liquidations -> `Approved`; liquidated > 0 and balance > 0 -> `Partially Liquidated`; liquidated > 0 and balance <= 0 -> `Liquidated`.

**Advances**
- Voucher: `^[A-Za-z0-9-]+$`, max 30, unique. Custodian max 100, purpose max 200, remarks max 200 (optional).
- Amount: positive, **max 1,000,000**, rounded to 2 decimals. Department must exist.
- Update: blocked if `Reconciled` (409 `LOCKED`); amount < liquidated total -> 409 `AMOUNT_BELOW_LIQUIDATED`.
- Delete: blocked if `Reconciled` (`LOCKED`) or if any liquidation exists (`HAS_LIQUIDATIONS`).

**Liquidations**
- Create/update only when advance is `Approved`, `Partially Liquidated` or `Liquidated`; `Pending` -> 409 `NOT_APPROVED`; `Reconciled` -> 409 `LOCKED`.
- `expense_date` must be >= advance `date_issued` (400, field error).
- Amount must be <= remaining balance (excluding the entry being edited) -> 409 `EXCEEDS_ADVANCE`.
- `or_number` unique per advance (409 duplicate). Max 30 chars.
- PUT cannot change `advance_id` (400 field error); delete + re-create instead.
- Delete blocked if advance is `Reconciled`.
- Create/update/delete run in a DB transaction together with `syncStatus`; responses include the refreshed `advance` object.

**Lookups**
- Department code `^[A-Za-z0-9_-]+$` max 10; name max 100. Category name max 60; description max 200.
- Delete blocked while referenced -> 409 `IN_USE`. List responses include `usage_count`.

## 7. REST API

All `/api/*` routes need a session except `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` (returns 401 if not logged in) and `/api/health` (public; opens the DB, so 503 if DB is broken).

| Route | Notes |
|---|---|
| `POST /api/auth/login` `{username,password}` | 401 `BAD_CREDENTIALS` on failure |
| `GET /api/dashboard` | totals, `by_status`, `by_department` |
| `GET/POST /api/advances` | GET filters: `q`, `status`, `department_id` |
| `GET/PUT/DELETE /api/advances/:id` | |
| `PATCH /api/advances/:id/status` `{status}` | |
| `GET/POST /api/liquidations` | GET filters: `q`, `advance_id`, `category_id` |
| `GET/PUT/DELETE /api/liquidations/:id` | |
| `GET/POST /api/departments`, `GET/PUT/DELETE /api/departments/:id` | GET `q` search |
| `GET/POST /api/categories`, `GET/PUT/DELETE /api/categories/:id` | GET `q` search |

**Error shape (always):** `{ "error": { "code": "...", "message": "...", "fields": { "<field>": "<msg>" } | null } }`

Codes: `VALIDATION` 400, `INVALID_ID` 400, `BAD_JSON` 400, `CONSTRAINT` 400, `UNAUTHENTICATED` 401, `BAD_CREDENTIALS` 401, `NOT_FOUND` 404, `DUPLICATE` 409, `IN_USE` 409, `LOCKED` 409, `HAS_LIQUIDATIONS` 409, `NOT_APPROVED` 409, `EXCEEDS_ADVANCE` 409, `AMOUNT_BELOW_LIQUIDATED` 409, `BAD_TRANSITION` 409, `DB_CONNECTION` 503, `INTERNAL` 500.
`errorHandler` translates raw SQLite constraint errors (UNIQUE -> `DUPLICATE`, FOREIGN KEY -> `IN_USE`).

## 8. Conventions

C# (main backend):
- Minimal APIs; handlers read the body with `Json.ReadBody(ctx)` and validate with `Validation.Clean`.
- Open one `Db.Open()` connection per request with `using`; pass `SqliteTransaction` through helpers for multi-statement writes.
- Throw `AppError(status, message, code, fields)`; never write error responses by hand.
- Keep the REST contract identical to the Node reference implementation.

Node (reference backend):
- Route handlers are **synchronous** (better-sqlite3), so Express 4 catches thrown `AppError`s automatically.
- Validate with `clean(req.body, RULES)`; use `parseId` for every `:id`.
- Always use parameterized SQL. The only interpolated identifiers are table/column names inside `lookups.js`/`LookupRoutes.cs`, which come from hard-coded config, never from user input - keep it that way.
- Style: 2-space indent, single quotes, semicolons, CommonJS.

## 9. Frontend notes (`public/js/app.js`)

- `api(method, url, body)` prefixes `/api`, throws `ApiError {status, code, fields}`; a 401 (except login) calls `showLogin()`.
- `render()` reloads departments/categories then calls `views[state.view]()`. Views: `dashboard`, `advances`, `liquidations`, `departments`, `categories`.
- "Real-time" behavior = after every mutation re-fetch from the API (`draw()` or `render()`); never mutate table data locally.
- `formModal({title, fields, values, onSubmit, onMount})` maps `error.fields` to inline `.invalid-feedback` messages and shows `error.message` in an alert; `confirmBox()` is a Promise-based delete confirmation; `toast()` for results and non-form errors.
- Modals are Bootstrap 5 components: `openModal(html)` builds the markup and shows it via `bootstrap.Modal`; `closeModal()` hides it; the modal root is cleared on `hidden.bs.modal`.
- The login form has a password show/hide toggle (`#toggle-password`, `aria-pressed`) and a Caps Lock hint (`#caps-hint`, `aria-live`).
- Always pass user-visible data through `esc()` (HTML escaping) - rows are built with template strings.
- Status badge CSS classes equal the status text (`.badge.Pending`, `.badge.Partially\ Liquidated`, ...); adding a status requires CSS + schema CHECK + `TRANSITIONS`.
- Status button mapping: approve -> `Approved`, reconcile -> `Reconciled`, reopen -> `Liquidated`.
- Currency formatting: `en-PH` / PHP. Search inputs are debounced 250 ms.
- Table rows use Bootstrap classes (`table table-hover table-striped`), voucher numbers render as `.voucher` pills, and buttons that would fail are disabled with an explanatory `title` (locked advance, advance with liquidations, in-use lookup).

## 10. Testing

C# (`dotnet test`, `backend-tests/ApiTests.cs`, 5 tests): auth/unauthenticated access, advance validation and field errors, the full lifecycle (create, approve, partial liquidation, over-liquidation, early date, amount-below-liquidated, full liquidation, delete/lock rules, bad transition), lookup duplicates and in-use protection, dashboard reconciliation.
- Uses `WebApplicationFactory<Program>` with a temporary SQLite database (`DB_PATH` set per factory, `DbInit.Run(true)` seeding it).

Node (`backend-node`, `npm test`, 6 tests): the same areas plus the 503 database-connection test.
- Uses a temp DB (`DB_PATH` set before requiring the app; `init-db.js --reset` is run via `execFileSync`).
- The 503 test points `config.dbPath` at a path under a regular file created in the OS temp dir - works on Windows and Unix alike.

- **Not covered by either suite:** the browser UI. It was not browser-tested by the suites; run it manually after UI changes (the screenshots in `docs/screenshots/` are the manual evidence).

## 11. Git & submission requirements

- Public repo; `main` protected, changes via PR from `dev` / feature branches; **no single "final upload" commit**.
- Branches: `dev`; `feature/database`, `feature/backend`, `feature/frontend`, `feature/tests-docs`. Merge order and exact commands: `docs/GIT_WORKFLOW.md` (20 commits planned).
- Merge PRs with a merge commit or rebase (not squash) to preserve history. Do not backdate or rewrite authorship.
- Commit messages: Conventional-style (`feat(api): ...`, `test: ...`, `docs: ...`, `chore: ...`).
- README must keep: title/description, members & roles (leader + 4), architecture & stack, setup steps.
- Documentation must keep: repo-link slot, overview & objectives, architecture & stack, CRUD spec (validation, errors, real-time behavior), user manual with labeled screenshot placeholders (login/dashboard, create, read/search/filter, update, delete/liquidation, errors, GitHub proof). Filename pattern `Group1_FP_(system-name)`.
- The DOCX is generated by a throwaway Node script (docx-js) that is **not** in the repo; edit the DOCX directly or regenerate from scratch.

## 12. Known limitations (be honest about these; do not claim otherwise)

- Single admin role; no per-user permissions or audit log; `custodian` role unused.
- Session store is in-memory (sessions lost on restart); cookie not `secure`; no CSRF token, no login rate limiting. Fine for a local academic demo, not production.
- No pagination on list endpoints; no receipt uploads; no export/print.
- SQLite file DB: single-node, no concurrent-writer scaling.
- UI not covered by automated tests.

## 13. Safe-change checklist

1. Change schema -> update `db/schema.sql`, `seed.sql`, both backends' queries/validation, docs section 3.3, and run `dotnet test` and the Node tests.
2. Change a rule -> update `backend/AdvanceService.cs` + routes (and the Node equivalents), an xUnit test and a Node test, section 6 here, and docs section 4.
3. Add an endpoint -> implement in both backends (auth by default, validation via `Clean`), add tests, update section 7 here and `docs/API.md`.
4. Never commit `.env`, `node_modules/`, `bin/`, `obj/` or `*.db`.
