const mongoose = require('mongoose');

// Single document holding company-wide settings.
const settingsSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  companyName: { type: String, default: 'WareZone ERP' },
  currencyCode: { type: String, default: 'EGP' },
  timezone: { type: String, default: 'Africa/Cairo' },
}, { timestamps: true });

module.exports = mongoose.model('Settings', settingsSchema);
