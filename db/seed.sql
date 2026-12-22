-- Sample data (the admin user is inserted by db/init.js so the password is hashed)
INSERT OR IGNORE INTO departments (code, name) VALUES
  ('CCS',  'College of Computer Science'),
  ('ACCT', 'Accounting Office'),
  ('REG',  'Registrar'),
  ('HR',   'Human Resources');

INSERT OR IGNORE INTO categories (name, description) VALUES
  ('Office Supplies', 'Paper, ink, folders, pens'),
  ('Transportation',  'Fares, fuel, parking'),
  ('Meals & Snacks',  'Meetings and events'),
  ('Utilities',       'Load, minor utility payments'),
  ('Repairs',         'Minor repairs and maintenance');

INSERT OR IGNORE INTO cash_advances (voucher_no, department_id, custodian, purpose, amount, date_issued, status, remarks) VALUES
  ('PCV-2026-001', 1, 'Maria Santos',  'Monthly office supplies',      5000.00, '2026-12-01', 'Approved', ''),
  ('PCV-2026-002', 2, 'Jose Reyes',    'Courier and transport fees',   3000.00, '2026-12-03', 'Pending',  ''),
  ('PCV-2026-003', 3, 'Ana Cruz',      'Seminar snacks',               2000.00, '2026-12-05', 'Approved', '');

INSERT OR IGNORE INTO liquidations (advance_id, category_id, or_number, description, amount, expense_date) VALUES
  (1, 1, 'OR-1001', 'Bond paper (5 reams)', 1750.00, '2026-12-02'),
  (1, 1, 'OR-1002', 'Printer ink',          1200.00, '2026-12-04');

UPDATE cash_advances SET status = 'Partially Liquidated' WHERE voucher_no = 'PCV-2026-001';
