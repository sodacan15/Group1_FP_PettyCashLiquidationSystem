const path = require('path');
const express = require('express');
const session = require('express-session');
const config = require('./config');
const { requireAuth, notFound, errorHandler } = require('./middleware');
const { departments, categories } = require('./routes/lookups');

function createApp() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(session({
    secret: config.sessionSecret, resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }
  }));

  app.use(express.static(path.join(__dirname, '..', '..', 'public')));

  app.get('/api/health', (req, res) => {
    require('./db').getDb();
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api', requireAuth);
  app.use('/api/dashboard', require('./routes/dashboard'));
  app.use('/api/departments', departments);
  app.use('/api/categories', categories);
  app.use('/api/advances', require('./routes/advances'));
  app.use('/api/liquidations', require('./routes/liquidations'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
