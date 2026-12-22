const router = require('express').Router();
const { getDb } = require('../db');
const { AppError } = require('../errors');
const { clean, parseId } = require('../validate');
const svc = require('../services/advanceService');

const RULES = {
  voucher_no: {
    label: 'Voucher number',
    required: true,
    max: 30,
    pattern: /^[A-Za-z0-9-]+$/,
    patternMsg: 'Voucher number may contain letters, numbers and - only.'
  },
  department_id: { label: 'Department', required: true, type: 'id' },
  custodian: { label: 'Custodian', required: true, max: 100 },
  purpose: { label: 'Purpose', required: true, max: 200 },
  amount: { label: 'Amount', required: true, type: 'money' },
  date_issued: { label: 'Date issued', required: true, type: 'date' },
  remarks: { label: 'Remarks', max: 200 }
};

function ensureDepartment(id) {
  if (!getDb().prepare('SELECT 1 FROM departments WHERE id = ?').get(id)) {
    throw new AppError(
      400,
      'Validation failed.',
      'VALIDATION',
      { department_id: 'Selected department does not exist.' }
    );
  }
}

router.get('/', (req, res) => res.json(svc.listAdvances(req.query)));

router.get('/:id', (req, res) =>
  res.json(svc.getAdvance(parseId(req.params.id)))
);

router.post('/', (req, res) => {
  const d = clean(req.body, RULES);
  ensureDepartment(d.department_id);

  const info = getDb().prepare(
    `INSERT INTO cash_advances
      (voucher_no, department_id, custodian, purpose, amount, date_issued, remarks)
     VALUES
      (@voucher_no, @department_id, @custodian, @purpose, @amount, @date_issued, @remarks)`
  ).run(d);

  res.status(201).json(svc.getAdvance(info.lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const current = svc.getAdvance(id);

  if (current.status === 'Reconciled') {
    throw new AppError(
      409,
      'Reconciled advances are locked and cannot be edited.',
      'LOCKED'
    );
  }

  const d = clean(req.body, RULES);
  ensureDepartment(d.department_id);

  if (d.amount < current.liquidated_total) {
    throw new AppError(
      409,
      `Amount cannot be lower than the already liquidated total (${current.liquidated_total.toFixed(2)}).`,
      'AMOUNT_BELOW_LIQUIDATED'
    );
  }

  // Prevent changing the issue date to a date after an existing expense.
  const earlierExpense = getDb()
    .prepare(
      'SELECT 1 FROM liquidations WHERE advance_id = ? AND expense_date < ? LIMIT 1'
    )
    .get(id, d.date_issued);

  if (earlierExpense) {
    throw new AppError(
      409,
      'Date issued cannot be after an existing expense date.',
      'DATE_BEFORE_LIQUIDATION',
      {
        date_issued:
          'This advance has an expense dated before the selected issue date.'
      }
    );
  }

  getDb().prepare(
    `UPDATE cash_advances
       SET voucher_no = @voucher_no,
           department_id = @department_id,
           custodian = @custodian,
           purpose = @purpose,
           amount = @amount,
           date_issued = @date_issued,
           remarks = @remarks,
           updated_at = datetime('now')
     WHERE id = @id`
  ).run({ ...d, id });

  svc.syncStatus(id);
  res.json(svc.getAdvance(id));
});

router.patch('/:id/status', (req, res) => {
  const { status } = clean(req.body, {
    status: { label: 'Status', required: true, max: 30 }
  });

  res.json(svc.changeStatus(parseId(req.params.id), status));
});

router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id);
  const a = svc.getAdvance(id);

  if (a.status === 'Reconciled') {
    throw new AppError(
      409,
      'Reconciled advances cannot be deleted.',
      'LOCKED'
    );
  }

  const n = getDb()
    .prepare('SELECT COUNT(*) c FROM liquidations WHERE advance_id = ?')
    .get(id).c;

  if (n > 0) {
    throw new AppError(
      409,
      `Cannot delete: ${n} liquidation entr${n === 1 ? 'y exists' : 'ies exist'}. Delete them first.`,
      'HAS_LIQUIDATIONS'
    );
  }

  getDb().prepare('DELETE FROM cash_advances WHERE id = ?').run(id);
  res.json({ deleted: id });
});

module.exports = router;
