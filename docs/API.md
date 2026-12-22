# REST API Reference

Base URL: `http://localhost:3000/api` (the port comes from `PORT` in `.env`).
All requests and responses are JSON (`Content-Type: application/json`).

## Authentication

The API uses a cookie session (`express-session`). Log in once and the browser sends the cookie
automatically.

| Method | Endpoint | Auth | Body | Success |
|---|---|---|---|---|
| POST | `/auth/login` | public | `{"username":"admin","password":"Admin@123"}` | `200` user object |
| POST | `/auth/logout` | session | - | `200 {"ok":true}` |
| GET | `/auth/me` | public* | - | `200` user object, or `401 UNAUTHENTICATED` |
| GET | `/health` | public | - | `200 {"status":"ok"}` (opens the DB, so `503` if it is broken) |

\* `/auth/me` is public only in the sense that it answers with 401 instead of redirecting.

Every other `/api/*` route requires a session and returns `401 UNAUTHENTICATED` without one.
The login route regenerates the session ID to prevent session fixation.

User object: `{ "id": 1, "username": "admin", "full_name": "System Administrator", "role": "admin" }`

## Error format

Every failure uses the same shape:

```json
{ "error": { "code": "VALIDATION", "message": "Validation failed.",
             "fields": { "amount": "Amount must be a positive number." } } }
```

`fields` is `null` when the error is not tied to specific inputs.

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION` | 400 | Invalid or missing input (see `fields`) |
| `INVALID_ID` | 400 | `:id` is not a positive integer |
| `BAD_JSON` | 400 | Malformed JSON body |
| `CONSTRAINT` | 400 | Other database CHECK constraint violation |
| `UNAUTHENTICATED` | 401 | No session |
| `BAD_CREDENTIALS` | 401 | Wrong username or password |
| `NOT_FOUND` | 404 | Record or route does not exist |
| `DUPLICATE` | 409 | UNIQUE violation (voucher number, OR number per advance, department code...) |
| `IN_USE` | 409 | Record is referenced by other records |
| `LOCKED` | 409 | Advance is `Reconciled` |
| `HAS_LIQUIDATIONS` | 409 | Advance still has liquidation entries |
| `NOT_APPROVED` | 409 | Advance is still `Pending` |
| `EXCEEDS_ADVANCE` | 409 | Liquidation amount above the remaining balance |
| `AMOUNT_BELOW_LIQUIDATED` | 409 | Advance amount lowered below liquidated total |
| `DATE_BEFORE_LIQUIDATION` | 409 | Issue date moved after an existing expense |
| `BAD_TRANSITION` | 409 | Status change not allowed |
| `DB_CONNECTION` | 503 | Database missing/unreachable |
| `INTERNAL` | 500 | Unexpected server error |

---

## Dashboard

### `GET /dashboard`

```json
{
  "total_advances": 3,
  "total_issued": 10000,
  "total_liquidated": 2950,
  "outstanding_balance": 7050,
  "by_status": [ { "status": "Approved", "count": 1 }, { "status": "Partially Liquidated", "count": 1 }, { "status": "Pending", "count": 1 } ],
  "by_department": [ { "code": "ACCT", "issued": 3000, "liquidated": 0 }, { "code": "CCS", "issued": 5000, "liquidated": 2950 } ]
}
```

`outstanding_balance = total_issued - total_liquidated`; all money values are rounded to 2 decimals.

---

## Cash advances

### `GET /advances`

Query filters (all optional, combinable): `q` (matches voucher, custodian or purpose),
`status` (one of the five statuses), `department_id`.

Returns an array of advance objects sorted by `date_issued DESC, id DESC`.

```json
{
  "id": 1, "voucher_no": "PCV-2026-001", "department_id": 1,
  "custodian": "Maria Santos", "purpose": "Monthly office supplies",
  "amount": 5000, "date_issued": "2026-12-01", "status": "Partially Liquidated",
  "remarks": "", "created_at": "2026-12-21 08:00:00", "updated_at": "2026-12-21 08:00:00",
  "department_code": "CCS", "department_name": "College of Computer Science",
  "liquidated_total": 2950, "remaining_balance": 2050
}
```

### `GET /advances/:id`
Returns one advance (same shape). `404 NOT_FOUND` if it does not exist, `400 INVALID_ID` for a
non-numeric id.

### `POST /advances`

```json
{ "voucher_no": "PCV-2026-004", "department_id": 1, "custodian": "R. Marone",
  "purpose": "Team meeting supplies", "amount": 1500, "date_issued": "2026-12-21",
  "remarks": "optional" }
