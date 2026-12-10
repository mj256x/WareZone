const mongoose = require('mongoose');
const PurchaseOrder = require('../models/PurchaseOrder');
const GoodsReceipt = require('../models/GoodsReceipt');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const ProductionOrder = require('../models/ProductionOrder');
const { ok, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, searchRegex, iso, num, checkPrecision } = require('../utils/http');
const inv = require('../services/inventory');
const { nextNumber } = require('../services/numbers');
const { audit } = require('../services/audit');
const { loadSettings } = require('./masterDataController');

const POPULATE = [
  { path: 'supplier', select: 'code name' }, { path: 'warehouse', select: 'code' }, { path: 'productionOrder', select: 'orderNumber' },
  { path: 'items.product', select: 'sku name uom', populate: { path: 'uom', select: 'code decimalPlaces' } },
];
const load = (id) => PurchaseOrder.findById(oid(id, 'Purchase order')).populate(POPULATE);

function amounts(po) {
  const total = po.items.reduce((s, i) => s + i.quantityOrdered * i.unitPrice, 0);
  const received = po.items.reduce((s, i) => s + i.quantityReceived * i.unitPrice, 0);
  const qOrdered = po.items.reduce((s, i) => s + i.quantityOrdered, 0);
  const qReceived = po.items.reduce((s, i) => s + i.quantityReceived, 0);
  return { total, received, percent: qOrdered > 0 ? Math.round((qReceived / qOrdered) * 1000) / 10 : 0 };
}
function summary(po) {
  const a = amounts(po);
  return {
    id: String(po._id), poNumber: po.poNumber, status: po.status,
    supplierId: String(po.supplier?._id), supplierCode: po.supplier?.code ?? '-', supplierName: po.supplier?.name ?? '-',
    warehouseId: String(po.warehouse?._id), warehouseCode: po.warehouse?.code ?? '-',
    productionOrderId: po.productionOrder ? String(po.productionOrder._id) : null, productionOrderNumber: po.productionOrder?.orderNumber ?? null,
    orderDate: iso(po.orderDate), expectedDate: iso(po.expectedDate), currencyCode: po.currencyCode, itemCount: po.items.length,
    totalAmount: a.total, receivedAmount: a.received, receivedPercent: a.percent, createdAt: iso(po.createdAt), submittedAt: iso(po.submittedAt),
  };
}
const itemDto = (i, n) => ({
  id: String(i._id), lineNumber: n + 1, productId: String(i.product?._id), sku: i.product?.sku ?? '-', productName: i.product?.name ?? '-',
  uomCode: i.product?.uom?.code ?? '-', decimalPlaces: i.product?.uom?.decimalPlaces ?? 0,
  quantityOrdered: i.quantityOrdered, quantityReceived: i.quantityReceived, quantityRemaining: i.quantityOrdered - i.quantityReceived,
  unitPrice: i.unitPrice, lineTotal: i.quantityOrdered * i.unitPrice, notes: i.notes ?? null,
});
async function detail(po) {
  return {
    ...summary(po), notes: po.notes ?? null, createdByName: po.createdByName, submittedByName: po.submittedByName ?? null,
    cancelledAt: iso(po.cancelledAt), cancelReason: po.cancelReason ?? null,
    receiptCount: await GoodsReceipt.countDocuments({ purchaseOrder: po._id }), items: po.items.map(itemDto),
  };
}
async function receiptDto(r) {
  await r.populate([{ path: 'warehouse', select: 'code' }, { path: 'items.product', select: 'sku name uom', populate: { path: 'uom', select: 'code' } }]);
  return {
    id: String(r._id), receiptNumber: r.receiptNumber, warehouseCode: r.warehouse?.code ?? '-', deliveryNoteRef: r.deliveryNoteRef ?? null,
    receivedAt: iso(r.receivedAt), receivedByName: r.receivedByName, notes: r.notes ?? null,
    items: r.items.map((i) => ({ id: String(i._id), purchaseOrderItemId: String(i.purchaseOrderItemId), sku: i.product?.sku ?? '-', productName: i.product?.name ?? '-', uomCode: i.product?.uom?.code ?? '-', quantityReceived: i.quantityReceived, unitPrice: i.unitPrice })),
  };
}

