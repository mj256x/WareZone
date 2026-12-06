const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  orderNumber: { type: String, required: true, unique: true },
  status: { type: String, enum: ['DRAFT', 'PLANNED', 'RELEASED', 'IN_PROGRESS', 'PENDING_QC', 'COMPLETED', 'CANCELLED'], default: 'DRAFT', index: true },
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  bom: { type: Schema.Types.ObjectId, ref: 'Bom', required: true },
  bomVersion: { type: Number, required: true },
  warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
  quantityOrdered: { type: Number, required: true },
  quantityCompleted: { type: Number, default: 0 },
  quantityAccepted: { type: Number, default: 0 },
  quantityRejected: { type: Number, default: 0 },
  quantityScrapped: { type: Number, default: 0 },
  plannedStartDate: { type: Date, default: null },
  plannedEndDate: { type: Date, default: null },
  actualStartAt: { type: Date, default: null },
  releasedAt: { type: Date, default: null },
  productionFinishedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  cancelReason: { type: String, default: null },
  notes: { type: String, default: null },
  // BOM snapshot taken at creation (later BOM changes never affect the order)
  materials: [{
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantityPerUnit: Number,
    wastePercent: Number,
    requiredQuantity: Number,
    issuedQuantity: { type: Number, default: 0 },
    reservedQuantity: { type: Number, default: 0 }, // total reserved at release
    reservationOpen: { type: Number, default: 0 },  // reserved and not yet issued
    reservationStatus: { type: String, enum: ['ACTIVE', 'FULFILLED', 'RELEASED', null], default: null },
  }],
  createdByName: { type: String, default: 'System' },
}, { timestamps: true });
module.exports = mongoose.model('ProductionOrder', schema);
