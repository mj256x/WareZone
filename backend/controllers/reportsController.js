const mongoose = require('mongoose');
const StockBalance = require('../models/StockBalance');
const StockMovement = require('../models/StockMovement');
const Product = require('../models/Product');
const ProductionOrder = require('../models/ProductionOrder');
const PurchaseOrder = require('../models/PurchaseOrder');
const QualityCheck = require('../models/QualityCheck');
const WorkOrder = require('../models/WorkOrder');
const { ok, asyncHandler, dateRange, iso, num } = require('../utils/http');
const { PRODUCT_TYPES } = require('../utils/productMapper');
const { loadSettings } = require('./masterDataController');
const inventory = require('./inventoryController');

const OPEN_PO = ['SUBMITTED', 'PARTIALLY_RECEIVED'];
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

// GET /dashboard/summary
exports.dashboard = asyncHandler(async (req, res) => {
  const [settings, products, low, pos, orders, pendingChecks, movements] = await Promise.all([
    loadSettings(),
    Product.find({ isActive: { $ne: false } }, 'productType').lean(),
    inventory.lowStockRows(),
    PurchaseOrder.find({ status: { $in: ['DRAFT', ...OPEN_PO] } }).lean(),
    ProductionOrder.find({ status: { $in: ['PLANNED', 'RELEASED', 'IN_PROGRESS', 'PENDING_QC'] } }).sort({ createdAt: -1 }).populate('product', 'name').lean(),
    QualityCheck.find({ status: 'PENDING' }).sort({ createdAt: -1 }).populate({ path: 'productionOrder', select: 'orderNumber product', populate: { path: 'product', select: 'name' } }).lean(),
    StockMovement.find().sort({ movementNumber: -1 }).limit(10).populate({ path: 'product', select: 'sku name uom', populate: { path: 'uom', select: 'code' } }).populate('warehouse', 'code').lean(),
  ]);
  const active = orders.filter((o) => ['RELEASED', 'IN_PROGRESS'].includes(o.status));
  const wo = await WorkOrder.aggregate([
    { $match: { productionOrder: { $in: orders.map((o) => o._id) }, status: { $ne: 'CANCELLED' } } },
    { $group: { _id: '$productionOrder', total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } } } },
  ]);
  const woMap = new Map(wo.map((r) => [String(r._id), r]));
  const open = pos.filter((p) => OPEN_PO.includes(p.status));
  const statusCounts = {};
  pos.forEach((p) => { statusCounts[p.status] = (statusCounts[p.status] ?? 0) + 1; });
  const openValue = open.reduce((s, p) => s + p.items.reduce((a, i) => a + (i.quantityOrdered - i.quantityReceived) * i.unitPrice, 0), 0);

  return ok(res, {
    companyName: settings.companyName, currencyCode: settings.currencyCode,
    counts: {
      products: products.length, rawMaterials: products.filter((p) => p.productType !== 'FINISHED_GOOD').length, finishedGoods: products.filter((p) => p.productType === 'FINISHED_GOOD').length,
      openPurchaseOrders: open.length, activeProductionOrders: active.length, ordersAwaitingQc: orders.filter((o) => o.status === 'PENDING_QC').length,
      pendingQualityChecks: pendingChecks.length, lowStock: low.length,
    },
    lowStock: low.slice(0, 10).map(({ productId, sku, productName, uomCode, minStock, available, shortage, productType }) => ({ productId, sku, productName, uomCode, minStock, available, shortage, productType })),
    recentMovements: movements.map((m) => ({ id: String(m._id), movementNumber: m.movementNumber, movementType: m.movementType, sku: m.product?.sku ?? '-', productName: m.product?.name ?? '-', uomCode: m.product?.uom?.code ?? '-', quantity: m.quantity, warehouseCode: m.warehouse?.code ?? '-', createdAt: iso(m.createdAt) })),
    activeProductionOrders: active.slice(0, 10).map((o) => ({ id: String(o._id), orderNumber: o.orderNumber, status: o.status, productName: o.product?.name ?? '-', quantityOrdered: o.quantityOrdered, plannedEndDate: iso(o.plannedEndDate), workOrdersTotal: woMap.get(String(o._id))?.total ?? 0, workOrdersCompleted: woMap.get(String(o._id))?.done ?? 0 })),
    pendingQualityChecks: pendingChecks.slice(0, 10).map((c) => ({ id: String(c._id), checkNumber: c.checkNumber, orderNumber: c.productionOrder?.orderNumber ?? '-', productName: c.productionOrder?.product?.name ?? '-', inspectedQuantity: c.inspectedQuantity, result: c.result, inspectedAt: iso(c.inspectedAt) })),
    procurement: { statusCounts, openValue },
  });
});

