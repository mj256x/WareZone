const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  workOrderNumber: { type: String, required: true, unique: true },
  productionOrder: { type: Schema.Types.ObjectId, ref: 'ProductionOrder', required: true, index: true },
  sequence: { type: Number, required: true },
  operationName: { type: String, required: true },
  workCenter: { type: String, default: null },
  status: { type: String, enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'], default: 'PENDING', index: true },
  plannedQuantity: { type: Number, required: true },
  completedQuantity: { type: Number, default: 0 },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  startedByName: { type: String, default: null },
  completedByName: { type: String, default: null },
}, { timestamps: true });
schema.index({ productionOrder: 1, sequence: 1 }, { unique: true });
module.exports = mongoose.model('WorkOrder', schema);
