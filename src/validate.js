// Small validation helpers. Each returns cleaned values or throws AppError(400) with per-field messages.
const { AppError } = require('./errors');

// Strict ISO date: the regex alone would accept things like 2026-02-31, and
// Date.parse is engine-dependent for overflow dates, so round-trip the value.
const isDate = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

function clean(body, rules) {
  const errors = {};
  const out = {};
  for (const [field, rule] of Object.entries(rules)) {
    let v = body ? body[field] : undefined;
    if (typeof v === 'string') v = v.trim();
    const empty = v === undefined || v === null || v === '';
    if (empty) {
      if (rule.required) errors[field] = `${rule.label} is required.`;
      else out[field] = rule.default !== undefined ? rule.default : '';
      continue;
    }
    switch (rule.type) {
      case 'money': {
        const n = Number(v);
        if (!Number.isFinite(n) || n <= 0) errors[field] = `${rule.label} must be a positive number.`;
        else if (n > 1000000) errors[field] = `${rule.label} must not exceed 1,000,000.00.`;
        else out[field] = Math.round(n * 100) / 100;
        break;
      }
      case 'date':
        if (!isDate(v)) errors[field] = `${rule.label} must be a valid date (YYYY-MM-DD).`;
        else out[field] = v;
        break;
      case 'id': {
        const n = Number(v);
        if (!Number.isInteger(n) || n <= 0) errors[field] = `${rule.label} is invalid.`;
        else out[field] = n;
        break;
      }
      default:
        v = String(v);
        if (rule.max && v.length > rule.max) errors[field] = `${rule.label} must be at most ${rule.max} characters.`;
        else if (rule.pattern && !rule.pattern.test(v)) errors[field] = rule.patternMsg || `${rule.label} is invalid.`;
        else out[field] = v;
    }
  }
  if (Object.keys(errors).length) throw new AppError(400, 'Validation failed.', 'VALIDATION', errors);
  return out;
}

function parseId(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new AppError(400, 'Invalid ID supplied.', 'INVALID_ID');
  return n;
}

module.exports = { clean, parseId, isDate };