/** Validates the item lines: active raw materials only, one line per product, unit precision. */
async function buildItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw invalid([{ field: 'items', message: 'Add at least one item' }]);
  const seen = new Set();
  const out = [];
  for (const [i, line] of items.entries()) {
    const f = `items.${i}`;
    if (!mongoose.isValidObjectId(line?.productId)) throw invalid([{ field: `${f}.productId`, message: 'Choose a product' }]);
    if (seen.has(line.productId)) throw invalid([{ field: `${f}.productId`, message: 'A product can appear only once per order' }]);
    seen.add(line.productId);
    const p = await Product.findById(line.productId).populate('uom').lean();
    if (!p) throw invalid([{ field: `${f}.productId`, message: 'Product does not exist' }]);
    if (p.productType === 'FINISHED_GOOD') throw invalid([{ field: `${f}.productId`, message: 'Only raw materials can be purchased' }]);
    if (p.isActive === false) throw invalid([{ field: `${f}.productId`, message: 'Product is inactive' }]);
    if (typeof line.quantity !== 'number' || !(line.quantity > 0)) throw invalid([{ field: `${f}.quantity`, message: 'Quantity must be greater than zero' }]);
    checkPrecision(line.quantity, p.uom?.decimalPlaces ?? 0, `${f}.quantity`);
    if (line.unitPrice != null && (typeof line.unitPrice !== 'number' || line.unitPrice < 0)) throw invalid([{ field: `${f}.unitPrice`, message: 'Price must be 0 or more' }]);
    out.push({ product: p._id, quantityOrdered: line.quantity, unitPrice: line.unitPrice ?? num(p.standardCost, 0) });
  }
  return out;
}

async function checkHeader(body, partial) {
  const v = {};
  if (!partial || 'supplierId' in body) {
    const s = mongoose.isValidObjectId(body.supplierId) ? await Supplier.findById(body.supplierId).lean() : null;
    if (!s) throw invalid([{ field: 'supplierId', message: 'Choose a supplier' }]);
    if (s.isActive === false) throw conflict('SUPPLIER_INACTIVE', 'Supplier is inactive');
    v.supplier = s._id;
  }
  if (!partial || 'warehouseId' in body) v.warehouse = (await inv.resolveWarehouse(body.warehouseId))._id;
  if ('productionOrderId' in body) {
    if (body.productionOrderId) {
      if (!mongoose.isValidObjectId(body.productionOrderId) || !(await ProductionOrder.exists({ _id: body.productionOrderId }))) throw invalid([{ field: 'productionOrderId', message: 'Production order does not exist' }]);
      v.productionOrder = body.productionOrderId;
    } else v.productionOrder = null;
  }
  if (body.orderDate) v.orderDate = new Date(body.orderDate);
  if ('expectedDate' in body) v.expectedDate = body.expectedDate ? new Date(body.expectedDate) : null;
  if ('notes' in body) v.notes = body.notes ? String(body.notes) : null;
  return v;
}

exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { createdAt: 'createdAt', poNumber: 'poNumber', orderDate: 'orderDate', status: 'status', expectedDate: 'expectedDate' });
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (mongoose.isValidObjectId(req.query.supplierId)) filter.supplier = req.query.supplierId;
  if (mongoose.isValidObjectId(req.query.productionOrderId)) filter.productionOrder = req.query.productionOrderId;
  const rx = searchRegex(req.query.search);
  if (rx) filter.poNumber = rx;
  const [rows, total] = await Promise.all([PurchaseOrder.find(filter).sort(sort).skip(skip).limit(pageSize).populate(POPULATE), PurchaseOrder.countDocuments(filter)]);
  return ok(res, rows.map(summary), { meta: pageMeta(page, pageSize, total) });
});

