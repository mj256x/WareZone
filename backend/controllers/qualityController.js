const mongoose = require('mongoose');
const QualityCheck = require('../models/QualityCheck');
const ProductionOrder = require('../models/ProductionOrder');
const StockMovement = require('../models/StockMovement');
const { ok, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, searchRegex, iso, checkPrecision } = require('../utils/http');
const inv = require('../services/inventory');
const { nextNumber } = require('../services/numbers');
const { audit } = require('../services/audit');
const prod = require('./productionController');

const RESULTS = ['PASS', 'PARTIAL_PASS', 'FAIL', 'REWORK', 'SCRAP'];
const POPULATE = { path: 'productionOrder', select: 'orderNumber status product warehouse quantityOrdered quantityCompleted quantityAccepted quantityRejected quantityScrapped', populate: [{ path: 'product', select: 'sku name uom standardCost', populate: { path: 'uom', select: 'code' } }, { path: 'warehouse', select: 'code' }] };
const load = (id) => QualityCheck.findById(oid(id, 'Quality check')).populate(POPULATE);

const dto = (c) => ({
  id: String(c._id), checkNumber: c.checkNumber, productionOrderId: String(c.productionOrder?._id), productionOrderNumber: c.productionOrder?.orderNumber ?? '-', productionOrderStatus: c.productionOrder?.status ?? '-',
  productId: String(c.productionOrder?.product?._id), productSku: c.productionOrder?.product?.sku ?? '-', productName: c.productionOrder?.product?.name ?? '-', uomCode: c.productionOrder?.product?.uom?.code ?? '-',
  inspectedQuantity: c.inspectedQuantity, acceptedQuantity: c.acceptedQuantity, rejectedQuantity: c.rejectedQuantity, result: c.result, status: c.status,
  defectNotes: c.defectNotes ?? null, notes: c.notes ?? null, inspectedByName: c.inspectedByName, inspectedAt: iso(c.inspectedAt), decidedByName: c.decidedByName ?? null,
  decidedAt: iso(c.decidedAt), decisionNotes: c.decisionNotes ?? null, inventoryPostedAt: iso(c.inventoryPostedAt), createdAt: iso(c.createdAt),
});
async function detail(c) {
  const po = c.productionOrder;
  const mv = c.stockMovement ? await StockMovement.findById(c.stockMovement).lean() : null;
  return {
    ...dto(c),
    productionOrder: po ? { quantityOrdered: po.quantityOrdered, quantityCompleted: po.quantityCompleted, quantityAccepted: po.quantityAccepted, quantityRejected: po.quantityRejected, quantityScrapped: po.quantityScrapped, warehouseId: String(po.warehouse?._id), warehouseCode: po.warehouse?.code ?? '-' } : null,
    stockMovement: mv ? { id: String(mv._id), movementNumber: mv.movementNumber, quantity: mv.quantity, balanceAfter: mv.balanceAfter } : null,
  };
}

exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { createdAt: 'createdAt', checkNumber: 'checkNumber', inspectedAt: 'inspectedAt', status: 'status' });
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.result) filter.result = req.query.result;
  if (mongoose.isValidObjectId(req.query.productionOrderId)) filter.productionOrder = new mongoose.Types.ObjectId(req.query.productionOrderId);
  const rx = searchRegex(req.query.search);
  if (rx) filter.checkNumber = rx;
  const [rows, total, sums] = await Promise.all([
    QualityCheck.find(filter).sort(sort).skip(skip).limit(pageSize).populate(POPULATE),
    QualityCheck.countDocuments(filter),
    QualityCheck.aggregate([{ $match: { ...filter, status: { $ne: 'REJECTED' } } }, { $group: { _id: null, inspected: { $sum: '$inspectedQuantity' }, accepted: { $sum: '$acceptedQuantity' }, rejected: { $sum: '$rejectedQuantity' } } }]),
  ]);
  const t = sums[0] ?? { inspected: 0, accepted: 0, rejected: 0 };
  return ok(res, rows.map(dto), { meta: pageMeta(page, pageSize, total, { totals: { inspected: t.inspected, accepted: t.accepted, rejected: t.rejected } }) });
});

exports.get = asyncHandler(async (req, res) => {
  const c = await load(req.params.id);
  if (!c) throw notFound('Quality check');
  return ok(res, await detail(c));
});

