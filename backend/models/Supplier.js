const mongoose = require('mongoose');
module.exports = mongoose.model('Supplier', new mongoose.Schema({
  code: { type: String, required: true, unique: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  contactName: { type: String, default: null },
  email: { type: String, default: null },
  phone: { type: String, default: null },
  address: { type: String, default: null },
  taxNumber: { type: String, default: null },
  paymentTerms: { type: String, default: null },
  notes: { type: String, default: null },
  isActive: { type: Boolean, default: true },
}, { timestamps: true }));
