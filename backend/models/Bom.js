const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  version: { type: Number, required: true },
  name: { type: String, required: true },
  notes: { type: String, default: null },
  status: { type: String, enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'], default: 'DRAFT', index: true },
  items: [{
    componentProduct: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantityPerUnit: { type: Number, required: true },
    wastePercent: { type: Number, default: 0 },
    notes: { type: String, default: null },
  }],
  activatedAt: { type: Date, default: null },
  archivedAt: { type: Date, default: null },
  createdByName: { type: String, default: 'System' },
}, { timestamps: true });
schema.index({ product: 1, version: 1 }, { unique: true });
module.exports = mongoose.model('Bom', schema);