```

| Field | Rules |
|---|---|
| voucher_no | required, max 30, `[A-Za-z0-9-]`, unique |
| department_id | required, must exist |
| custodian | required, max 100 |
| purpose | required, max 200 |
| amount | required, > 0, <= 1,000,000, rounded to 2 decimals |
| date_issued | required, valid `YYYY-MM-DD` |
| remarks | optional, max 200 |

`201 Created` with the new advance (status `Pending`).

### `PUT /advances/:id`
Same body/validation as create. Additional rules:

- `409 LOCKED` if the advance is `Reconciled`
- `409 AMOUNT_BELOW_LIQUIDATED` if the new amount is below the liquidated total
- `409 DATE_BEFORE_LIQUIDATION` (field `date_issued`) if an expense is dated before the new issue date
- Status is re-synchronized after the update.

### `PATCH /advances/:id/status`

```json
{ "status": "Approved" }
```

Allowed manual transitions: `Pending -> Approved`, `Liquidated -> Reconciled`,
`Reconciled -> Liquidated` (Reopen). Anything else: `409 BAD_TRANSITION`.
Returns the updated advance.

### `DELETE /advances/:id`
`200 {"deleted":1}`.
Blocked with `409 LOCKED` when `Reconciled`, and `409 HAS_LIQUIDATIONS` when entries exist.

---

## Liquidations

### `GET /liquidations`

Filters: `q` (OR number, description or voucher), `advance_id`, `category_id`.
Each row includes joined fields:

```json
{ "id": 1, "advance_id": 1, "category_id": 1, "or_number": "OR-1001",
  "description": "Bond paper (5 reams)", "amount": 1750, "expense_date": "2026-12-02",
  "created_at": "2026-12-21 08:00:00",
  "category_name": "Office Supplies", "voucher_no": "PCV-2026-001",
  "custodian": "Maria Santos", "department_code": "CCS" }
```

### `GET /liquidations/:id`
One entry, same shape. `404 NOT_FOUND` if missing.

### `POST /liquidations`

```json
{ "advance_id": 1, "category_id": 1, "or_number": "OR-1003",
  "description": "Folders and bond paper", "amount": 450, "expense_date": "2026-12-21" }
```

| Field | Rules |
|---|---|
| advance_id | required, existing advance |
| category_id | required, existing category |
| or_number | required, max 30, unique per advance |
| description | required, max 200 |
| amount | required, > 0, <= remaining balance of the advance |
| expense_date | required, >= the advance's `date_issued` |

Business-rule errors: `409 NOT_APPROVED` (advance still `Pending`), `409 LOCKED` (Reconciled),
`409 EXCEEDS_ADVANCE` (field `amount` shows the maximum allowed), field error on `expense_date`
when it is earlier than the issue date, `409 DUPLICATE` for a repeated OR number on the same advance.

`201 Created` with the entry plus `"advance": { ...refreshed advance }`. Insert and status
synchronization run in a single transaction.

### `PUT /liquidations/:id`
Same body as create, but `advance_id` cannot change (`400 VALIDATION` on that field - delete and
re-create instead). The over-liquidation check excludes the entry being edited. Returns the entry
plus the refreshed advance.

### `DELETE /liquidations/:id`
`200 {"deleted":1,"advance":{...}}`. Balance is restored and the status falls back
(e.g. `Liquidated -> Partially Liquidated`). `409 LOCKED` when the advance is `Reconciled`.

---

## Departments and categories

Both lookup tables expose the same CRUD surface:

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/departments` (or `/categories`) | `q` search; each row includes `usage_count` |
| GET | `/departments/:id` | `404 NOT_FOUND` when missing |
| POST | `/departments` | `201` with the created row |
| PUT | `/departments/:id` | `404` when missing |
| DELETE | `/departments/:id` | `409 IN_USE` while referenced |

Bodies:

- Department: `{"code":"CCS","name":"College of Computer Science"}` - code required, max 10,
  `[A-Za-z0-9_-]`, unique; name required, max 100, unique.
- Category: `{"name":"Office Supplies","description":"Paper, ink, folders"}` - name required,
  max 60, unique; description optional, max 200.

---

## Example session with PowerShell

```powershell
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/auth/login `
  -ContentType 'application/json' -WebSession $s `
  -Body '{"username":"admin","password":"Admin@123"}'
Invoke-RestMethod -Uri http://localhost:3000/api/advances -WebSession $s
```