exports.create = asyncHandler(async (req, res) => {
  const b = req.body ?? {};
  const po = mongoose.isValidObjectId(b.productionOrderId) ? await prod.load(b.productionOrderId) : null;
  if (!po) throw invalid([{ field: 'productionOrderId', message: 'Choose a production order' }]);
  if (po.status !== 'PENDING_QC') throw conflict('INVALID_STATUS_TRANSITION', 'Only orders waiting for quality control can be inspected');
  const errors = [];
  const isQty = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!(typeof b.inspectedQuantity === 'number' && b.inspectedQuantity > 0)) errors.push({ field: 'inspectedQuantity', message: 'Inspected quantity must be greater than zero' });
  if (!isQty(b.acceptedQuantity)) errors.push({ field: 'acceptedQuantity', message: 'Enter the accepted quantity' });
  if (!isQty(b.rejectedQuantity)) errors.push({ field: 'rejectedQuantity', message: 'Enter the rejected quantity' });
  if (!RESULTS.includes(b.result)) errors.push({ field: 'result', message: 'Choose a result' });
  if (errors.length) throw invalid(errors);
  if (Math.abs(b.acceptedQuantity + b.rejectedQuantity - b.inspectedQuantity) > 1e-9) throw invalid([{ field: 'inspectedQuantity', message: 'Accepted + rejected must equal inspected' }]);
  const consistent = { PASS: b.rejectedQuantity === 0, FAIL: b.acceptedQuantity === 0, REWORK: b.acceptedQuantity === 0, SCRAP: b.acceptedQuantity === 0, PARTIAL_PASS: b.acceptedQuantity > 0 && b.rejectedQuantity > 0 };
  if (!consistent[b.result]) throw invalid([{ field: 'result', message: 'The result does not match the accepted/rejected quantities' }]);
  checkPrecision(b.inspectedQuantity, po.product.uom?.decimalPlaces ?? 0, 'inspectedQuantity');
  const d = await prod.detail(po);
  const free = d.quality.awaitingInspection - d.quality.pendingInspection;
  if (b.inspectedQuantity > free + 1e-9) throw conflict('INSPECTION_EXCEEDS_AVAILABLE', `Only ${free} unit(s) are available to inspect`, [{ available: free }]);

  const c = await QualityCheck.create({
    checkNumber: await nextNumber('quality', 'QC'), productionOrder: po._id, inspectedQuantity: b.inspectedQuantity, acceptedQuantity: b.acceptedQuantity, rejectedQuantity: b.rejectedQuantity,
    result: b.result, defectNotes: b.defectNotes ? String(b.defectNotes) : null, notes: b.notes ? String(b.notes) : null, inspectedByName: req.user.fullName,
  });
  await audit(req, 'QUALITY_CHECK.CREATE', 'QUALITY_CHECK', c._id, { checkNumber: c.checkNumber, order: po.orderNumber, result: c.result });
  return ok(res, await detail(await load(c._id)), { status: 201, message: 'Inspection recorded' });
});

// Approving is the ONLY way finished goods reach stock (rules R11/R12); the status flip is atomic so it posts once.
exports.approve = asyncHandler(async (req, res) => {
  const existing = await load(req.params.id);
  if (!existing) throw notFound('Quality check');
  const c = await QualityCheck.findOneAndUpdate({ _id: existing._id, status: 'PENDING' }, { $set: { status: 'APPROVED', decidedAt: new Date(), decidedByName: req.user.fullName, decisionNotes: req.body?.notes ? String(req.body.notes) : null } }, { new: true });
  if (!c) throw conflict('INVALID_STATUS_TRANSITION', 'This inspection was already decided');
  const po = existing.productionOrder;
  const inc = { quantityAccepted: c.acceptedQuantity };
  if (c.result === 'SCRAP') inc.quantityScrapped = c.rejectedQuantity;
  else if (c.result !== 'REWORK') inc.quantityRejected = c.rejectedQuantity; // REWORK units return to the inspection pool
  const updated = await ProductionOrder.findByIdAndUpdate(po._id, { $inc: inc }, { new: true });
  if (c.acceptedQuantity > 0) {
    const { movement } = await inv.postMovement({
      product: po.product._id, warehouse: po.warehouse._id, type: 'PRODUCTION_RECEIPT', quantity: c.acceptedQuantity, unitCost: po.product.standardCost ?? null,
      refType: 'QUALITY_CHECK', refId: c._id, refNumber: c.checkNumber, notes: `Accepted from ${po.orderNumber}`, user: req.user,
    });
    await QualityCheck.updateOne({ _id: c._id }, { $set: { inventoryPostedAt: new Date(), stockMovement: movement._id } });
  }
  if (updated.status === 'PENDING_QC' && updated.quantityAccepted + updated.quantityRejected + updated.quantityScrapped >= updated.quantityCompleted - 1e-9) {
    await ProductionOrder.updateOne({ _id: po._id, status: 'PENDING_QC' }, { $set: { status: 'COMPLETED', completedAt: new Date() } });
  }
  await audit(req, 'QUALITY_CHECK.APPROVE', 'QUALITY_CHECK', c._id, { checkNumber: c.checkNumber, accepted: c.acceptedQuantity, result: c.result });
  return ok(res, await detail(await load(c._id)), { message: 'Inspection approved' });
});

exports.reject = asyncHandler(async (req, res) => {
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason) throw invalid([{ field: 'reason', message: 'Give a reason for rejecting this record' }]);
  const existing = await load(req.params.id);
  if (!existing) throw notFound('Quality check');
  const c = await QualityCheck.findOneAndUpdate({ _id: existing._id, status: 'PENDING' }, { $set: { status: 'REJECTED', decidedAt: new Date(), decidedByName: req.user.fullName, decisionNotes: reason } }, { new: true });
  if (!c) throw conflict('INVALID_STATUS_TRANSITION', 'This inspection was already decided');
  await audit(req, 'QUALITY_CHECK.REJECT', 'QUALITY_CHECK', c._id, { checkNumber: c.checkNumber, reason });
  return ok(res, await detail(await load(c._id)), { message: 'Inspection record voided' });
});
