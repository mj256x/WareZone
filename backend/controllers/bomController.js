const mongoose = require('mongoose');
const Bom = require('../models/Bom');
const Product = require('../models/Product');
const { ok, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, searchRegex, iso, ceilTo } = require('../utils/http');
const inv = require('../services/inventory');
const { audit } = require('../services/audit');

const POPULATE = [
  { path: 'product', select: 'sku name uom', populate: { path: 'uom', select: 'code' } },
  { path: 'items.componentProduct', select: 'sku name standardCost uom', populate: { path: 'uom', select: 'code decimalPlaces' } },
];
const load = (id) => Bom.findById(oid(id, 'Bill of materials')).populate(POPULATE);

const summary = (b) => ({
  id: String(b._id), productId: String(b.product?._id), productSku: b.product?.sku ?? '-', productName: b.product?.name ?? '-', productUomCode: b.product?.uom?.code ?? '-',
  version: b.version, name: b.name, status: b.status, itemCount: b.items.length, activatedAt: iso(b.activatedAt), archivedAt: iso(b.archivedAt),
  createdByName: b.createdByName, createdAt: iso(b.createdAt),
});
function detail(b) {
  const items = b.items.map((i, n) => ({
    id: String(i._id), lineNumber: n + 1, componentProductId: String(i.componentProduct?._id), sku: i.componentProduct?.sku ?? '-', name: i.componentProduct?.name ?? '-',
    uomCode: i.componentProduct?.uom?.code ?? '-', decimalPlaces: i.componentProduct?.uom?.decimalPlaces ?? 0, quantityPerUnit: i.quantityPerUnit,
    wastePercent: i.wastePercent, standardCost: i.componentProduct?.standardCost ?? null, notes: i.notes ?? null,
  }));
  const priced = items.filter((i) => i.standardCost != null);
  const cost = priced.length ? priced.reduce((s, i) => s + i.quantityPerUnit * (1 + i.wastePercent / 100) * i.standardCost, 0) : null;
  return { ...summary(b), notes: b.notes ?? null, items, estimatedUnitMaterialCost: cost == null ? null : Math.round(cost * 10000) / 10000 };
}

async function buildItems(items, ownerId) {
  if (!Array.isArray(items) || items.length === 0) throw invalid([{ field: 'items', message: 'Add at least one component' }]);
  const seen = new Set();
  const out = [];
  for (const [i, it] of items.entries()) {
    const f = `items.${i}`;
    if (!mongoose.isValidObjectId(it?.componentProductId)) throw invalid([{ field: `${f}.componentProductId`, message: 'Choose a component' }]);
    if (seen.has(it.componentProductId)) throw invalid([{ field: `${f}.componentProductId`, message: 'A component can appear only once' }]);
    seen.add(it.componentProductId);
    if (String(it.componentProductId) === String(ownerId)) throw invalid([{ field: `${f}.componentProductId`, message: 'A product cannot be its own component' }]);
    const p = await Product.findById(it.componentProductId).lean();
    if (!p) throw invalid([{ field: `${f}.componentProductId`, message: 'Component does not exist' }]);
    if (p.productType === 'FINISHED_GOOD') throw invalid([{ field: `${f}.componentProductId`, message: 'Components must be raw materials (single-level BOM)' }]);
    if (typeof it.quantityPerUnit !== 'number' || !(it.quantityPerUnit > 0)) throw invalid([{ field: `${f}.quantityPerUnit`, message: 'Quantity per unit must be greater than zero' }]);
    const waste = it.wastePercent ?? 0;
    if (typeof waste !== 'number' || waste < 0 || waste > 100) throw invalid([{ field: `${f}.wastePercent`, message: 'Waste must be between 0 and 100' }]);
    out.push({ componentProduct: p._id, quantityPerUnit: it.quantityPerUnit, wastePercent: waste });
  }
  return out;
}

exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { createdAt: 'createdAt', version: 'version', name: 'name', status: 'status' });
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (mongoose.isValidObjectId(req.query.productId)) filter.product = req.query.productId;
  const rx = searchRegex(req.query.search);
  if (rx) filter.name = rx;
  const [rows, total] = await Promise.all([Bom.find(filter).sort(sort).skip(skip).limit(pageSize).populate(POPULATE[0]), Bom.countDocuments(filter)]);
  return ok(res, rows.map(summary), { meta: pageMeta(page, pageSize, total) });
});

exports.get = asyncHandler(async (req, res) => {
  const b = await load(req.params.id);
  if (!b) throw notFound('Bill of materials');
  return ok(res, detail(b));
});

