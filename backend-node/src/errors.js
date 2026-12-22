class AppError extends Error {
  constructor(status, message, code, fields) {
    super(message);
    this.status = status;
    this.code = code || 'ERROR';
    this.fields = fields || null;
  }
}
module.exports = { AppError };
