const mongoose = require('mongoose');
const ProductionOrder = require('../models/ProductionOrder');
const WorkOrder = require('../models/WorkOrder');
const Bom = require('../models/Bom');
const Product = require('../models/Product');
const PurchaseOrder = require('../models/PurchaseOrder');
const QualityCheck = require('../models/QualityCheck');
const { ok, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, searchRegex, iso, checkPrecision, ceilTo } = require('../utils/http');
const inv = require('../services/inventory');
const { nextNumber } = require('../services/numbers');
const { audit } = require('../services/audit');

const POPULATE = [
  { path: 'product', select: 'sku name uom', populate: { path: 'uom', select: 'code decimalPlaces' } },
  { path: 'warehouse', select: 'code' },
  { path: 'materials.product', select: 'sku name uom', populate: { path: 'uom', select: 'code decimalPlaces' } },
];
const load = (id) => ProductionOrder.findById(oid(id, 'Production order')).populate(POPULATE);
const DEFAULT_OPERATIONS = [
  { operationName: 'Cutting', workCenter: 'Cutting shop' }, { operationName: 'Assembly', workCenter: 'Assembly line' },
  { operationName: 'Finishing', workCenter: 'Finishing shop' }, { operationName: 'Packaging', workCenter: 'Packing area' },
];
const EPS = 1e-9;

