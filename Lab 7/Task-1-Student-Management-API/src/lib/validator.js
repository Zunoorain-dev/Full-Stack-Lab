// Tiny schema validator.
// A schema maps field -> list of checks. Each check returns an error message or null.
//
//   const schema = { name: [required(), text(3, 60)], semester: [required(), int(1, 8)] };
//   const { data, errors } = validate(schema, req.body, { partial: false });

import { ApiError } from './errors.js';

const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

// ---- check builders --------------------------------------------------------

export const required = () => ({ required: true });

export const text = (min = 1, max = 255) => (v, field) => {
  if (typeof v !== 'string') return `${field} must be a string`;
  const len = v.trim().length;
  if (len < min || len > max) return `${field} must be ${min}-${max} characters long`;
  return null;
};

export const matches = (regex, hint) => (v, field) =>
  regex.test(String(v).trim()) ? null : `${field} ${hint}`;

export const email = () => (v, field) =>
  typeof v === 'string' && /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(v.trim()) ? null : `${field} must be a valid email`;

export const int = (min, max) => (v, field) => {
  const n = Number(v);
  if (typeof v === 'boolean' || !Number.isInteger(n)) return `${field} must be a whole number`;
  if (n < min || n > max) return `${field} must be between ${min} and ${max}`;
  return null;
};

export const num = (min, max) => (v, field) => {
  const n = Number(v);
  if (typeof v === 'boolean' || !Number.isFinite(n)) return `${field} must be a number`;
  if (n < min || n > max) return `${field} must be between ${min} and ${max}`;
  return null;
};

export const oneOf = (options) => (v, field) =>
  options.includes(v) ? null : `${field} must be one of: ${options.join(', ')}`;

export const isoDate = ({ notFuture = false } = {}) => (v, field) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) {
    return `${field} must be a date in YYYY-MM-DD format`;
  }
  if (notFuture && v > new Date().toISOString().slice(0, 10)) return `${field} cannot be in the future`;
  return null;
};

export const listOf = (check) => (v, field) => {
  if (!Array.isArray(v)) return `${field} must be an array`;
  for (const item of v) {
    const msg = check(item, `${field} item`);
    if (msg) return msg;
  }
  return null;
};

// ---- converting the cleaned value -------------------------------------------

function normalise(value, checks) {
  if (typeof value === 'string') return value.trim();
  return value;
}

/**
 * partial = true for PATCH: only fields that were sent are validated.
 * Unknown fields are reported as errors (so typos like "semster" are caught).
 */
export function validate(schema, body, { partial = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw ApiError.badRequest('Request body must be a JSON object');
  }

  const errors = {};
  const data = {};

  for (const key of Object.keys(body)) {
    if (!(key in schema)) errors[key] = `${key} is not an allowed field`;
  }

  for (const [field, checks] of Object.entries(schema)) {
    const value = body[field];
    const isRequired = checks.some((c) => c.required);

    if (isBlank(value)) {
      if (isRequired && !partial) errors[field] = `${field} is required`;
      continue;
    }
    for (const check of checks) {
      if (typeof check !== 'function') continue;
      const message = check(value, field);
      if (message) {
        errors[field] = message;
        break;
      }
    }
    if (!errors[field]) data[field] = normalise(value, checks);
  }

  if (partial && Object.keys(data).length === 0 && Object.keys(errors).length === 0) {
    throw ApiError.badRequest('Send at least one field to update');
  }
  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Some fields are invalid', errors);
  }
  return data;
}

export function parseId(raw, label = 'id') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw ApiError.badRequest(`${label} must be a positive integer`);
  return id;
}
