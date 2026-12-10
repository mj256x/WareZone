const mongoose = require('mongoose');
const StockBalance = require('../models/StockBalance');
const StockMovement = require('../models/StockMovement');
const Product = require('../models/Product');
const { ok, asyncHandler, invalid, paging, pageMeta, searchRegex, dateRange, iso, num, checkPrecision } = require('../utils/http');
const { PRODUCT_TYPES } = require('../utils/productMapper');
const inv = require('../services/inventory');
const { nextNumber } = require('../services/numbers');
const { audit } = require('../services/audit');

const REASONS = ['OPENING_BALANCE', 'CYCLE_COUNT', 'DAMAGE', 'LOSS', 'FOUND', 'OTHER'];
const col = (m) => m.collection.name;

// GET /inventory/balances
exports.balances = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, {
    sku: 'p.sku', productName: 'p.name', warehouseCode: 'w.code', onHand: 'onHand', reserved: 'reserved', available: 'available', updatedAt: 'updatedAt', minStock: 'p.minStock',
  }, { sortBy: 'sku', sortOrder: 'asc', pageSize: 25 });
  const match = {};
  if (req.query.warehouseId && mongoose.isValidObjectId(req.query.warehouseId)) match.warehouse = inv.oidOf(req.query.warehouseId);
  if (PRODUCT_TYPES.includes(req.query.productType)) match['p.productType'] = req.query.productType;
  const rx = searchRegex(req.query.search);
  if (rx) match.$or = [{ 'p.sku': rx }, { 'p.name': rx }];
  if (req.query.lowStockOnly === 'true') match.isLowStock = true;

  const [result] = await StockBalance.aggregate([
    { $lookup: { from: col(Product), localField: 'product', foreignField: '_id', as: 'p' } }, { $unwind: '$p' },
    { $lookup: { from: 'unitofmeasures', localField: 'p.uom', foreignField: '_id', as: 'u' } }, { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
    { $lookup: { from: 'warehouses', localField: 'warehouse', foreignField: '_id', as: 'w' } }, { $unwind: '$w' },
    { $addFields: { available: { $subtract: ['$onHand', '$reserved'] } } },
    { $addFields: { isLowStock: { $and: [{ $gt: [{ $ifNull: ['$p.minStock', 0] }, 0] }, { $lt: ['$available', { $ifNull: ['$p.minStock', 0] }] }] } } },
    { $match: match },
    { $sort: sort },
    { $facet: { items: [{ $skip: skip }, { $limit: pageSize }], total: [{ $count: 'n' }] } },
  ]);
  const items = result.items.map((b) => ({
    id: String(b._id), productId: String(b.p._id), sku: b.p.sku, productName: b.p.name,
    productType: PRODUCT_TYPES.includes(b.p.productType) ? b.p.productType : 'RAW_MATERIAL', uomCode: b.u?.code ?? '-',
    warehouseId: String(b.w._id), warehouseCode: b.w.code, warehouseName: b.w.name,
    onHand: b.onHand, reserved: b.reserved, available: b.available, minStock: num(b.p.minStock), isLowStock: b.isLowStock, updatedAt: iso(b.updatedAt),
  }));
  return ok(res, items, { meta: pageMeta(page, pageSize, result.total[0]?.n ?? 0) });
});

// GET /inventory/movements
exports.movements = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { movementNumber: 'movementNumber', createdAt: 'createdAt', quantity: 'quantity' }, { sortBy: 'movementNumber', sortOrder: 'desc', pageSize: 25 });
  const filter = {};
  if (mongoose.isValidObjectId(req.query.productId)) filter.product = req.query.productId;
  if (mongoose.isValidObjectId(req.query.warehouseId)) filter.warehouse = req.query.warehouseId;
  if (req.query.movementType) filter.movementType = req.query.movementType;
  const range = dateRange(req.query.dateFrom, req.query.dateTo);
  if (range) filter.createdAt = range;
  const [rows, total] = await Promise.all([
    StockMovement.find(filter).sort(sort).skip(skip).limit(pageSize)
      .populate({ path: 'product', select: 'sku name uom', populate: { path: 'uom', select: 'code' } }).populate('warehouse', 'code').lean(),
    StockMovement.countDocuments(filter),
  ]);
  return ok(res, rows.map((m) => ({
    id: String(m._id), movementNumber: m.movementNumber, productId: String(m.product?._id), sku: m.product?.sku ?? '-', productName: m.product?.name ?? '-',
    uomCode: m.product?.uom?.code ?? '-', warehouseId: String(m.warehouse?._id), warehouseCode: m.warehouse?.code ?? '-',
    movementType: m.movementType, quantity: m.quantity, balanceAfter: m.balanceAfter, unitCost: m.unitCost ?? null,
    referenceType: m.referenceType, referenceId: m.referenceId, referenceNumber: m.referenceNumber ?? null, notes: m.notes ?? null,
    createdByName: m.createdByName, createdAt: iso(m.createdAt),
  })), { meta: pageMeta(page, pageSize, total) });
});

