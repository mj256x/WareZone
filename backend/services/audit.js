const AuditLog = require('../models/AuditLog');

/** Append-only audit trail. Never lets a logging failure break the business operation. */
async function audit(req, action, entityType, entityId, details = {}) {
  try {
    await AuditLog.create({
      action, entityType, entityId: entityId ? String(entityId) : null, details,
      userName: req.user?.fullName ?? null, userEmail: req.user?.email ?? null,
      ipAddress: req.ip ?? null,
    });
  } catch (error) {
    console.error('audit failed', error.message);
  }
}
module.exports = { audit };
