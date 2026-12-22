// Integration tests: run against a temporary database.  npm test
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const dbFile = path.join(os.tmpdir(), `pcl-test-${Date.now()}.db`);
process.env.DB_PATH = dbFile;
process.env.SESSION_SECRET = 'test';
execFileSync('node', [path.join(__dirname, '..', 'db', 'init.js'), '--reset'], { env: process.env, stdio: 'ignore' });

const { createApp } = require('../src/app');
const { closeDb } = require('../src/db');
let server, base, cookie = '';

async function api(method, url, body) {
  const res = await fetch(base + url, {
    method, headers: { 'Content-Type': 'application/json', cookie },
    body: body ? JSON.stringify(body) : undefined
  });
  const sc = res.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return { status: res.status, body: await res.json().catch(() => null) };
}

test.before(async () => {
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}`;
  await api('POST', '/api/auth/login', { username: 'admin', password: 'Admin@123' });
});
test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(dbFile + suffix, { force: true });
});

test('rejects unauthenticated and bad login', async () => {
  const saved = cookie; cookie = '';
  assert.strictEqual((await api('GET', '/api/advances')).status, 401);
  assert.strictEqual((await api('POST', '/api/auth/login', { username: 'admin', password: 'x' })).status, 401);
  cookie = saved;
});

test('advance validation: required, positive amount, bad department, duplicate voucher', async () => {
  let r = await api('POST', '/api/advances', {});
  assert.strictEqual(r.status, 400); assert.ok(r.body.error.fields.voucher_no);
  r = await api('POST', '/api/advances', { voucher_no: 'T-1', department_id: 1, custodian: 'A', purpose: 'p', amount: -5, date_issued: '2026-12-10' });
  assert.strictEqual(r.status, 400); assert.ok(r.body.error.fields.amount);
  r = await api('POST', '/api/advances', { voucher_no: 'T-1', department_id: 1, custodian: 'A', purpose: 'p', amount: 2000000, date_issued: '2026-12-10' });
  assert.strictEqual(r.status, 400); assert.ok(r.body.error.fields.amount);
  r = await api('POST', '/api/advances', { voucher_no: 'T-1', department_id: 1, custodian: 'A', purpose: 'p', amount: 100, date_issued: '2026-02-31' });
  assert.strictEqual(r.status, 400); assert.ok(r.body.error.fields.date_issued);
  r = await api('POST', '/api/advances', { voucher_no: 'T-1', department_id: 999, custodian: 'A', purpose: 'p', amount: 100, date_issued: '2026-12-10' });
  assert.ok(r.body.error.fields.department_id);
  r = await api('POST', '/api/advances', { voucher_no: 'PCV-2026-001', department_id: 1, custodian: 'A', purpose: 'p', amount: 100, date_issued: '2026-12-10' });
  assert.strictEqual(r.status, 409);
  assert.strictEqual((await api('GET', '/api/advances/abc')).status, 400);
  assert.strictEqual((await api('GET', '/api/advances/9999')).status, 404);
});

test('full lifecycle: create, approve, liquidate, over-liquidation blocked, reconcile, delete rules', async () => {
  let r = await api('POST', '/api/advances', { voucher_no: 'T-100', department_id: 1, custodian: 'Tester', purpose: 'Lifecycle', amount: 1000, date_issued: '2026-12-10' });
  assert.strictEqual(r.status, 201); const id = r.body.id;
  assert.strictEqual(r.body.status, 'Pending'); assert.strictEqual(r.body.remaining_balance, 1000);

  r = await api('POST', '/api/liquidations', { advance_id: id, category_id: 1, or_number: 'R1', description: 'x', amount: 100, expense_date: '2026-12-11' });
  assert.strictEqual(r.status, 409); assert.strictEqual(r.body.error.code, 'NOT_APPROVED');

  r = await api('PATCH', `/api/advances/${id}/status`, { status: 'Approved' });
  assert.strictEqual(r.body.status, 'Approved');

  r = await api('POST', '/api/liquidations', { advance_id: id, category_id: 1, or_number: 'R1', description: 'x', amount: 400, expense_date: '2026-12-11' });
  assert.strictEqual(r.status, 201); assert.strictEqual(r.body.advance.status, 'Partially Liquidated'); assert.strictEqual(r.body.advance.remaining_balance, 600);
  const l1 = r.body.id;

  r = await api('POST', '/api/liquidations', { advance_id: id, category_id: 1, or_number: 'R1', description: 'dup', amount: 10, expense_date: '2026-12-11' });
  assert.strictEqual(r.status, 409);
  r = await api('POST', '/api/liquidations', { advance_id: id, category_id: 1, or_number: 'R2', description: 'too much', amount: 700, expense_date: '2026-12-11' });
  assert.strictEqual(r.body.error.code, 'EXCEEDS_ADVANCE');
  r = await api('POST', '/api/liquidations', { advance_id: id, category_id: 1, or_number: 'R3', description: 'early', amount: 10, expense_date: '2026-12-01' });
  assert.ok(r.body.error.fields.expense_date);

  r = await api('PUT', `/api/advances/${id}`, { voucher_no: 'T-100', department_id: 1, custodian: 'Tester', purpose: 'Lifecycle', amount: 300, date_issued: '2026-12-10' });
  assert.strictEqual(r.body.error.code, 'AMOUNT_BELOW_LIQUIDATED');

  r = await api('POST', '/api/liquidations', { advance_id: id, category_id: 2, or_number: 'R2', description: 'rest', amount: 600, expense_date: '2026-12-12' });
  assert.strictEqual(r.body.advance.status, 'Liquidated'); assert.strictEqual(r.body.advance.remaining_balance, 0);

  r = await api('DELETE', `/api/liquidations/${l1}`);
  assert.strictEqual(r.body.advance.status, 'Partially Liquidated');
  r = await api('PUT', `/api/liquidations/${l1 + 1}`, { advance_id: id, category_id: 2, or_number: 'R2', description: 'rest', amount: 600, expense_date: '2026-12-12' });
  assert.strictEqual(r.status, 200);

  assert.strictEqual((await api('DELETE', `/api/advances/${id}`)).body.error.code, 'HAS_LIQUIDATIONS');
  r = await api('PATCH', `/api/advances/${id}/status`, { status: 'Reconciled' });
  assert.strictEqual(r.status, 409);
});

test('lookups: CRUD, duplicates, in-use deletion blocked', async () => {
  let r = await api('POST', '/api/departments', { code: 'IT', name: 'IT Office' });
  assert.strictEqual(r.status, 201); const id = r.body.id;
  assert.strictEqual((await api('POST', '/api/departments', { code: 'IT', name: 'Other' })).status, 409);
  assert.strictEqual((await api('POST', '/api/departments', { code: 'bad code!', name: 'X' })).status, 400);
  r = await api('PUT', `/api/departments/${id}`, { code: 'IT', name: 'IT Services' });
  assert.strictEqual(r.body.name, 'IT Services');
  assert.strictEqual((await api('DELETE', `/api/departments/${id}`)).status, 200);
  assert.strictEqual((await api('DELETE', '/api/departments/1')).body.error.code, 'IN_USE');
  assert.strictEqual((await api('DELETE', '/api/categories/1')).body.error.code, 'IN_USE');
});

test('dashboard totals reconcile', async () => {
  const r = await api('GET', '/api/dashboard');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(Math.round((r.body.total_issued - r.body.total_liquidated) * 100), Math.round(r.body.outstanding_balance * 100));
});

test('DB connection error returns 503', async () => {
  closeDb();
  // Point the DB path under a regular file: the parent "directory" can never be
  // created, on any OS, so opening the database must fail.
  const blocker = path.join(os.tmpdir(), `pcl-blocker-${Date.now()}`);
  fs.writeFileSync(blocker, 'not a directory');
  require('../src/config').dbPath = path.join(blocker, 'x.db');
  try {
    const r = await api('GET', '/api/health');
    assert.strictEqual(r.status, 503);
    assert.strictEqual(r.body.error.code, 'DB_CONNECTION');
  } finally {
    fs.rmSync(blocker, { force: true });
  }
});
