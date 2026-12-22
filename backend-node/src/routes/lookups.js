// CRUD for lookup tables (departments, categories) with referential-integrity checks.
const express = require('express');
const { getDb } = require('../db');
const { AppError } = require('../errors');
const { clean, parseId } = require('../validate');

function lookupRouter({ table, label, rules, usedBy, order }) {
  const r = express.Router();

  r.get('/', (req, res) => {
    const q = (req.query.q || '').trim();
    const cols = Object.keys(rules);
    const where = q ? 'WHERE ' + cols.map((c) => `t.${c} LIKE @q`).join(' OR ') : '';
    const rows = getDb().prepare(
      `SELECT t.*, (SELECT COUNT(*) FROM ${usedBy.table} u WHERE u.${usedBy.fk} = t.id) AS usage_count
       FROM ${table} t ${where} ORDER BY ${order}`).all(q ? { q: `%${q}%` } : {});
    res.json(rows);
  });

  r.get('/:id', (req, res) => {
    const row = getDb().prepare(`SELECT * FROM ${table} WHERE id = ?`).get(parseId(req.params.id));
    if (!row) throw new AppError(404, `${label} not found.`, 'NOT_FOUND');
    res.json(row);
  });

  r.post('/', (req, res) => {
    const data = clean(req.body, rules);
    const cols = Object.keys(data);
    const info = getDb().prepare(
      `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map((c) => '@' + c).join(',')})`).run(data);
    res.status(201).json(getDb().prepare(`SELECT * FROM ${table} WHERE id = ?`).get(info.lastInsertRowid));
  });

  r.put('/:id', (req, res) => {
    const id = parseId(req.params.id);
    if (!getDb().prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)) throw new AppError(404, `${label} not found.`, 'NOT_FOUND');
    const data = clean(req.body, rules);
    const sets = Object.keys(data).map((c) => `${c} = @${c}`).join(', ');
    getDb().prepare(`UPDATE ${table} SET ${sets} WHERE id = @id`).run({ ...data, id });
    res.json(getDb().prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id));
  });

  r.delete('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const db = getDb();
    if (!db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)) throw new AppError(404, `${label} not found.`, 'NOT_FOUND');
    const n = db.prepare(`SELECT COUNT(*) c FROM ${usedBy.table} WHERE ${usedBy.fk} = ?`).get(id).c;
    if (n > 0) throw new AppError(409, `Cannot delete: ${label.toLowerCase()} is used by ${n} record(s).`, 'IN_USE');
    db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
    res.json({ deleted: id });
  });

  return r;
}

const departments = lookupRouter({
  table: 'departments', label: 'Department', order: 't.code',
  usedBy: { table: 'cash_advances', fk: 'department_id' },
  rules: {
    code: { label: 'Department code', required: true, max: 10, pattern: /^[A-Za-z0-9_-]+$/, patternMsg: 'Department code may contain letters, numbers, - and _ only.' },
    name: { label: 'Department name', required: true, max: 100 }
  }
});
const categories = lookupRouter({
  table: 'categories', label: 'Category', order: 't.name',
  usedBy: { table: 'liquidations', fk: 'category_id' },
  rules: {
    name: { label: 'Category name', required: true, max: 60 },
    description: { label: 'Description', max: 200 }
  }
});

module.exports = { departments, categories };
