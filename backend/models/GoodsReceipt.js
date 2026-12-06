const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('GoodsReceipt', new Schema({
  receiptNumber: { type: String, required: true, unique: true },
  purchaseOrder: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true, index: true },
  warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true },
  deliveryNoteRef: { type: String, default: null },
  receivedAt: { type: Date, default: Date.now },
  receivedByName: { type: String, default: 'System' },
  notes: { type: String, default: null },
  items: [{
    purchaseOrderItemId: { type: Schema.Types.ObjectId, required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantityReceived: { type: Number, required: true },
    unitPrice: { type: Number, default: 0 },
  }],
}, { timestamps: true }));