exports.create = asyncHandler(async (req, res) => {
  const { productId, name, notes, items } = req.body ?? {};
  const product = mongoose.isValidObjectId(productId) ? await Product.findById(productId).lean() : null;
  if (!product) throw invalid([{ field: 'productId', message: 'Choose a finished product' }]);
  if (product.productType !== 'FINISHED_GOOD') throw invalid([{ field: 'productId', message: 'BOMs belong to finished goods' }]);
  const built = await buildItems(items, product._id);
  const last = await Bom.findOne({ product: product._id }).sort({ version: -1 }).lean();
  const b = await Bom.create({
    product: product._id, version: (last?.version ?? 0) + 1, name: typeof name === 'string' && name.trim() ? name.trim() : `${product.name} BOM`,
    notes: notes ? String(notes) : null, items: built, createdByName: req.user.fullName,
  });
  await audit(req, 'BOM.CREATE', 'BOM', b._id, { product: product.sku, version: b.version });
  return ok(res, detail(await load(b._id)), { status: 201, message: 'Bill of materials created' });
});

exports.update = asyncHandler(async (req, res) => {
  const b = await Bom.findById(oid(req.params.id, 'Bill of materials'));
  if (!b) throw notFound('Bill of materials');
  if (b.status !== 'DRAFT') throw conflict('BOM_NOT_EDITABLE', 'Only draft BOMs can be edited. Create a new version instead.');
  const { name, notes, items } = req.body ?? {};
  const set = {};
  if (typeof name === 'string' && name.trim()) set.name = name.trim();
  if (notes !== undefined) set.notes = notes ? String(notes) : null;
  if (items !== undefined) set.items = await buildItems(items, b.product);
  await Bom.updateOne({ _id: b._id }, { $set: set });
  await audit(req, 'BOM.UPDATE', 'BOM', b._id, { fields: Object.keys(set) });
  return ok(res, detail(await load(b._id)), { message: 'Bill of materials updated' });
});

exports.activate = asyncHandler(async (req, res) => {
  const b = await Bom.findById(oid(req.params.id, 'Bill of materials'));
  if (!b) throw notFound('Bill of materials');
  if (b.status !== 'DRAFT') throw conflict('INVALID_STATUS_TRANSITION', `A ${b.status.toLowerCase()} BOM cannot be activated`);
  const now = new Date();
  await Bom.updateMany({ product: b.product, status: 'ACTIVE' }, { $set: { status: 'ARCHIVED', archivedAt: now } });
  await Bom.updateOne({ _id: b._id }, { $set: { status: 'ACTIVE', activatedAt: now } });
  await audit(req, 'BOM.ACTIVATE', 'BOM', b._id, { version: b.version });
  return ok(res, detail(await load(b._id)), { message: 'Bill of materials activated' });
});

exports.newVersion = asyncHandler(async (req, res) => {
  const src = await Bom.findById(oid(req.params.id, 'Bill of materials')).lean();
  if (!src) throw notFound('Bill of materials');
  if (await Bom.exists({ product: src.product, status: 'DRAFT' })) throw conflict('DRAFT_EXISTS', 'This product already has a draft BOM. Finish or edit it first.');
  const last = await Bom.findOne({ product: src.product }).sort({ version: -1 }).lean();
  const b = await Bom.create({
    product: src.product, version: last.version + 1, name: src.name, notes: src.notes,
    items: src.items.map(({ componentProduct, quantityPerUnit, wastePercent, notes }) => ({ componentProduct, quantityPerUnit, wastePercent, notes })), createdByName: req.user.fullName,
  });
  await audit(req, 'BOM.NEW_VERSION', 'BOM', b._id, { from: src.version, version: b.version });
  return ok(res, detail(await load(b._id)), { status: 201, message: 'New BOM version created' });
});

// GET /boms/:id/requirements?quantity=&warehouseId=
exports.requirements = asyncHandler(async (req, res) => {
  const b = await load(req.params.id);
  if (!b) throw notFound('Bill of materials');
  const quantity = Number(req.query.quantity);
  if (!(quantity > 0)) throw invalid([{ field: 'quantity', message: 'Quantity must be greater than zero' }]);
  const warehouse = await inv.resolveWarehouse(req.query.warehouseId);
  const stocks = await inv.stockMap(b.items.map((i) => i.componentProduct._id), warehouse._id);
  const lines = b.items.map((i) => {
    const p = i.componentProduct;
    const required = ceilTo(i.quantityPerUnit * quantity * (1 + i.wastePercent / 100), p.uom?.decimalPlaces ?? 0);
    const s = inv.stockOf(stocks, p._id);
    return { componentProductId: String(p._id), sku: p.sku, name: p.name, uomCode: p.uom?.code ?? '-', quantityPerUnit: i.quantityPerUnit, wastePercent: i.wastePercent, requiredQuantity: required, onHand: s.onHand, reserved: s.reserved, available: s.available, shortage: Math.max(0, required - s.available) };
  });
  return ok(res, { bomId: String(b._id), quantity, warehouseId: String(warehouse._id), allAvailable: lines.every((l) => l.shortage === 0), lines });
});
