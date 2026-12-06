const mongoose = require('mongoose');
const { Schema } = mongoose;
const itemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  quantityOrdered: { type: Number, required: true, min: 0 },
  quantityReceived: { type: Number, default: 0, min: 0 },
  unitPrice: { type: Number, default: 0, min: 0 },
  notes: { type: String, default: null },
});
const schema = new Schema({
  poNumber: { type: String, required: true, unique: true },
  status: { type: String, enum: ['DRAFT', 'SUBMITTED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'], default: 'DRAFT', index: true },
  supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
  warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
  productionOrder: { type: Schema.Types.ObjectId, ref: 'ProductionOrder', default: null },
  orderDate: { type: Date, default: Date.now },
  expectedDate: { type: Date, default: null },
  currencyCode: { type: String, default: 'EGP' },
  notes: { type: String, default: null },
  items: [itemSchema],
  createdByName: { type: String, default: 'System' },
  submittedByName: { type: String, default: null },
  submittedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  cancelReason: { type: String, default: null },
}, { timestamps: true });
module.exports = mongoose.model('PurchaseOrder', schema);
