const mongoose = require('mongoose');
const Product = require('../models/Product');
const UnitOfMeasure = require('../models/UnitOfMeasure');
const { ok, fail, asyncHandler } = require('../utils/http');
const { toProductDto, toProductDetailDto, buildListQuery, validateProductInput } = require('../utils/productMapper');
const StockBalance = require('../models/StockBalance');
const Bom = require('../models/Bom');
const PurchaseOrder = require('../models/PurchaseOrder');
const ProductionOrder = require('../models/ProductionOrder');
const { stockMap, stockOf } = require('../services/inventory');
const { audit } = require('../services/audit');

// Detail = product + stock per warehouse + active BOM + "in use" flag (type/unit are locked once used).
async function detailDto(doc) {
  const rows = await StockBalance.find({ product: doc._id }).populate('warehouse', 'code name').lean();
  const stock = rows.reduce((a, r) => ({ onHand: a.onHand + r.onHand, reserved: a.reserved + r.reserved }), { onHand: 0, reserved: 0 });
  const bom = await Bom.findOne({ product: doc._id, status: 'ACTIVE' }).lean();
  return toProductDetailDto(doc, stock, {
    stockByWarehouse: rows.filter((r) => r.warehouse).map((r) => ({
      warehouseId: String(r.warehouse._id), warehouseCode: r.warehouse.code, warehouseName: r.warehouse.name,
      onHand: r.onHand, reserved: r.reserved, available: r.onHand - r.reserved,
    })),
    activeBom: bom ? { id: String(bom._id), version: bom.version, name: bom.name } : null,
    isInUse: await isInUse(doc._id),
  });
}
async function isInUse(id) {
  if (await StockBalance.exists({ product: id })) return true;
  if (await Bom.exists({ $or: [{ product: id }, { 'items.componentProduct': id }] })) return true;
  if (await PurchaseOrder.exists({ 'items.product': id })) return true;
  return Boolean(await ProductionOrder.exists({ product: id }));
}

const isId = (id) => mongoose.isValidObjectId(id);
const withUnit = (q) => q.populate('uom', 'code name decimalPlaces');
const validation = (res, errors) => fail(res, 400, 'VALIDATION_ERROR', 'Request body, query or path parameters are invalid', errors);
const notFound = (res) => fail(res, 404, 'NOT_FOUND', 'Product does not exist');

// GET /api/v1/products
exports.getProducts = asyncHandler(async (req, res) => {
  const { filter, sort, skip, limit, page, pageSize } = buildListQuery(req.query);
  const [rows, total] = await Promise.all([
    withUnit(Product.find(filter).sort(sort).skip(skip).limit(limit)).lean(),
    Product.countDocuments(filter),
  ]);
  const stocks = await stockMap(rows.map((r) => r._id));
  return ok(res, rows.map((r) => toProductDto(r, stockOf(stocks, r._id))), {
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  });
});

// GET /api/v1/products/:id
exports.getProduct = asyncHandler(async (req, res) => {
  if (!isId(req.params.id)) return notFound(res);
  const doc = await withUnit(Product.findById(req.params.id)).lean();
  if (!doc) return notFound(res);
  return ok(res, await detailDto(doc));
});

// POST /api/v1/products
exports.createProduct = asyncHandler(async (req, res) => {
  const { value, errors } = validateProductInput(req.body);
  if (errors.length) return validation(res, errors);
  if (!(await UnitOfMeasure.exists({ _id: value.uom }))) return validation(res, [{ field: 'uomId', message: 'Unit of measure does not exist' }]);
  try {
    const created = await Product.create(value);
    const doc = await withUnit(Product.findById(created._id)).lean();
    await audit(req, 'PRODUCT.CREATE', 'PRODUCT', created._id, { sku: created.sku });
    return ok(res, await detailDto(doc), { status: 201, message: 'Product created' });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, 'DUPLICATE_RESOURCE', 'SKU already exists', [{ field: 'sku', message: 'SKU already exists' }]);
    throw error;
  }
});

// PATCH /api/v1/products/:id   (the SKU is immutable)
exports.updateProduct = asyncHandler(async (req, res) => {
  if (!isId(req.params.id)) return notFound(res);
  const { value, errors } = validateProductInput(req.body, { partial: true });
  if (errors.length) return validation(res, errors);
  if (value.uom && !(await UnitOfMeasure.exists({ _id: value.uom }))) return validation(res, [{ field: 'uomId', message: 'Unit of measure does not exist' }]);
  const current = await Product.findById(req.params.id).lean();
  if (!current) return notFound(res);
  const changesLockedField = (value.productType && value.productType !== current.productType) || (value.uom && String(value.uom) !== String(current.uom));
  if (changesLockedField && (await isInUse(current._id))) return fail(res, 409, 'PRODUCT_IN_USE', 'Type and unit cannot change once the product is used');
  const doc = await withUnit(Product.findByIdAndUpdate(req.params.id, { $set: value }, { new: true })).lean();
  await audit(req, 'PRODUCT.UPDATE', 'PRODUCT', doc._id, { fields: Object.keys(value) });
  return ok(res, await detailDto(doc), { message: 'Product updated' });
});

// PATCH /api/v1/products/:id/status
exports.setProductStatus = asyncHandler(async (req, res) => {
  if (!isId(req.params.id)) return notFound(res);
  if (typeof req.body?.isActive !== 'boolean') return validation(res, [{ field: 'isActive', message: 'isActive must be true or false' }]);
  const doc = await withUnit(Product.findByIdAndUpdate(req.params.id, { $set: { isActive: req.body.isActive } }, { new: true })).lean();
  if (!doc) return notFound(res);
  await audit(req, 'PRODUCT.STATUS', 'PRODUCT', doc._id, { isActive: req.body.isActive });
  return ok(res, await detailDto(doc), { message: req.body.isActive ? 'Product activated' : 'Product deactivated' });
});
