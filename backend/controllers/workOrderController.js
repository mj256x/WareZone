const mongoose = require('mongoose');
const WorkOrder = require('../models/WorkOrder');
const ProductionOrder = require('../models/ProductionOrder');
const { ok, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, searchRegex, iso } = require('../utils/http');
const { audit } = require('../services/audit');

const POPULATE = { path: 'productionOrder', select: 'orderNumber status product', populate: { path: 'product', select: 'sku name uom', populate: { path: 'uom', select: 'code' } } };
const dto = (w) => ({
  id: String(w._id), workOrderNumber: w.workOrderNumber, sequence: w.sequence, operationName: w.operationName, workCenter: w.workCenter ?? null, status: w.status,
  plannedQuantity: w.plannedQuantity, completedQuantity: w.completedQuantity, startedAt: iso(w.startedAt), completedAt: iso(w.completedAt),
  productionOrderId: String(w.productionOrder?._id), productionOrderNumber: w.productionOrder?.orderNumber ?? '-', productionOrderStatus: w.productionOrder?.status ?? '-',
  productSku: w.productionOrder?.product?.sku ?? '-', productName: w.productionOrder?.product?.name ?? '-', uomCode: w.productionOrder?.product?.uom?.code ?? '-',
  startedByName: w.startedByName ?? null, completedByName: w.completedByName ?? null,
});
const load = (id) => WorkOrder.findById(oid(id, 'Work order')).populate(POPULATE);

exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { sequence: 'sequence', createdAt: 'createdAt', status: 'status', workOrderNumber: 'workOrderNumber' }, { sortBy: 'createdAt', sortOrder: 'desc', pageSize: 50 });
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (mongoose.isValidObjectId(req.query.productionOrderId)) filter.productionOrder = req.query.productionOrderId;
  if (req.query.activeOnly === 'true') filter.status = { $in: ['PENDING', 'IN_PROGRESS'] };
  const rx = searchRegex(req.query.search);
  if (rx) {
    const ids = await ProductionOrder.find({ orderNumber: rx }).distinct('_id');
    filter.$or = [{ workOrderNumber: rx }, { operationName: rx }, { productionOrder: { $in: ids } }];
  }
  const [rows, total] = await Promise.all([WorkOrder.find(filter).sort(sort).skip(skip).limit(pageSize).populate(POPULATE), WorkOrder.countDocuments(filter)]);
  return ok(res, rows.map(dto), { meta: pageMeta(page, pageSize, total) });
});

exports.get = asyncHandler(async (req, res) => {
  const w = await load(req.params.id);
  if (!w) throw notFound('Work order');
  return ok(res, dto(w));
});

// Operations run in sequence and only while the production order is IN_PROGRESS
exports.start = asyncHandler(async (req, res) => {
  const w = await load(req.params.id);
  if (!w) throw notFound('Work order');
  if (w.productionOrder?.status !== 'IN_PROGRESS') throw conflict('ORDER_NOT_IN_PROGRESS', 'The production order must be in progress to start an operation');
  if (w.status !== 'PENDING') throw conflict('INVALID_STATUS_TRANSITION', `A ${w.status.toLowerCase().replace('_', ' ')} work order cannot be started`);
  if (await WorkOrder.exists({ productionOrder: w.productionOrder._id, sequence: { $lt: w.sequence }, status: { $nin: ['COMPLETED', 'CANCELLED'] } })) throw conflict('PREVIOUS_OPERATION_OPEN', 'Finish the previous operation first');
  const r = await WorkOrder.updateOne({ _id: w._id, status: 'PENDING' }, { $set: { status: 'IN_PROGRESS', startedAt: new Date(), startedByName: req.user.fullName } });
  if (!r.modifiedCount) throw conflict('INVALID_STATUS_TRANSITION', 'The work order was already started');
  await audit(req, 'WORK_ORDER.START', 'WORK_ORDER', w._id, { workOrderNumber: w.workOrderNumber });
  return ok(res, dto(await load(w._id)), { message: 'Work order started' });
});

exports.complete = asyncHandler(async (req, res) => {
  const w = await load(req.params.id);
  if (!w) throw notFound('Work order');
  if (w.productionOrder?.status !== 'IN_PROGRESS') throw conflict('ORDER_NOT_IN_PROGRESS', 'The production order must be in progress to complete an operation');
  if (w.status !== 'IN_PROGRESS') throw conflict('INVALID_STATUS_TRANSITION', `A ${w.status.toLowerCase().replace('_', ' ')} work order cannot be completed`);
  const q = req.body?.completedQuantity ?? w.plannedQuantity;
  if (typeof q !== 'number' || !(q > 0) || q > w.plannedQuantity + 1e-9) throw invalid([{ field: 'completedQuantity', message: `Enter a quantity between 0 and ${w.plannedQuantity}` }]);
  const r = await WorkOrder.updateOne({ _id: w._id, status: 'IN_PROGRESS' }, { $set: { status: 'COMPLETED', completedQuantity: q, completedAt: new Date(), completedByName: req.user.fullName } });
  if (!r.modifiedCount) throw conflict('INVALID_STATUS_TRANSITION', 'The work order was already completed');
  await audit(req, 'WORK_ORDER.COMPLETE', 'WORK_ORDER', w._id, { workOrderNumber: w.workOrderNumber, completedQuantity: q });
  return ok(res, dto(await load(w._id)), { message: 'Work order completed' });
});
