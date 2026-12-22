# Node Backend (Express) - reference implementation

A functional equivalent of the main C# backend, written in **Node.js + Express 4**. It serves the
same REST API and the same Bootstrap frontend from `../public/`. It is kept as a reference and for
cross-checking behaviour; the C# backend in `../backend` is the primary implementation.

## Requirements

- Node.js 20 or newer

## Run

```powershell
cd backend-node
npm install
npm start          # http://localhost:3000 (PORT from ../.env or the environment)
```

## Database

```powershell
npm run db:init    # create tables + seed + admin user
npm run db:reset   # wipe and rebuild
```

Uses `DB_PATH` when set, otherwise `../db/petty_cash.db` at the repository root.

## Tests

```powershell
npm test           # node --test tests/api.test.js
```

## Structure

```
backend-node/
  server.js          entry point
  init-db.js         database setup (schema + seed + admin)
  src/               app.js, config.js, db.js, errors.js, validate.js, middleware.js
  src/routes/        auth, advances, liquidations, lookups, dashboard
  src/services/      advanceService.js (balance & status rules)
  tests/             api.test.js
```
