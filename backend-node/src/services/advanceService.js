// Business rules for cash advances and liquidation balance/status.
const { getDb } = require('../db');
const { AppError } = require('../errors');

const ADVANCE_SELECT = `
  SELECT a.*, d.code AS department_code, d.name AS department_name,
         COALESCE((SELECT SUM(l.amount) FROM liquidations l WHERE l.advance_id = a.id), 0) AS liquidated_total,
         a.amount - COALESCE((SELECT SUM(l.amount) FROM liquidations l WHERE l.advance_id = a.id), 0) AS remaining_balance
  FROM cash_advances a JOIN departments d ON d.id = a.department_id`;

const round2 = (n) => Math.round(n * 100) / 100;

function getAdvance(id) {
  const row = getDb().prepare(ADVANCE_SELECT + ' WHERE a.id = ?').get(id);
  if (!row) throw new AppError(404, `Cash advance #${id} was not found.`, 'NOT_FOUND');
  row.liquidated_total = round2(row.liquidated_total);
  row.remaining_balance = round2(row.remaining_balance);
  return row;
}

function listAdvances({ q, status, department_id }) {
  const where = [], params = [];
  if (q) { where.push('(a.voucher_no LIKE ? OR a.custodian LIKE ? OR a.purpose LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (status) { where.push('a.status = ?'); params.push(status); }
  if (department_id) { where.push('a.department_id = ?'); params.push(Number(department_id)); }
  const sql = ADVANCE_SELECT + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY a.date_issued DESC, a.id DESC';
  return getDb().prepare(sql).all(...params).map((r) => ({
    ...r, liquidated_total: round2(r.liquidated_total), remaining_balance: round2(r.remaining_balance)
  }));
}

// Recomputes status after liquidation changes (never touches Pending or Reconciled).
function syncStatus(advanceId) {
  const db = getDb();
  const a = getAdvance(advanceId);
  if (['Pending', 'Reconciled'].includes(a.status)) return;
  let next = 'Approved';
  if (a.liquidated_total > 0 && a.remaining_balance > 0) next = 'Partially Liquidated';
  if (a.liquidated_total > 0 && a.remaining_balance <= 0) next = 'Liquidated';
  if (next !== a.status) {
    db.prepare("UPDATE cash_advances SET status = ?, updated_at = datetime('now') WHERE id = ?").run(next, advanceId);
  }
}

// Allowed manual transitions.
const TRANSITIONS = {
  Pending: ['Approved'],
  Liquidated: ['Reconciled'],
  Reconciled: ['Liquidated']
};

function changeStatus(id, target) {
  const a = getAdvance(id);
  const allowed = TRANSITIONS[a.status] || [];
  if (!allowed.includes(target)) {
    throw new AppError(409, `Cannot change status from "${a.status}" to "${target}".` +
      (allowed.length ? ` Allowed: ${allowed.join(', ')}.` : ' No manual change is allowed from this status.'), 'BAD_TRANSITION');
  }
  getDb().prepare("UPDATE cash_advances SET status = ?, updated_at = datetime('now') WHERE id = ?").run(target, id);
  return getAdvance(id);
}

module.exports = { getAdvance, listAdvances, syncStatus, changeStatus, round2 };
