const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  action: { type: String, required: true, index: true },
  entityType: { type: String, required: true, index: true },
  entityId: { type: String, default: null },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  userName: { type: String, default: null },
  userEmail: { type: String, default: null },
  ipAddress: { type: String, default: null },
}, { timestamps: { createdAt: true, updatedAt: false } });
module.exports = mongoose.model('AuditLog', schema);