// GET /reports/inventory
exports.inventory = asyncHandler(async (req, res) => {
  const settings = await loadSettings();
  const match = {};
  if (mongoose.isValidObjectId(req.query.warehouseId)) match.warehouse = new mongoose.Types.ObjectId(req.query.warehouseId);
  const rows = await StockBalance.find(match).populate({ path: 'product', populate: { path: 'uom', select: 'code' } }).populate('warehouse', 'code').lean();
  const lines = rows
    .filter((r) => r.product && (!PRODUCT_TYPES.includes(req.query.productType) || r.product.productType === req.query.productType))
    .map((r) => {
      const p = r.product;
      const available = r.onHand - r.reserved;
      const cost = typeof p.standardCost === 'number' ? p.standardCost : null;
      return { productId: String(p._id), sku: p.sku, name: p.name, productType: PRODUCT_TYPES.includes(p.productType) ? p.productType : 'RAW_MATERIAL', uomCode: p.uom?.code ?? '-', warehouseCode: r.warehouse?.code ?? '-', onHand: r.onHand, reserved: r.reserved, available, minStock: num(p.minStock), standardCost: cost, stockValue: cost == null ? null : round(r.onHand * cost), isLowStock: num(p.minStock) > 0 && available < p.minStock };
    })
    .sort((a, b) => a.sku.localeCompare(b.sku));
  const byType = {};
  lines.forEach((l) => { const t = (byType[l.productType] ??= { productType: l.productType, lines: 0, stockValue: 0 }); t.lines += 1; t.stockValue += l.stockValue ?? 0; });
  return ok(res, {
    currencyCode: settings.currencyCode, generatedAt: new Date().toISOString(),
    totals: { lines: lines.length, stockValue: round(lines.reduce((s, l) => s + (l.stockValue ?? 0), 0)), lowStockLines: lines.filter((l) => l.isLowStock).length, linesWithoutCost: lines.filter((l) => l.standardCost == null).length },
    byType: Object.values(byType).map((t) => ({ ...t, stockValue: round(t.stockValue) })), rows: lines,
  });
});

// GET /reports/production
exports.production = asyncHandler(async (req, res) => {
  const filter = {};
  const range = dateRange(req.query.dateFrom, req.query.dateTo);
  if (range) filter.createdAt = range;
  const orders = await ProductionOrder.find(filter).sort({ createdAt: -1 }).populate({ path: 'product', select: 'sku name' }).populate({ path: 'materials.product', select: 'sku name uom', populate: { path: 'uom', select: 'code' } }).lean();
  const statusCounts = {};
  orders.forEach((o) => { statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1; });
  const live = orders.filter((o) => o.status !== 'CANCELLED');
  const sum = (k) => live.reduce((s, o) => s + o[k], 0);
  const judged = sum('quantityAccepted') + sum('quantityRejected') + sum('quantityScrapped');
  const consumption = new Map();
  live.forEach((o) => o.materials.forEach((m) => {
    if (!m.product) return;
    const c = consumption.get(String(m.product._id)) ?? { productId: String(m.product._id), sku: m.product.sku, name: m.product.name, uomCode: m.product.uom?.code ?? '-', required: 0, issued: 0 };
    c.required += m.requiredQuantity; c.issued += m.issuedQuantity; consumption.set(c.productId, c);
  }));
  return ok(res, {
    statusCounts,
    totals: { ordered: sum('quantityOrdered'), completed: sum('quantityCompleted'), accepted: sum('quantityAccepted'), rejected: sum('quantityRejected'), scrapped: sum('quantityScrapped'), qualityYieldPercent: judged > 0 ? round((sum('quantityAccepted') / judged) * 100, 1) : null },
    orders: orders.map((o) => {
      const req_ = o.materials.reduce((s, m) => s + m.requiredQuantity, 0);
      const iss = o.materials.reduce((s, m) => s + m.issuedQuantity, 0);
      return { id: String(o._id), orderNumber: o.orderNumber, status: o.status, productSku: o.product?.sku ?? '-', productName: o.product?.name ?? '-', quantityOrdered: o.quantityOrdered, quantityCompleted: o.quantityCompleted, quantityAccepted: o.quantityAccepted, quantityRejected: o.quantityRejected, quantityScrapped: o.quantityScrapped, materialIssuedPercent: req_ > 0 ? round((iss / req_) * 100, 1) : null, createdAt: iso(o.createdAt) };
    }),
    materialConsumption: [...consumption.values()].sort((a, b) => a.sku.localeCompare(b.sku)),
  });
});

