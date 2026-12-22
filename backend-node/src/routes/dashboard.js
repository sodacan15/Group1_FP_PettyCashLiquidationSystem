const router = require('express').Router();
const { getDb } = require('../db');
const { round2 } = require('../services/advanceService');

router.get('/', (req, res) => {
  const db = getDb();
  const t = db.prepare(`SELECT COUNT(*) advances, COALESCE(SUM(amount),0) issued FROM cash_advances`).get();
  const liq = db.prepare('SELECT COALESCE(SUM(amount),0) s FROM liquidations').get().s;
  const byStatus = db.prepare('SELECT status, COUNT(*) count FROM cash_advances GROUP BY status').all();
  const byDept = db.prepare(`SELECT d.code, COALESCE(SUM(a.amount),0) issued,
      COALESCE((SELECT SUM(l.amount) FROM liquidations l JOIN cash_advances x ON x.id=l.advance_id WHERE x.department_id=d.id),0) liquidated
      FROM departments d LEFT JOIN cash_advances a ON a.department_id=d.id GROUP BY d.id ORDER BY d.code`).all();
  res.json({
    total_advances: t.advances,
    total_issued: round2(t.issued),
    total_liquidated: round2(liq),
    outstanding_balance: round2(t.issued - liq),
    by_status: byStatus,
    by_department: byDept.map((d) => ({ ...d, issued: round2(d.issued), liquidated: round2(d.liquidated) }))
  });
});

module.exports = router;