/** Products that are below their minimum (shared by the low-stock page). */
exports.lowStockRows = async ({ warehouseId, productType } = {}) => {
  const filter = { isActive: { $ne: false }, minStock: { $gt: 0 } };
  if (PRODUCT_TYPES.includes(productType)) filter.productType = productType;
  const products = await Product.find(filter).populate('uom', 'code').lean();
  const stocks = await inv.stockMap(products.map((p) => p._id), mongoose.isValidObjectId(warehouseId) ? warehouseId : undefined);
  return products
    .map((p) => { const s = inv.stockOf(stocks, p._id); return { p, s }; })
    .filter(({ p, s }) => s.available < p.minStock)
    .map(({ p, s }) => ({
      productId: String(p._id), sku: p.sku, productName: p.name, productType: PRODUCT_TYPES.includes(p.productType) ? p.productType : 'RAW_MATERIAL',
      uomCode: p.uom?.code ?? '-', minStock: p.minStock, onHand: s.onHand, reserved: s.reserved, available: s.available, shortage: p.minStock - s.available,
    }))
    .sort((a, b) => b.shortage - a.shortage);
};

// GET /inventory/low-stock
exports.lowStock = asyncHandler(async (req, res) => ok(res, await exports.lowStockRows(req.query)));

// POST /inventory/adjustments   lines: [{ productId, quantity }]  (positive = in, negative = out)
exports.createAdjustment = asyncHandler(async (req, res) => {
  const { warehouseId, reasonCode, notes, lines } = req.body ?? {};
  const errors = [];
  if (!REASONS.includes(reasonCode)) errors.push({ field: 'reasonCode', message: 'Choose a valid reason' });
  if (!Array.isArray(lines) || lines.length === 0) errors.push({ field: 'lines', message: 'Add at least one line' });
  if (errors.length) throw invalid(errors);

  const warehouse = await inv.resolveWarehouse(warehouseId);
  const seen = new Set();
  const prepared = [];
  for (const [i, line] of lines.entries()) {
    const f = `lines.${i}`;
    if (!mongoose.isValidObjectId(line?.productId)) throw invalid([{ field: `${f}.productId`, message: 'Choose a product' }]);
    if (typeof line.quantity !== 'number' || !Number.isFinite(line.quantity) || line.quantity === 0) throw invalid([{ field: `${f}.quantity`, message: 'Quantity must be a non-zero number' }]);
    if (seen.has(line.productId)) throw invalid([{ field: `${f}.productId`, message: 'Each product can appear only once' }]);
    seen.add(line.productId);
    const product = await Product.findById(line.productId).populate('uom').lean();
    if (!product) throw invalid([{ field: `${f}.productId`, message: 'Product does not exist' }]);
    if (product.isActive === false) throw invalid([{ field: `${f}.productId`, message: 'Product is inactive' }]);
    checkPrecision(Math.abs(line.quantity), product.uom?.decimalPlaces ?? 0, `${f}.quantity`);
    prepared.push({ product, quantity: line.quantity });
  }

  const adjustmentNumber = await nextNumber('adjustment', 'ADJ');
  const applied = [];
  const results = [];
  try {
    for (const { product, quantity } of prepared) {
      const { movement, balance } = await inv.postMovement({
        product: product._id, warehouse: warehouse._id, type: quantity > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT', quantity,
        unitCost: product.standardCost ?? null, refType: 'ADJUSTMENT', refId: adjustmentNumber, refNumber: adjustmentNumber,
        notes: `${reasonCode}${notes ? `: ${notes}` : ''}`, user: req.user,
      });
      applied.push({ product: product._id, quantity });
      results.push({ id: String(movement._id), productId: String(product._id), quantity, balanceAfter: balance.onHand });
    }
  } catch (error) {
    // All-or-nothing: undo the lines that were already posted (MongoDB standalone has no transactions).
    for (const a of applied.reverse()) await StockBalance.updateOne({ product: a.product, warehouse: warehouse._id }, { $inc: { onHand: -a.quantity } });
    if (applied.length) await StockMovement.deleteMany({ referenceId: adjustmentNumber });
    throw error;
  }
  await audit(req, 'INVENTORY.ADJUSTMENT', 'STOCK_ADJUSTMENT', adjustmentNumber, { reasonCode, warehouse: warehouse.code, lines: prepared.length });
  return res.status(201).json({ success: true, message: 'Stock adjusted', data: { id: adjustmentNumber, adjustmentNumber, movements: results } });
});
