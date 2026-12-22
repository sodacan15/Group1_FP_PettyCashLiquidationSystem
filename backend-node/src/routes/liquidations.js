const router = require('express').Router();
const { getDb } = require('../db');
const { AppError } = require('../errors');
const { clean, parseId } = require('../validate');
const svc = require('../services/advanceService');

const RULES = {
  advance_id:   { label: 'Cash advance', required: true, type: 'id' },
  category_id:  { label: 'Category', required: true, type: 'id' },
  or_number:    { label: 'OR / receipt number', required: true, max: 30 },
  description:  { label: 'Description', required: true, max: 200 },
  amount:       { label: 'Amount', required: true, type: 'money' },
  expense_date: { label: 'Expense date', required: true, type: 'date' }
};

const SELECT = `SELECT l.*, c.name AS category_name, a.voucher_no, a.custodian, d.code AS department_code
  FROM liquidations l JOIN categories c ON c.id = l.category_id
  JOIN cash_advances a ON a.id = l.advance_id JOIN departments d ON d.id = a.department_id`;

function checkRefs(d) {
  if (!getDb().prepare('SELECT 1 FROM categories WHERE id = ?').get(d.category_id)) {
    throw new AppError(400, 'Validation failed.', 'VALIDATION', { category_id: 'Selected category does not exist.' });
  }
}

// Liquidation vs cash-advance checks shared by create/update.
function checkAgainstAdvance(advance, d, excludeId) {
  if (advance.status === 'Pending') throw new AppError(409, 'This advance is still Pending. Approve it before recording expenses.', 'NOT_APPROVED');
  if (advance.status === 'Reconciled') throw new AppError(409, 'This advance is Reconciled and locked.', 'LOCKED');
  if (d.expense_date < advance.date_issued) {
    throw new AppError(400, 'Validation failed.', 'VALIDATION', { expense_date: 'Expense date cannot be earlier than the date the advance was issued.' });
  }
  const others = getDb().prepare('SELECT COALESCE(SUM(amount),0) s FROM liquidations WHERE advance_id = ? AND id <> ?').get(advance.id, excludeId || 0).s;
  const remaining = svc.round2(advance.amount - others);
  if (d.amount > remaining) {
    throw new AppError(409, `Liquidation exceeds the cash advance. Available balance: ${remaining.toFixed(2)}.`, 'EXCEEDS_ADVANCE', { amount: `Maximum allowed is ${remaining.toFixed(2)}.` });
  }
}

router.get('/', (req, res) => {
  const where = [], params = [];
  if (req.query.advance_id) { where.push('l.advance_id = ?'); params.push(Number(req.query.advance_id)); }
  if (req.query.category_id) { where.push('l.category_id = ?'); params.push(Number(req.query.category_id)); }
  if (req.query.q) { where.push('(l.or_number LIKE ? OR l.description LIKE ? OR a.voucher_no LIKE ?)'); const q = `%${req.query.q}%`; params.push(q, q, q); }
  res.json(getDb().prepare(SELECT + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY l.expense_date DESC, l.id DESC').all(...params));
});

router.get('/:id', (req, res) => {
  const row = getDb().prepare(SELECT + ' WHERE l.id = ?').get(parseId(req.params.id));
  if (!row) throw new AppError(404, 'Liquidation entry not found.', 'NOT_FOUND');
  res.json(row);
});

router.post('/', (req, res) => {
  const d = clean(req.body, RULES);
  checkRefs(d);
  const advance = svc.getAdvance(d.advance_id);
  checkAgainstAdvance(advance, d);
  const tx = getDb().transaction(() => {
    const info = getDb().prepare(
      `INSERT INTO liquidations (advance_id, category_id, or_number, description, amount, expense_date)
       VALUES (@advance_id, @category_id, @or_number, @description, @amount, @expense_date)`).run(d);
    svc.syncStatus(d.advance_id);
    return info.lastInsertRowid;
  });
  const id = tx();
  res.status(201).json({ ...getDb().prepare(SELECT + ' WHERE l.id = ?').get(id), advance: svc.getAdvance(d.advance_id) });
});

router.put('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const existing = getDb().prepare('SELECT * FROM liquidations WHERE id = ?').get(id);
  if (!existing) throw new AppError(404, 'Liquidation entry not found.', 'NOT_FOUND');
  const d = clean(req.body, RULES);
  if (d.advance_id !== existing.advance_id) {
    throw new AppError(400, 'Validation failed.', 'VALIDATION', { advance_id: 'An entry cannot be moved to a different advance. Delete and re-create it instead.' });
  }
  checkRefs(d);
  checkAgainstAdvance(svc.getAdvance(d.advance_id), d, id);
  getDb().transaction(() => {
    getDb().prepare(`UPDATE liquidations SET category_id=@category_id, or_number=@or_number, description=@description,
      amount=@amount, expense_date=@expense_date WHERE id=@id`).run({ ...d, id });
    svc.syncStatus(d.advance_id);
  })();
  res.json({ ...getDb().prepare(SELECT + ' WHERE l.id = ?').get(id), advance: svc.getAdvance(d.advance_id) });
});

router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const existing = getDb().prepare('SELECT * FROM liquidations WHERE id = ?').get(id);
  if (!existing) throw new AppError(404, 'Liquidation entry not found.', 'NOT_FOUND');
  const advance = svc.getAdvance(existing.advance_id);
  if (advance.status === 'Reconciled') throw new AppError(409, 'This advance is Reconciled and locked.', 'LOCKED');
  getDb().transaction(() => {
    getDb().prepare('DELETE FROM liquidations WHERE id = ?').run(id);
    svc.syncStatus(existing.advance_id);
  })();
  res.json({ deleted: id, advance: svc.getAdvance(existing.advance_id) });
});

module.exports = router;
