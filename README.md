<p align="center"><img src="public/assets/logo.svg" alt="PettyCash logo" width="84" height="84"></p>

# Departmental Petty Cash & Expense Liquidation System

A web-based system that lets a department issue petty cash advances, record the expenses
(liquidations) that account for each advance, and track the remaining balance and status of every
advance until it is reconciled. All data lives in a relational database and every
create / update / delete refreshes the tables immediately.

**Group 1 - Final Project**

## Members & Roles

| Name | Role | Main responsibility |
|---|---|---|
| Valeza, Reinwald Marone | **Group Leader** / Integrator | Repository owner, branch protection, PR reviews, final merge to `main` |
| Asis, Leinard C. | Database Developer | Schema, seed data, DB connection and setup script |
| De Osio, Ella P. | Backend Developer | REST API, validation rules, business logic (balance/status) |
| Maranan, Coilin Roden E. | Frontend Developer | Login, dashboard, CRUD screens, search/filter UI |
| Santiago, Rosmel N. | QA & Documentation | Automated tests, user manual, screenshots, project documentation |

> Roles are a suggested split; edit this table if your group divided the work differently.

## Features

- Login with session authentication (seeded administrator account), with a show/hide password
  toggle and a Caps Lock warning
- **Cash Advances** - create, view, search/filter, edit, delete; approve and reconcile workflow
- **Expense Liquidations** - record, view, search/filter, edit, delete expenses against an approved advance
- **Departments** and **Categories** - full CRUD with "in use" protection
- Automatic **remaining balance** and **status** (`Pending` -> `Approved` -> `Partially Liquidated` -> `Liquidated` -> `Reconciled`)
- Dashboard totals (issued, liquidated, outstanding) by status and department, plus latest advances
- Server-side validation with field-level messages; friendly errors for duplicates, invalid IDs, DB connection failures and over-liquidation
- Tables re-render from the database after every mutation (no stale UI)
- Responsive Bootstrap 5 interface with an accessible, keyboard-friendly design

## System Architecture & Tech Stack

```
Browser (HTML + Bootstrap 5 + vanilla JS SPA)
        |  fetch() JSON over HTTP, session cookie
Express.js REST API  (routes -> services -> validation -> error handler)
        |  better-sqlite3 (parameterized SQL, transactions, FK constraints)
SQLite database file  (db/petty_cash.db)
```

| Layer | Technology |
|---|---|
| Frontend | HTML5, Bootstrap 5.3 (vendored), custom CSS, vanilla JavaScript |
| Backend | Node.js 20+ (tested on 24), Express 4, express-session, bcryptjs, dotenv |
| Database | SQLite 3 via better-sqlite3 (no separate DB server to install) |
| Testing | Node built-in test runner (`node:test`) |

### Folder structure

```
.
├── server.js                  # entry point (HTTP server + graceful shutdown)
├── package.json
├── .env.example               # configuration template
├── db/
│   ├── schema.sql             # tables, constraints, indexes
│   ├── seed.sql               # sample departments, categories, advances, liquidations
│   └── init.js                # creates DB, loads schema + seed + admin user
├── src/
│   ├── app.js                 # Express app factory (session, static files, routers)
│   ├── config.js  db.js  errors.js  validate.js  middleware.js
│   ├── routes/                # auth, advances, liquidations, lookups, dashboard
│   └── services/advanceService.js   # balance & status rules
├── public/
│   ├── index.html             # login view + app shell
│   ├── css/styles.css         # Bootstrap theme built on the project palette
│   ├── js/app.js              # SPA logic
│   ├── assets/                # SVG logo and background
│   └── vendor/bootstrap/      # Bootstrap 5.3 (works offline)
├── tests/api.test.js          # integration tests
└── docs/                      # documentation, screenshots, Git workflow
```

## Setup & Installation

**Prerequisites:** [Node.js](https://nodejs.org) 20 or newer and Git.

```bash
# 1. Clone
git clone <PUBLIC-REPO-URL>
cd Group1_FP_PettyCashLiquidationSystem

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env          # Windows CMD/PowerShell: copy .env.example .env
# edit .env if you want a different port, DB path or admin password

# 4. Create the database (tables + sample data + admin account)
npm run db:init               # use `npm run db:reset` to wipe and rebuild

# 5. Run
npm start                     # then open http://localhost:3000
```

**Default login:** `admin` / `Admin@123` (change `ADMIN_PASSWORD` in `.env` *before* running `db:init`).

### Other commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start with auto-restart on file changes |
| `npm run db:reset` | Delete and recreate the database with seed data |
| `npm test` | Run the automated API tests (uses a temporary database) |

### Troubleshooting

- **"Database connection error ... Schema missing"** - run `npm run db:init`.
- **Port already in use** - change `PORT` in `.env`.
- **`better-sqlite3` install fails** - use a current Node LTS release (20/22/24) and re-run `npm install`.

## Business Rules (summary)

- Amounts must be positive (max 1,000,000.00); voucher numbers are unique; OR numbers are unique per advance.
- Expenses can only be recorded on `Approved`/`Partially Liquidated`/`Liquidated` advances, cannot be dated before the advance, and the total can never exceed the advance amount.
- An advance cannot be edited below what is already liquidated, and `Reconciled` advances are locked.
- An advance with liquidation entries cannot be deleted; departments/categories in use cannot be deleted.

## API (quick reference)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login`, `/api/auth/logout`; GET `/api/auth/me` | Session authentication |
| GET | `/api/dashboard` | Totals and breakdowns |
| GET / POST | `/api/advances` | List (`q`, `status`, `department_id`) / create |
| GET / PUT / DELETE | `/api/advances/:id` | Read / update / delete one advance |
| PATCH | `/api/advances/:id/status` | Approve, reconcile, reopen |
| GET / POST | `/api/liquidations` | List (`q`, `advance_id`, `category_id`) / create |
| GET / PUT / DELETE | `/api/liquidations/:id` | Read / update / delete one entry |
| GET / POST / PUT / DELETE | `/api/departments[/:id]`, `/api/categories[/:id]` | Lookup table CRUD |

Full request/response reference: [`docs/API.md`](docs/API.md).

## Documentation

| Document | Contents |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layers, request flow, error handling, security notes, limitations |
| [`docs/API.md`](docs/API.md) | Complete REST API reference with examples and error codes |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Schema, relationships, derived values and status workflow |
| [`docs/UI_GUIDE.md`](docs/UI_GUIDE.md) | Design system: palette, logo concept, components, accessibility |
| [`csharp/README.md`](csharp/README.md) | C# (ASP.NET Core) backend serving the same API |
| [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md) | Branching model and PR workflow |
| [`docs/Group1_FP_PettyCashLiquidationSystem.docx`](docs/Group1_FP_PettyCashLiquidationSystem.docx) | Final project documentation + user manual |
| [`AGENTS.md`](AGENTS.md) | Project notebook for AI coding agents |

## License

MIT - for academic use.
