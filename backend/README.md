# C# Backend (ASP.NET Core) - main backend

The primary backend of the Petty Cash & Liquidation System, written in **C# on ASP.NET Core**
(.NET 10). It serves the REST API and the Bootstrap frontend from `../public/`.

## Requirements

- [.NET SDK 10](https://dotnet.microsoft.com) or newer

## Run

```powershell
# from the repository root
dotnet run --project backend
# then open http://localhost:3000
```

The port comes from `PORT` (in `.env` or the environment) and defaults to `3000`.

## Database

The backend uses the SQLite file at `DB_PATH` (default `db/petty_cash.db` at the repository root)
with the schema and seed files in `db/`.

```powershell
dotnet run --project backend -- --init-db          # create tables + seed + admin user
dotnet run --project backend -- --init-db --reset  # wipe and rebuild
```

## Tests

The integration tests live in `../backend-tests` (xUnit + `WebApplicationFactory`, run against a
temporary SQLite database):

```powershell
dotnet test
```

## Structure

```
backend/
  Program.cs           app setup: cookie auth, static frontend, route mounting
  Config.cs            env/.env configuration, repo-root discovery
  Db.cs                SQLite connections + query helpers (WAL, foreign keys)
  AppError.cs          status + code + field errors
  ErrorHandling.cs     central error handler (SQLite constraint translation)
  Json.cs              request body parsing
  Validation.cs        rule-based input validation (clean/parseId/isDate)
  AdvanceService.cs    balance and status business rules
  AuthRoutes.cs        login / logout / me
  AdvanceRoutes.cs     cash advance CRUD + status transitions
  LiquidationRoutes.cs liquidation CRUD + over-liquidation checks
  LookupRoutes.cs      departments and categories CRUD with in-use protection
  DashboardRoutes.cs   totals and breakdowns
  DbInit.cs            --init-db database setup
```

## Notes

- Cookie authentication (`pettycash.sid`) keeps sessions across restarts, unlike the Node
  reference backend's in-memory store.
- `BCrypt.Net-Next` verifies the same bcrypt hashes created by the Node seed.
- The REST contract (routes, filters, validation messages, error envelope, status workflow and
  derived balances) is identical to the Node implementation in `../backend-node`.
