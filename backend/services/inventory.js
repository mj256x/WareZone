const mongoose = require('mongoose');
const Warehouse = require('../models/Warehouse');
const StockBalance = require('../models/StockBalance');
const StockMovement = require('../models/StockMovement');
const { nextSeq } = require('./numbers');
const { HttpError, conflict, invalid } = require('../utils/http');

const oidOf = (v) => new mongoose.Types.ObjectId(String(v));

async function defaultWarehouse() {
  const w = (await Warehouse.findOne({ isDefault: true, isActive: true })) ?? (await Warehouse.findOne({ isActive: true }).sort({ createdAt: 1 }));
  if (!w) throw invalid([{ field: 'warehouseId', message: 'No active warehouse exists' }]);
  return w;
}

async function resolveWarehouse(warehouseId) {
  if (!warehouseId) return defaultWarehouse();
  if (!mongoose.isValidObjectId(warehouseId)) throw invalid([{ field: 'warehouseId', message: 'Warehouse does not exist' }]);
  const w = await Warehouse.findById(warehouseId);
  if (!w) throw invalid([{ field: 'warehouseId', message: 'Warehouse does not exist' }]);
  if (!w.isActive) throw conflict('WAREHOUSE_INACTIVE', 'Warehouse is inactive');
  return w;
}

/** Map productId -> { onHand, reserved, available } summed over warehouses (or one warehouse). */
async function stockMap(productIds, warehouseId) {
  const match = { product: { $in: productIds.map(oidOf) } };
  if (warehouseId) match.warehouse = oidOf(warehouseId);
  const rows = await StockBalance.aggregate([
    { $match: match },
    { $group: { _id: '$product', onHand: { $sum: '$onHand' }, reserved: { $sum: '$reserved' } } },
  ]);
  const map = new Map();
  for (const r of rows) map.set(String(r._id), { onHand: r.onHand, reserved: r.reserved, available: r.onHand - r.reserved });
  return map;
}
const stockOf = (map, productId) => map.get(String(productId)) ?? { onHand: 0, reserved: 0, available: 0 };

async function writeMovement({ product, warehouse, type, quantity, balanceAfter, unitCost = null, refType, refId, refNumber = null, notes = null, user }) {
  return StockMovement.create({
    movementNumber: await nextSeq('movement'),
    product, warehouse, movementType: type, quantity, balanceAfter, unitCost,
    referenceType: refType, referenceId: String(refId), referenceNumber: refNumber, notes,
    createdByName: user?.fullName ?? 'System',
  });
}

/**
 * Posts a signed stock change. Decreases only succeed against UNRESERVED stock
 * (the filter + $inc is one atomic Mongo operation, so stock can never go negative).
 */
async function postMovement({ product, warehouse, type, quantity, unitCost, refType, refId, refNumber, notes, user }) {
  let balance;
  if (quantity >= 0) {
    balance = await StockBalance.findOneAndUpdate(
      { product, warehouse },
      { $inc: { onHand: quantity }, $setOnInsert: { reserved: 0 } },
      { upsert: true, new: true },
    );
  } else {
    balance = await StockBalance.findOneAndUpdate(
      { product, warehouse, $expr: { $gte: [{ $subtract: ['$onHand', '$reserved'] }, -quantity] } },
      { $inc: { onHand: quantity } },
      { new: true },
    );
    if (!balance) throw conflict('INSUFFICIENT_STOCK', 'Not enough unreserved stock for this operation', [{ productId: String(product), requested: -quantity }]);
  }
  const movement = await writeMovement({ product, warehouse, type, quantity, balanceAfter: balance.onHand, unitCost, refType, refId, refNumber, notes, user });
  return { movement, balance };
}

/** Reserve `quantity` of available stock. Returns false when there is not enough. */
async function reserve(product, warehouse, quantity) {
  if (quantity <= 0) return true;
  const b = await StockBalance.findOneAndUpdate(
    { product, warehouse, $expr: { $gte: [{ $subtract: ['$onHand', '$reserved'] }, quantity] } },
    { $inc: { reserved: quantity } },
    { new: true },
  );
  return Boolean(b);
}

async function unreserve(product, warehouse, quantity) {
  if (quantity <= 0) return;
  await StockBalance.updateOne({ product, warehouse }, { $inc: { reserved: -quantity } });
}

/** Consume stock that was reserved for a production order (reserved and onHand both go down). */
async function issueReserved({ product, warehouse, quantity, refType, refId, refNumber, notes, user }) {
  const balance = await StockBalance.findOneAndUpdate(
    { product, warehouse, reserved: { $gte: quantity }, onHand: { $gte: quantity } },
    { $inc: { onHand: -quantity, reserved: -quantity } },
    { new: true },
  );
  if (!balance) throw conflict('ISSUE_EXCEEDS_RESERVATION', 'Issued quantity exceeds the reserved stock', [{ productId: String(product) }]);
  const movement = await writeMovement({ product, warehouse, type: 'PRODUCTION_ISSUE', quantity: -quantity, balanceAfter: balance.onHand, refType, refId, refNumber, notes, user });
  return { movement, balance };
}

module.exports = { defaultWarehouse, resolveWarehouse, stockMap, stockOf, postMovement, reserve, unreserve, issueReserved, oidOf, HttpError };
