const mongoose = require('mongoose');
const { Schema } = mongoose;
// Append-only ledger: rows are only ever inserted.
const schema = new Schema({
  movementNumber: { type: Number, required: true, unique: true },
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
  movementType: { type: String, required: true, enum: ['PURCHASE_RECEIPT', 'PRODUCTION_ISSUE', 'PRODUCTION_RECEIPT', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT'] },
  quantity: { type: Number, required: true }, // signed
  balanceAfter: { type: Number, required: true },
  unitCost: { type: Number, default: null },
  referenceType: { type: String, required: true },
  referenceId: { type: String, required: true },
  referenceNumber: { type: String, default: null },
  notes: { type: String, default: null },
  createdByName: { type: String, default: 'System' },
}, { timestamps: { createdAt: true, updatedAt: false } });
module.exports = mongoose.model('StockMovement', schema);
