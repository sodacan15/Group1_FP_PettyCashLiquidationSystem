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

- Login with cookie-session authentication (seeded administrator account), with a show/hide
  password toggle and a Caps Lock warning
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
ASP.NET Core REST API  (backend/)  <- primary backend
        |  Microsoft.Data.Sqlite (parameterized SQL, transactions, FK constraints)
SQLite database file  (db/petty_cash.db)
```

A second, functionally equivalent implementation of the same REST API exists in
[`backend-node/`](backend-node/README.md) (Node.js + Express), kept as a reference.

| Layer | Technology |
|---|---|
| Backend (main) | C# on ASP.NET Core (.NET 10), cookie authentication, BCrypt.Net-Next, Microsoft.Data.Sqlite |
| Backend (reference) | Node.js 20+, Express 4, express-session, bcryptjs, dotenv |
| Frontend | HTML5, Bootstrap 5.3 (vendored), custom CSS theme, vanilla JavaScript |
| Database | SQLite 3 - no separate database server |
| Testing | xUnit integration tests (`backend-tests/`); Node built-in test runner for the reference backend |

### Folder structure

```
.
├── backend/                   # C# ASP.NET Core backend (main)
│   ├── Program.cs             # app setup: auth, static frontend, routes
│   ├── Config.cs  Db.cs  AppError.cs  ErrorHandling.cs  Json.cs  Validation.cs
│   ├── AdvanceService.cs      # balance & status business rules
│   ├── AuthRoutes.cs  AdvanceRoutes.cs  LiquidationRoutes.cs  LookupRoutes.cs  DashboardRoutes.cs
│   ├── DbInit.cs              # --init-db / --reset
│   └── PettyCash.Api.csproj
├── backend-tests/             # xUnit integration tests for the C# backend
├── backend-node/              # Node.js + Express implementation (reference)
│   ├── server.js  package.json  init-db.js
│   ├── src/                   # routes, services, middleware
│   └── tests/api.test.js
├── public/                    # frontend: index.html, css, js, assets, Bootstrap
├── db/                        # schema.sql, seed.sql, petty_cash.db
├── docs/                      # documentation, screenshots, DOCX
├── PettyCash.slnx             # .NET solution (backend + tests)
├── README.md  AGENTS.md  LICENSE
```

## Setup & Installation

**Prerequisites:** [.NET SDK 10](https://dotnet.microsoft.com) or newer (Node.js 20+ only if you
want to run the reference backend).

```bash
# 1. Clone
git clone <PUBLIC-REPO-URL>
cd Group1_FP_PettyCashLiquidationSystem

# 2. Configure the environment (optional - sensible defaults exist)
cp .env.example .env          # Windows: copy .env.example .env

# 3. Create the database (tables + sample data + admin account)
dotnet run --project backend -- --init-db
# use `--init-db --reset` to wipe and rebuild

# 4. Run
dotnet run --project backend        # then open http://localhost:3000
```

**Default login:** `admin` / `Admin@123` (change `ADMIN_PASSWORD` in `.env` *before* initializing
the database).

### Other commands

| Command | Purpose |
|---|---|
| `dotnet test` | Run the xUnit integration tests (from the repo root) |
| `dotnet build` | Build the backend and tests |
| `dotnet run --project backend -- --init-db --reset` | Delete and recreate the database with seed data |
| `cd backend-node; npm install; npm start` | Run the Node/Express reference backend |
| `cd backend-node; npm test` | Run the Node integration tests |

### Troubleshooting

- **"Database connection error ... Schema missing"** - run `dotnet run --project backend -- --init-db`.
- **Port already in use** - change `PORT` in `.env` (both backends default to 3000).
- **`dotnet` not found** - install the .NET SDK 10.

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
| [`backend/README.md`](backend/README.md) | C# backend: structure, database setup, parity notes |
| [`backend-node/README.md`](backend-node/README.md) | Node reference backend |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layers, request flow, error handling, security notes, limitations |
| [`docs/API.md`](docs/API.md) | Complete REST API reference with examples and error codes |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Schema, relationships, derived values and status workflow |
| [`docs/UI_GUIDE.md`](docs/UI_GUIDE.md) | Design system: palette, logo concept, components, accessibility |
| [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md) | Branching model and PR workflow |
| [`docs/Group1_FP_PettyCashLiquidationSystem.docx`](docs/Group1_FP_PettyCashLiquidationSystem.docx) | Final project documentation + user manual |
| [`AGENTS.md`](AGENTS.md) | Project notebook for AI coding agents |

## License

MIT - for academic use. See [`LICENSE`](LICENSE).