exports.get = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Purchase order');
  return ok(res, await detail(po));
});

exports.create = asyncHandler(async (req, res) => {
  const body = req.body ?? {};
  const header = await checkHeader(body, false);
  const items = await buildItems(body.items);
  const settings = await loadSettings();
  const created = await PurchaseOrder.create({ ...header, items, poNumber: await nextNumber('po', 'PO'), currencyCode: settings.currencyCode, createdByName: req.user.fullName });
  await audit(req, 'PURCHASE_ORDER.CREATE', 'PURCHASE_ORDER', created._id, { poNumber: created.poNumber });
  return ok(res, await detail(await load(created._id)), { status: 201, message: 'Purchase order created' });
});

exports.update = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Purchase order');
  if (po.status !== 'DRAFT') throw conflict('INVALID_STATUS_TRANSITION', 'Only draft purchase orders can be edited');
  const body = req.body ?? {};
  const set = await checkHeader(body, true);
  if ('items' in body) set.items = await buildItems(body.items);
  await PurchaseOrder.updateOne({ _id: po._id }, { $set: set });
  await audit(req, 'PURCHASE_ORDER.UPDATE', 'PURCHASE_ORDER', po._id, { fields: Object.keys(set) });
  return ok(res, await detail(await load(po._id)), { message: 'Purchase order updated' });
});

exports.submit = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Purchase order');
  const r = await PurchaseOrder.updateOne({ _id: po._id, status: 'DRAFT', 'items.0': { $exists: true } }, { $set: { status: 'SUBMITTED', submittedAt: new Date(), submittedByName: req.user.fullName } });
  if (!r.modifiedCount) throw conflict('INVALID_STATUS_TRANSITION', `A ${po.status.toLowerCase()} purchase order cannot be submitted`);
  await audit(req, 'PURCHASE_ORDER.SUBMIT', 'PURCHASE_ORDER', po._id, { poNumber: po.poNumber });
  return ok(res, await detail(await load(po._id)), { message: 'Purchase order submitted' });
});

exports.cancel = asyncHandler(async (req, res) => {
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason) throw invalid([{ field: 'reason', message: 'Give a reason for cancelling' }]);
  const po = await load(req.params.id);
  if (!po) throw notFound('Purchase order');
  if (await GoodsReceipt.exists({ purchaseOrder: po._id })) throw conflict('PO_HAS_RECEIPTS', 'A purchase order with receipts cannot be cancelled');
  const r = await PurchaseOrder.updateOne({ _id: po._id, status: { $in: ['DRAFT', 'SUBMITTED'] } }, { $set: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason } });
  if (!r.modifiedCount) throw conflict('INVALID_STATUS_TRANSITION', `A ${po.status.toLowerCase()} purchase order cannot be cancelled`);
  await audit(req, 'PURCHASE_ORDER.CANCEL', 'PURCHASE_ORDER', po._id, { reason });
  return ok(res, await detail(await load(po._id)), { message: 'Purchase order cancelled' });
});

exports.receipts = asyncHandler(async (req, res) => {
  const id = oid(req.params.id, 'Purchase order');
  if (!(await PurchaseOrder.exists({ _id: id }))) throw notFound('Purchase order');
  const rows = await GoodsReceipt.find({ purchaseOrder: id }).sort({ receivedAt: -1 });
  return ok(res, await Promise.all(rows.map(receiptDto)));
});

