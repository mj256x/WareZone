const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
  onHand: { type: Number, default: 0, min: 0 },
  reserved: { type: Number, default: 0, min: 0 },
}, { timestamps: true });
schema.index({ product: 1, warehouse: 1 }, { unique: true });
module.exports = mongoose.model('StockBalance', schema);
