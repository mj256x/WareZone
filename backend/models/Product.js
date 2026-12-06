const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  sku: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: null },
  productType: { type: String, enum: ['RAW_MATERIAL', 'FINISHED_GOOD'], default: 'RAW_MATERIAL' },
  uom: { type: mongoose.Schema.Types.ObjectId, ref: 'UnitOfMeasure' },
  minStock: { type: Number, default: 0, min: 0 },
  standardCost: { type: Number, default: null, min: 0 },
  isActive: { type: Boolean, default: true },
  // Stock is kept on the product until warehouses/movements are implemented.
  onHand: { type: Number, default: 0 },
  reserved: { type: Number, default: 0 },
  // Legacy fields from the first version (migrated at startup, see utils/bootstrap.js).
  category: { type: String },
  price: { type: Number },
  stockQuantity: { type: Number },
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
