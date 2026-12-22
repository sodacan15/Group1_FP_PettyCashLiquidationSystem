const { AppError } = require('./errors');

function requireAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  next(new AppError(401, 'Please log in to continue.', 'UNAUTHENTICATED'));
}

function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
}

// Central error handler: maps SQLite constraint errors to friendly 409/400 messages.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') err = new AppError(400, 'Malformed JSON body.', 'BAD_JSON');
  if (err.code && String(err.code).startsWith('SQLITE_CONSTRAINT')) {
    const m = /UNIQUE constraint failed: (\w+)\.(\w+)/.exec(err.message);
    if (m) err = new AppError(409, `Duplicate value: ${m[2].replace('_', ' ')} already exists.`, 'DUPLICATE');
    else if (/FOREIGN KEY/.test(err.message)) err = new AppError(409, 'Operation blocked: record is referenced by other records.', 'IN_USE');
    else err = new AppError(400, 'Data violates a database constraint.', 'CONSTRAINT');
  }
  if (!(err instanceof AppError)) {
    console.error(err);
    err = new AppError(500, 'Unexpected server error.', 'INTERNAL');
  }
  res.status(err.status).json({ error: { code: err.code, message: err.message, fields: err.fields } });
}

module.exports = { requireAuth, notFound, errorHandler };
