# C# Backend (ASP.NET Core)

An alternative backend for the Petty Cash & Liquidation System, written in **C# on ASP.NET Core**
(.NET 10). It serves the **same REST API** as the Node/Express backend, so the existing Bootstrap
frontend in `../public/` works unchanged against either one.

## Requirements

- [.NET SDK 10](https://dotnet.microsoft.com) or newer

## Run

```powershell
# from the repository root
dotnet run --project csharp/PettyCash.Api
# then open http://localhost:3000
```

The port comes from `PORT` (in `.env` or the environment); it defaults to `3000`, the same as the
Node app - run only one backend at a time or set a different `PORT`.

## Database

The C# backend uses the same SQLite file as the Node backend (`DB_PATH`, default
`db/petty_cash.db`) and the same schema/seed files, so both can share the data.

```powershell
dotnet run --project csharp/PettyCash.Api -- --init-db    # create tables + seed + admin user
dotnet run --project csharp/PettyCash.Api -- --init-db --reset   # wipe and rebuild
```

(`npm run db:init` from the root does the same thing.)

## Structure

```
csharp/PettyCash.Api/
  Program.cs           app setup: auth cookie, static frontend, route mounting
  Config.cs            env/.env configuration, repo-root discovery
  Db.cs                SQLite connections + query helpers (WAL, foreign keys)
  AppError.cs          status + code + field errors
  ErrorHandling.cs     central error handler (SQLite constraint translation)
  Validation.cs        rule-based input validation (clean/parseId/isDate)
  AdvanceService.cs    balance and status business rules
  AuthRoutes.cs        login / logout / me
  AdvanceRoutes.cs     cash advance CRUD + status transitions
  LiquidationRoutes.cs liquidation CRUD + over-liquidation checks
  LookupRoutes.cs      departments and categories CRUD with in-use protection
  DashboardRoutes.cs   totals and breakdowns
  DbInit.cs            --init-db database setup
```

## Differences from the Node backend

- Cookie authentication (`pettycash.sid`) instead of express-session's memory store, so sessions
  survive a restart.
- `BCrypt.Net-Next` verifies the same bcrypt hashes created by the Node seed.
- Everything else mirrors the Node behaviour: same routes, filters, validation messages, error
  envelope `{ error: { code, message, fields } }`, status workflow and derived balances.
