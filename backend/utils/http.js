// Response helpers: every endpoint returns the envelope the frontend expects
// (see frontend/src/types/api.ts and docs/api-routes.md).
const mongoose = require('mongoose');

class HttpError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function ok(res, data, { status = 200, meta, message = 'OK' } = {}) {
  const body = { success: true, data, message };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

function fail(res, status, code, message, details = []) {
  return res.status(status).json({ success: false, message, code, details });
}

// Express 4 does not catch rejected promises, so wrap every async handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const notFound = (what) => new HttpError(404, 'NOT_FOUND', `${what} does not exist`);
const invalid = (details, message = 'Request body, query or path parameters are invalid') => new HttpError(400, 'VALIDATION_ERROR', message, details);
const conflict = (code, message, details = []) => new HttpError(409, code, message, details);

/** Throws 404 for a malformed id so handlers can simply `await Model.findById(oid(req.params.id, 'Product'))`. */
function oid(id, what = 'Record') {
  if (!mongoose.isValidObjectId(id)) throw notFound(what);
  return id;
}

/** Reads page/pageSize/sort from a query string. `sortable` maps allowed sortBy keys to real field paths. */
function paging(query = {}, sortable = {}, defaults = { sortBy: 'createdAt', sortOrder: 'desc', pageSize: 20 }) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize, 10) || defaults.pageSize || 20));
  const key = Object.prototype.hasOwnProperty.call(sortable, query.sortBy) ? query.sortBy : defaults.sortBy;
  const order = (query.sortOrder === 'asc' || query.sortOrder === 'desc' ? query.sortOrder : defaults.sortOrder) === 'asc' ? 1 : -1;
  const field = sortable[key] ?? key;
  return { page, pageSize, skip: (page - 1) * pageSize, sort: { [field]: order, _id: order } };
}

const pageMeta = (page, pageSize, total, extra = {}) => ({ page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), ...extra });

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const searchRegex = (s) => (typeof s === 'string' && s.trim() ? new RegExp(escapeRegex(s.trim()), 'i') : null);

/** Accepts "2026-11-12" or ISO strings; dateTo is inclusive (end of day). */
function dateRange(from, to) {
  const range = {};
  if (from) { const d = new Date(from); if (!Number.isNaN(d.getTime())) range.$gte = d; }
  if (to) { const d = new Date(to); if (!Number.isNaN(d.getTime())) { if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) d.setUTCHours(23, 59, 59, 999); range.$lte = d; } }
  return Object.keys(range).length ? range : null;
}

const iso = (d) => (d ? new Date(d).toISOString() : null);
const num = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Quantities must respect the unit's decimal places (no 1.5 PCS). */
function checkPrecision(value, decimalPlaces, field) {
  const factor = 10 ** decimalPlaces;
  if (Math.abs(value * factor - Math.round(value * factor)) > 1e-6) {
    throw invalid([{ field, message: decimalPlaces === 0 ? 'Quantity must be a whole number for this unit' : `At most ${decimalPlaces} decimal places for this unit` }]);
  }
}

/** Round UP to the unit precision (required material quantities). */
function ceilTo(value, decimalPlaces) {
  const factor = 10 ** decimalPlaces;
  return Math.ceil(Math.round(value * factor * 1e6) / 1e6) / factor;
}

module.exports = { HttpError, ok, fail, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, escapeRegex, searchRegex, dateRange, iso, num, checkPrecision, ceilTo };
