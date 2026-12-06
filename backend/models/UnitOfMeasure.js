const mongoose = require('mongoose');

const unitSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  decimalPlaces: { type: Number, default: 0, min: 0, max: 6 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('UnitOfMeasure', unitSchema);