async function woCounts(ids) {
  const rows = await WorkOrder.aggregate([
    { $match: { productionOrder: { $in: ids }, status: { $ne: 'CANCELLED' } } },
    { $group: { _id: '$productionOrder', total: { $sum: 1 }, done: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
}
function summary(po, counts) {
  const c = counts?.get(String(po._id));
  return {
    id: String(po._id), orderNumber: po.orderNumber, status: po.status, productId: String(po.product?._id), productSku: po.product?.sku ?? '-', productName: po.product?.name ?? '-',
    uomCode: po.product?.uom?.code ?? '-', bomHeaderId: String(po.bom), bomVersion: po.bomVersion, warehouseId: String(po.warehouse?._id), warehouseCode: po.warehouse?.code ?? '-',
    quantityOrdered: po.quantityOrdered, quantityCompleted: po.quantityCompleted, quantityAccepted: po.quantityAccepted, quantityRejected: po.quantityRejected, quantityScrapped: po.quantityScrapped,
    plannedStartDate: iso(po.plannedStartDate), plannedEndDate: iso(po.plannedEndDate), actualStartAt: iso(po.actualStartAt), completedAt: iso(po.completedAt),
    workOrdersTotal: c?.total ?? 0, workOrdersCompleted: c?.done ?? 0, createdByName: po.createdByName, createdAt: iso(po.createdAt),
  };
}
const woLine = (w) => ({ id: String(w._id), workOrderNumber: w.workOrderNumber, sequence: w.sequence, operationName: w.operationName, workCenter: w.workCenter ?? null, status: w.status, plannedQuantity: w.plannedQuantity, completedQuantity: w.completedQuantity, startedAt: iso(w.startedAt), completedAt: iso(w.completedAt) });
const materialDto = (m, n) => ({
  id: String(m._id), lineNumber: n + 1, productId: String(m.product?._id), sku: m.product?.sku ?? '-', name: m.product?.name ?? '-', uomCode: m.product?.uom?.code ?? '-', decimalPlaces: m.product?.uom?.decimalPlaces ?? 0,
  quantityPerUnit: m.quantityPerUnit, wastePercent: m.wastePercent, requiredQuantity: m.requiredQuantity, issuedQuantity: m.issuedQuantity, remainingToIssue: m.requiredQuantity - m.issuedQuantity,
  reservedQuantity: m.reservedQuantity, reservationOpen: m.reservationOpen, reservationStatus: m.reservationStatus ?? null,
});
const pool = (po) => po.quantityCompleted - po.quantityAccepted - po.quantityRejected - po.quantityScrapped;

async function detail(po) {
  const [wos, checks, pos, pending] = await Promise.all([
    WorkOrder.find({ productionOrder: po._id }).sort({ sequence: 1 }).lean(),
    QualityCheck.find({ productionOrder: po._id }).sort({ createdAt: -1 }).lean(),
    PurchaseOrder.find({ productionOrder: po._id }).populate('supplier', 'name').lean(),
    QualityCheck.aggregate([{ $match: { productionOrder: po._id, status: 'PENDING' } }, { $group: { _id: null, n: { $sum: '$inspectedQuantity' } } }]),
  ]);
  const live = wos.filter((w) => w.status !== 'CANCELLED');
  return {
    ...summary(po, new Map([[String(po._id), { total: live.length, done: live.filter((w) => w.status === 'COMPLETED').length }]])),
    notes: po.notes ?? null, releasedAt: iso(po.releasedAt), productionFinishedAt: iso(po.productionFinishedAt), cancelledAt: iso(po.cancelledAt), cancelReason: po.cancelReason ?? null,
    materials: po.materials.map(materialDto), workOrders: wos.map(woLine),
    qualityChecks: checks.map((c) => ({ id: String(c._id), checkNumber: c.checkNumber, status: c.status, result: c.result, inspectedQuantity: c.inspectedQuantity, acceptedQuantity: c.acceptedQuantity, rejectedQuantity: c.rejectedQuantity, inspectedAt: iso(c.inspectedAt), inspectedByName: c.inspectedByName })),
    purchaseOrders: pos.map((p) => ({ id: String(p._id), poNumber: p.poNumber, status: p.status, supplierName: p.supplier?.name ?? '-' })),
    quality: { awaitingInspection: pool(po), pendingInspection: pending[0]?.n ?? 0 },
  };
}

/** Optimistic lock: applies only if the order is still in the state we read it in. */
async function guardedUpdate(po, expected, set) {
  const r = await ProductionOrder.updateOne({ _id: po._id, __v: po.__v, status: { $in: [].concat(expected) } }, { $set: set, $inc: { __v: 1 } });
  if (!r.modifiedCount) throw conflict('CONCURRENT_MODIFICATION', 'The order was changed by someone else or is no longer in this state. Reload and try again.');
}
const mustBe = (po, allowed, verb) => {
  if (![].concat(allowed).includes(po.status)) throw conflict('INVALID_STATUS_TRANSITION', `A ${po.status.toLowerCase().replace('_', ' ')} order cannot be ${verb}`);
};
const parseDate = (v, field) => {
  if (v == null || v === '') return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw invalid([{ field, message: 'Enter a valid date' }]);
  return d;
};

/** Per-material availability used by check-materials and by the release error details. */
async function materialLines(po) {
  const ids = po.materials.map((m) => m.product._id);
  const [stocks, onOrderRows] = await Promise.all([
    inv.stockMap(ids, po.warehouse._id),
    PurchaseOrder.aggregate([
      { $match: { status: { $in: ['SUBMITTED', 'PARTIALLY_RECEIVED'] } } }, { $unwind: '$items' }, { $match: { 'items.product': { $in: ids } } },
      { $group: { _id: '$items.product', n: { $sum: { $subtract: ['$items.quantityOrdered', '$items.quantityReceived'] } } } },
    ]),
  ]);
  const onOrder = new Map(onOrderRows.map((r) => [String(r._id), r.n]));
  return po.materials.map((m) => {
    const s = inv.stockOf(stocks, m.product._id);
    const stillNeeded = m.requiredQuantity - m.issuedQuantity - m.reservationOpen; // not yet covered by a reservation
    return {
      materialId: String(m._id), productId: String(m.product._id), sku: m.product.sku, name: m.product.name, uomCode: m.product.uom?.code ?? '-',
      requiredQuantity: m.requiredQuantity, issuedQuantity: m.issuedQuantity, reservedForThisOrder: m.reservationOpen, onHand: s.onHand, reservedTotal: s.reserved,
      available: s.available, shortage: Math.max(0, stillNeeded - s.available), onOrder: onOrder.get(String(m.product._id)) ?? 0,
    };
  });
}

exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { createdAt: 'createdAt', orderNumber: 'orderNumber', status: 'status', quantityOrdered: 'quantityOrdered', plannedEndDate: 'plannedEndDate' });
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const rx = searchRegex(req.query.search);
  if (rx) filter.orderNumber = rx;
  const [rows, total] = await Promise.all([ProductionOrder.find(filter).sort(sort).skip(skip).limit(pageSize).populate(POPULATE.slice(0, 2)), ProductionOrder.countDocuments(filter)]);
  const counts = await woCounts(rows.map((r) => r._id));
  return ok(res, rows.map((r) => summary(r, counts)), { meta: pageMeta(page, pageSize, total) });
});

exports.get = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  return ok(res, await detail(po));
});

