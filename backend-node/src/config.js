const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const root = path.join(__dirname, '..', '..');
module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  env: process.env.NODE_ENV || 'development',
  dbPath: path.resolve(process.env.DB_PATH || path.join(root, 'db', 'petty_cash.db')),
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret',
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@123'
};