// POST /purchase-orders/:id/receipts  - the ONLY place purchasing changes stock (rule R1)
exports.receive = asyncHandler(async (req, res) => {
  const po = await load(req.params.id);
  if (!po) throw notFound('Purchase order');
  if (!['SUBMITTED', 'PARTIALLY_RECEIVED'].includes(po.status)) throw conflict('INVALID_STATUS_TRANSITION', `Goods cannot be received on a ${po.status.toLowerCase()} purchase order`);
  const { deliveryNoteRef, notes, items } = req.body ?? {};
  if (!Array.isArray(items) || items.length === 0) throw invalid([{ field: 'items', message: 'Enter a quantity for at least one line' }]);
  const ref = deliveryNoteRef ? String(deliveryNoteRef).trim() : null;
  if (ref && (await GoodsReceipt.exists({ purchaseOrder: po._id, deliveryNoteRef: ref }))) throw conflict('DUPLICATE_RESOURCE', 'This delivery note was already received on this order', [{ field: 'deliveryNoteRef', message: 'Already received' }]);

  const lines = [];
  const overs = [];
  for (const [i, line] of items.entries()) {
    const item = po.items.id(line?.purchaseOrderItemId);
    if (!item) throw invalid([{ field: `items.${i}.purchaseOrderItemId`, message: 'Line does not belong to this order' }]);
    if (typeof line.quantity !== 'number' || !(line.quantity > 0)) throw invalid([{ field: `items.${i}.quantity`, message: 'Quantity must be greater than zero' }]);
    checkPrecision(line.quantity, item.product?.uom?.decimalPlaces ?? 0, `items.${i}.quantity`);
    const remaining = item.quantityOrdered - item.quantityReceived;
    if (line.quantity > remaining + 1e-9) overs.push({ purchaseOrderItemId: String(item._id), sku: item.product?.sku, remaining, requested: line.quantity });
    lines.push({ item, quantity: line.quantity });
  }
  if (overs.length) throw conflict('OVER_RECEIPT', 'Received quantity exceeds what is still open on the order', overs);

  // Optimistic lock: the update only applies if nobody changed the order since we read it, so a
  // duplicate/parallel receipt cannot receive the same quantity twice.
  const set = {};
  lines.forEach(({ item, quantity }) => { set[`items.${po.items.indexOf(item)}.quantityReceived`] = item.quantityReceived + quantity; });
  const fullyReceived = po.items.every((it) => { const l = lines.find((x) => x.item === it); return it.quantityReceived + (l?.quantity ?? 0) >= it.quantityOrdered - 1e-9; });
  set.status = fullyReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
  const locked = await PurchaseOrder.updateOne({ _id: po._id, __v: po.__v, status: { $in: ['SUBMITTED', 'PARTIALLY_RECEIVED'] } }, { $set: set, $inc: { __v: 1 } });
  if (!locked.modifiedCount) throw conflict('CONCURRENT_MODIFICATION', 'The order was changed by someone else. Reload and try again.');

  const receiptNumber = await nextNumber('receipt', 'GR');
  for (const { item, quantity } of lines) {
    await inv.postMovement({
      product: item.product._id, warehouse: po.warehouse._id, type: 'PURCHASE_RECEIPT', quantity, unitCost: item.unitPrice,
      refType: 'GOODS_RECEIPT', refId: receiptNumber, refNumber: receiptNumber, notes: `Received against ${po.poNumber}`, user: req.user,
    });
  }
  const receipt = await GoodsReceipt.create({
    receiptNumber, purchaseOrder: po._id, warehouse: po.warehouse._id, deliveryNoteRef: ref, receivedByName: req.user.fullName, notes: notes ? String(notes) : null,
    items: lines.map(({ item, quantity }) => ({ purchaseOrderItemId: item._id, product: item.product._id, quantityReceived: quantity, unitPrice: item.unitPrice })),
  });
  await audit(req, 'PURCHASE_ORDER.RECEIVE', 'PURCHASE_ORDER', po._id, { poNumber: po.poNumber, receiptNumber, status: set.status });
  return ok(res, { receipt: await receiptDto(receipt), purchaseOrder: await detail(await load(po._id)) }, { status: 201, message: 'Goods received' });
});

exports.summary = summary;
exports.POPULATE = POPULATE;