exports.create = asyncHandler(async (req, res) => {
  const { productId, quantity, warehouseId, plannedStartDate, plannedEndDate, notes } = req.body ?? {};
  const product = mongoose.isValidObjectId(productId) ? await Product.findById(productId).populate('uom').lean() : null;
  if (!product) throw invalid([{ field: 'productId', message: 'Choose a finished product' }]);
  if (product.productType !== 'FINISHED_GOOD') throw invalid([{ field: 'productId', message: 'Only finished goods can be produced' }]);
  if (product.isActive === false) throw invalid([{ field: 'productId', message: 'Product is inactive' }]);
  if (typeof quantity !== 'number' || !(quantity > 0)) throw invalid([{ field: 'quantity', message: 'Quantity must be greater than zero' }]);
  checkPrecision(quantity, product.uom?.decimalPlaces ?? 0, 'quantity');
  const start = parseDate(plannedStartDate, 'plannedStartDate');
  const end = parseDate(plannedEndDate, 'plannedEndDate');
  if (start && end && end < start) throw invalid([{ field: 'plannedEndDate', message: 'End date cannot be before the start date' }]);
  const bom = await Bom.findOne({ product: product._id, status: 'ACTIVE' }).populate({ path: 'items.componentProduct', select: 'uom', populate: { path: 'uom', select: 'decimalPlaces' } });
  if (!bom) throw conflict('NO_ACTIVE_BOM', 'This product has no active bill of materials');
  const warehouse = await inv.resolveWarehouse(warehouseId);

  const created = await ProductionOrder.create({
    orderNumber: await nextNumber('production', 'MO'), product: product._id, bom: bom._id, bomVersion: bom.version, warehouse: warehouse._id,
    quantityOrdered: quantity, plannedStartDate: start, plannedEndDate: end, notes: notes ? String(notes) : null, createdByName: req.user.fullName,
    materials: bom.items.map((i) => ({
      product: i.componentProduct._id, quantityPerUnit: i.quantityPerUnit, wastePercent: i.wastePercent,
      requiredQuantity: ceilTo(i.quantityPerUnit * quantity * (1 + i.wastePercent / 100), i.componentProduct.uom?.decimalPlaces ?? 0),
    })),
  });
  await audit(req, 'PRODUCTION_ORDER.CREATE', 'PRODUCTION_ORDER', created._id, { orderNumber: created.orderNumber, quantity, bomVersion: bom.version });
  return ok(res, await detail(await load(created._id)), { status: 201, message: 'Production order created' });
});

exports.plan = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  mustBe(po, 'DRAFT', 'planned');
  const { plannedStartDate, plannedEndDate, operations } = req.body ?? {};
  const start = parseDate(plannedStartDate, 'plannedStartDate') ?? po.plannedStartDate;
  const end = parseDate(plannedEndDate, 'plannedEndDate') ?? po.plannedEndDate;
  if (start && end && end < start) throw invalid([{ field: 'plannedEndDate', message: 'End date cannot be before the start date' }]);
  const ops = Array.isArray(operations) && operations.length ? operations : DEFAULT_OPERATIONS;
  if (ops.some((o) => typeof o?.operationName !== 'string' || !o.operationName.trim())) throw invalid([{ field: 'operations', message: 'Every operation needs a name' }]);
  await guardedUpdate(po, 'DRAFT', { status: 'PLANNED', plannedStartDate: start, plannedEndDate: end });
  if (!(await WorkOrder.exists({ productionOrder: po._id }))) {
    for (const [i, o] of ops.entries()) {
      await WorkOrder.create({ workOrderNumber: await nextNumber('workorder', 'WO'), productionOrder: po._id, sequence: i + 1, operationName: o.operationName.trim(), workCenter: o.workCenter ? String(o.workCenter) : null, plannedQuantity: po.quantityOrdered });
    }
  }
  await audit(req, 'PRODUCTION_ORDER.PLAN', 'PRODUCTION_ORDER', po._id, { orderNumber: po.orderNumber, operations: ops.length });
  return ok(res, await detail(await load(po._id)), { message: 'Production order planned' });
});

