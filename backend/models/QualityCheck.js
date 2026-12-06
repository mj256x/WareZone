const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('QualityCheck', new Schema({
  checkNumber: { type: String, required: true, unique: true },
  productionOrder: { type: Schema.Types.ObjectId, ref: 'ProductionOrder', required: true, index: true },
  inspectedQuantity: { type: Number, required: true },
  acceptedQuantity: { type: Number, required: true },
  rejectedQuantity: { type: Number, required: true },
  result: { type: String, enum: ['PASS', 'PARTIAL_PASS', 'FAIL', 'REWORK', 'SCRAP'], required: true },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING', index: true },
  defectNotes: { type: String, default: null },
  notes: { type: String, default: null },
  inspectedByName: { type: String, default: 'System' },
  inspectedAt: { type: Date, default: Date.now },
  decidedByName: { type: String, default: null },
  decidedAt: { type: Date, default: null },
  decisionNotes: { type: String, default: null },
  inventoryPostedAt: { type: Date, default: null },
  stockMovement: { type: Schema.Types.ObjectId, ref: 'StockMovement', default: null },
}, { timestamps: true }));
