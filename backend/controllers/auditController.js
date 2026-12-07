const AuditLog = require('../models/AuditLog');
const { ok, asyncHandler, paging, pageMeta, dateRange, iso, escapeRegex } = require('../utils/http');

// GET /audit-logs (newest first)
exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip } = paging(req.query, {}, { sortBy: 'createdAt', sortOrder: 'desc', pageSize: 50 });
  const filter = {};
  if (req.query.action) filter.action = new RegExp(escapeRegex(req.query.action), 'i');
  if (req.query.entityType) filter.entityType = new RegExp(escapeRegex(req.query.entityType), 'i');
  if (req.query.entityId) filter.entityId = String(req.query.entityId);
  if (req.query.userId) filter.userEmail = String(req.query.userId);
  const range = dateRange(req.query.dateFrom, req.query.dateTo);
  if (range) filter.createdAt = range;
  const [rows, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(pageSize).lean(), AuditLog.countDocuments(filter)]);
  return ok(res, rows.map((l) => ({ id: String(l._id), action: l.action, entityType: l.entityType, entityId: l.entityId, details: l.details ?? {}, userName: l.userName, userEmail: l.userEmail, ipAddress: l.ipAddress, createdAt: iso(l.createdAt) })), { meta: pageMeta(page, pageSize, total) });
});