// POST /production-orders/:id/check-materials (read-only: nothing is reserved)
exports.checkMaterials = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  const lines = await materialLines(po);
  return ok(res, {
    productionOrderId: String(po._id), orderNumber: po.orderNumber, status: po.status, warehouseId: String(po.warehouse._id),
    allAvailable: lines.every((l) => l.shortage === 0), lines, sufficient: lines.filter((l) => l.shortage === 0), shortages: lines.filter((l) => l.shortage > 0),
  });
});

// POST /production-orders/:id/release - reserves ALL materials or none (rules R4/R5)
exports.release = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  mustBe(po, 'PLANNED', 'released');
  const done = [];
  const failed = [];
  for (const m of po.materials) {
    const need = m.requiredQuantity - m.issuedQuantity - m.reservationOpen;
    if (await inv.reserve(m.product._id, po.warehouse._id, need)) done.push({ m, need }); else failed.push(String(m._id));
  }
  const rollback = () => Promise.all(done.map(({ m, need }) => inv.unreserve(m.product._id, po.warehouse._id, need)));
  if (failed.length) {
    await rollback();
    const shortages = (await materialLines(po)).filter((l) => failed.includes(l.materialId));
    throw conflict('INSUFFICIENT_STOCK', 'Not enough available stock to release this order. Nothing was reserved.', shortages);
  }
  const set = { status: 'RELEASED', releasedAt: new Date() };
  done.forEach(({ m, need }) => {
    const i = po.materials.indexOf(m);
    set[`materials.${i}.reservedQuantity`] = m.reservedQuantity + need;
    set[`materials.${i}.reservationOpen`] = m.reservationOpen + need;
    set[`materials.${i}.reservationStatus`] = 'ACTIVE';
  });
  try { await guardedUpdate(po, 'PLANNED', set); } catch (e) { await rollback(); throw e; }
  await audit(req, 'PRODUCTION_ORDER.RELEASE', 'PRODUCTION_ORDER', po._id, { orderNumber: po.orderNumber, reservedLines: done.length });
  return ok(res, await detail(await load(po._id)), { message: 'Production order released and materials reserved' });
});

exports.start = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  mustBe(po, 'RELEASED', 'started');
  await guardedUpdate(po, 'RELEASED', { status: 'IN_PROGRESS', actualStartAt: new Date() });
  await audit(req, 'PRODUCTION_ORDER.START', 'PRODUCTION_ORDER', po._id, { orderNumber: po.orderNumber });
  return ok(res, await detail(await load(po._id)), { message: 'Production started' });
});

// POST /production-orders/:id/issue-materials - consumes RESERVED stock only (rule R6)
exports.issueMaterials = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  mustBe(po, 'IN_PROGRESS', 'issued materials');
  const requested = req.body?.lines;
  let plan;
  if (Array.isArray(requested) && requested.length) {
    plan = requested.map((l, i) => {
      const m = po.materials.id(l?.materialId);
      if (!m) throw invalid([{ field: `lines.${i}.materialId`, message: 'Material is not part of this order' }]);
      if (typeof l.quantity !== 'number' || !(l.quantity > 0)) throw invalid([{ field: `lines.${i}.quantity`, message: 'Quantity must be greater than zero' }]);
      checkPrecision(l.quantity, m.product.uom?.decimalPlaces ?? 0, `lines.${i}.quantity`);
      if (l.quantity > m.reservationOpen + EPS) throw conflict('ISSUE_EXCEEDS_RESERVATION', `Cannot issue more than the reserved ${m.reservationOpen} of ${m.product.sku}`, [{ materialId: String(m._id), reserved: m.reservationOpen, requested: l.quantity }]);
      return { m, quantity: l.quantity };
    });
  } else {
    plan = po.materials.filter((m) => m.reservationOpen > EPS).map((m) => ({ m, quantity: m.reservationOpen }));
  }
  if (plan.length === 0) throw conflict('MATERIALS_ALREADY_ISSUED', 'All reserved materials were already issued');
  const set = {};
  plan.forEach(({ m, quantity }) => {
    const i = po.materials.indexOf(m);
    const issued = m.issuedQuantity + quantity;
    set[`materials.${i}.issuedQuantity`] = issued;
    set[`materials.${i}.reservationOpen`] = m.reservationOpen - quantity;
    set[`materials.${i}.reservationStatus`] = issued >= m.requiredQuantity - EPS ? 'FULFILLED' : 'ACTIVE';
  });
  await guardedUpdate(po, 'IN_PROGRESS', set); // a duplicate request loses here and cannot issue twice
  for (const { m, quantity } of plan) {
    await inv.issueReserved({ product: m.product._id, warehouse: po.warehouse._id, quantity, refType: 'PRODUCTION_ORDER', refId: po._id, refNumber: po.orderNumber, notes: `Issued to ${po.orderNumber}`, user: req.user });
  }
  await audit(req, 'PRODUCTION_ORDER.ISSUE_MATERIALS', 'PRODUCTION_ORDER', po._id, { orderNumber: po.orderNumber, lines: plan.length });
  return ok(res, await detail(await load(po._id)), { message: 'Materials issued' });
});

