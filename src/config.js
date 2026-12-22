require('dotenv').config();
const path = require('path');

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  env: process.env.NODE_ENV || 'development',
  dbPath: path.resolve(process.env.DB_PATH || './db/petty_cash.db'),
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret',
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@123'
};