// GET /reports/procurement
exports.procurement = asyncHandler(async (req, res) => {
  const settings = await loadSettings();
  const filter = {};
  const range = dateRange(req.query.dateFrom, req.query.dateTo);
  if (range) filter.orderDate = range;
  if (mongoose.isValidObjectId(req.query.supplierId)) filter.supplier = req.query.supplierId;
  const pos = await PurchaseOrder.find(filter).populate('supplier', 'code name').populate({ path: 'items.product', select: 'sku name uom', populate: { path: 'uom', select: 'code' } }).lean();
  const statusCounts = {};
  pos.forEach((p) => { statusCounts[p.status] = (statusCounts[p.status] ?? 0) + 1; });
  const counted = pos.filter((p) => !['DRAFT', 'CANCELLED'].includes(p.status));
  const value = (p, f) => p.items.reduce((s, i) => s + f(i) * i.unitPrice, 0);
  const bySupplier = new Map();
  const openLines = [];
  counted.forEach((p) => {
    const key = String(p.supplier?._id);
    const s = bySupplier.get(key) ?? { supplierId: key, supplierCode: p.supplier?.code ?? '-', supplierName: p.supplier?.name ?? '-', purchaseOrders: 0, orderedValue: 0, receivedValue: 0, openValue: 0 };
    s.purchaseOrders += 1;
    s.orderedValue += value(p, (i) => i.quantityOrdered);
    s.receivedValue += value(p, (i) => i.quantityReceived);
    if (OPEN_PO.includes(p.status)) {
      s.openValue += value(p, (i) => i.quantityOrdered - i.quantityReceived);
      p.items.filter((i) => i.quantityOrdered > i.quantityReceived).forEach((i) => openLines.push({ purchaseOrderId: String(p._id), poNumber: p.poNumber, supplierName: p.supplier?.name ?? '-', sku: i.product?.sku ?? '-', productName: i.product?.name ?? '-', uomCode: i.product?.uom?.code ?? '-', quantityOrdered: i.quantityOrdered, quantityReceived: i.quantityReceived, quantityRemaining: i.quantityOrdered - i.quantityReceived, expectedDate: iso(p.expectedDate) }));
    }
    bySupplier.set(key, s);
  });
  const rows = [...bySupplier.values()].map((s) => ({ ...s, orderedValue: round(s.orderedValue), receivedValue: round(s.receivedValue), openValue: round(s.openValue) }));
  return ok(res, {
    currencyCode: settings.currencyCode, statusCounts,
    totals: { purchaseOrders: counted.length, orderedValue: round(rows.reduce((s, r) => s + r.orderedValue, 0)), receivedValue: round(rows.reduce((s, r) => s + r.receivedValue, 0)), openValue: round(rows.reduce((s, r) => s + r.openValue, 0)) },
    bySupplier: rows, openLines,
  });
});