// POST /production-orders/:id/complete - finishes production; posts NOTHING to stock (rule R12)
exports.complete = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  mustBe(po, 'IN_PROGRESS', 'finished');
  const { quantityProduced, notes } = req.body ?? {};
  if (typeof quantityProduced !== 'number' || !(quantityProduced > 0)) throw invalid([{ field: 'quantityProduced', message: 'Enter the quantity produced' }]);
  if (quantityProduced > po.quantityOrdered + EPS) throw conflict('QUANTITY_EXCEEDS_ORDER', 'Produced quantity cannot exceed the ordered quantity');
  checkPrecision(quantityProduced, po.product.uom?.decimalPlaces ?? 0, 'quantityProduced');
  if (await WorkOrder.exists({ productionOrder: po._id, status: { $in: ['PENDING', 'IN_PROGRESS'] } })) throw conflict('WORK_ORDERS_NOT_COMPLETED', 'Complete every work order before finishing production');
  if (po.materials.some((m) => m.issuedQuantity < m.requiredQuantity - EPS)) throw conflict('MATERIALS_NOT_FULLY_ISSUED', 'Issue all materials before finishing production');
  await guardedUpdate(po, 'IN_PROGRESS', { status: 'PENDING_QC', quantityCompleted: quantityProduced, productionFinishedAt: new Date(), ...(notes ? { notes: String(notes) } : {}) });
  await audit(req, 'PRODUCTION_ORDER.COMPLETE', 'PRODUCTION_ORDER', po._id, { orderNumber: po.orderNumber, quantityProduced });
  return ok(res, await detail(await load(po._id)), { message: 'Production finished. Waiting for quality inspection.' });
});

exports.cancel = asyncHandler(async (req, res) => {
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason) throw invalid([{ field: 'reason', message: 'Give a reason for cancelling' }]);
  const po = await load(req.params.id);
  if (!po) throw notFound('Production order');
  mustBe(po, ['DRAFT', 'PLANNED', 'RELEASED', 'IN_PROGRESS'], 'cancelled');
  const set = { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason };
  const toRelease = po.materials.filter((m) => m.reservationOpen > EPS);
  toRelease.forEach((m) => { const i = po.materials.indexOf(m); set[`materials.${i}.reservationOpen`] = 0; set[`materials.${i}.reservationStatus`] = 'RELEASED'; });
  await guardedUpdate(po, ['DRAFT', 'PLANNED', 'RELEASED', 'IN_PROGRESS'], set);
  for (const m of toRelease) await inv.unreserve(m.product._id, po.warehouse._id, m.reservationOpen); // open reservations only (rule R7)
  await WorkOrder.updateMany({ productionOrder: po._id, status: { $in: ['PENDING', 'IN_PROGRESS'] } }, { $set: { status: 'CANCELLED' } });
  const issuedNotRestored = po.materials.filter((m) => m.issuedQuantity > 0).map((m) => ({ sku: m.product.sku, issued: m.issuedQuantity })); // rule R8
  await audit(req, 'PRODUCTION_ORDER.CANCEL', 'PRODUCTION_ORDER', po._id, { orderNumber: po.orderNumber, reason, issuedNotRestored });
  return ok(res, await detail(await load(po._id)), { message: 'Production order cancelled' });
});

exports.POPULATE = POPULATE;
exports.pool = pool;
exports.detail = detail;
exports.summary = summary;
exports.load = load;
