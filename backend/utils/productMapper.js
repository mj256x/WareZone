// Pure helpers (no mongoose import) so they can be unit-tested without a database.

const PRODUCT_TYPES = ['RAW_MATERIAL', 'FINISHED_GOOD'];
const SORTABLE = new Set(['sku', 'name', 'productType', 'minStock', 'standardCost', 'isActive', 'createdAt', 'updatedAt']);

const num = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

function uomToDto(uom) {
  // Never let a missing/unpopulated unit crash the UI (the original bug: p.uom.code).
  if (uom && typeof uom === 'object' && uom.code) {
    return { id: String(uom._id ?? uom.id), code: uom.code, name: uom.name ?? uom.code, decimalPlaces: num(uom.decimalPlaces, 0) };
  }
  return { id: '', code: '-', name: 'No unit', decimalPlaces: 0 };
}

/** Converts a (lean, uom-populated) Mongo document to the Product shape in frontend/src/features/products/api.ts. */
function toProductDto(doc, stock) {
  // `stock` = summed StockBalance rows ({ onHand, reserved }); legacy fields are only a fallback.
  const onHand = stock ? num(stock.onHand, 0) : num(doc.onHand, num(doc.stockQuantity, 0));
  const reserved = stock ? num(stock.reserved, 0) : num(doc.reserved, 0);
  return {
    id: String(doc._id),
    sku: doc.sku,
    name: doc.name,
    description: doc.description ?? null,
    productType: PRODUCT_TYPES.includes(doc.productType) ? doc.productType : 'RAW_MATERIAL',
    uom: uomToDto(doc.uom),
    minStock: num(doc.minStock, 0),
    standardCost: typeof doc.standardCost === 'number' ? doc.standardCost : typeof doc.price === 'number' ? doc.price : null, // price = legacy field
    isActive: doc.isActive !== false,
    stock: { onHand, reserved, available: onHand - reserved },
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date(0).toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date(0).toISOString(),
  };
}

function toProductDetailDto(doc, stock, extra = {}) {
  return { ...toProductDto(doc, stock), stockByWarehouse: [], activeBom: null, isInUse: false, ...extra };
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Translates ?page&pageSize&sortBy&sortOrder&search&productType&isActive into a Mongo query. */
function buildListQuery(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize, 10) || 20));
  const sortBy = SORTABLE.has(query.sortBy) ? query.sortBy : 'sku';
  const direction = query.sortOrder === 'desc' ? -1 : 1;

  const filter = {};
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ sku: rx }, { name: rx }];
  }
  if (PRODUCT_TYPES.includes(query.productType)) filter.productType = query.productType;
  if (query.isActive === 'true') filter.isActive = { $ne: false };
  if (query.isActive === 'false') filter.isActive = false;

  return { filter, sort: { [sortBy]: direction, _id: 1 }, skip: (page - 1) * pageSize, limit: pageSize, page, pageSize };
}

/** Validates a create/update body. Returns { value, errors }. */
function validateProductInput(body = {}, { partial = false } = {}) {
  const errors = [];
  const value = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
  const req = (k) => !partial || has(k);

  if (!partial) {
    if (typeof body.sku !== 'string' || !body.sku.trim()) errors.push({ field: 'sku', message: 'SKU is required' });
    else if (body.sku.trim().length > 64) errors.push({ field: 'sku', message: 'SKU is too long (max 64)' });
    else value.sku = body.sku.trim();
  }
  if (req('name')) {
    if (typeof body.name !== 'string' || !body.name.trim()) errors.push({ field: 'name', message: 'Name is required' });
    else value.name = body.name.trim();
  }
  if (has('description')) value.description = body.description ? String(body.description) : null;
  if (req('productType')) {
    if (!PRODUCT_TYPES.includes(body.productType)) errors.push({ field: 'productType', message: 'Choose a valid product type' });
    else value.productType = body.productType;
  }
  if (req('uomId')) {
    if (typeof body.uomId !== 'string' || !/^[a-f\d]{24}$/i.test(body.uomId)) errors.push({ field: 'uomId', message: 'Choose a unit of measure' });
    else value.uom = body.uomId;
  }
  if (has('minStock')) {
    if (typeof body.minStock !== 'number' || !Number.isFinite(body.minStock) || body.minStock < 0) errors.push({ field: 'minStock', message: 'Minimum stock must be 0 or more' });
    else value.minStock = body.minStock;
  }
  if (has('standardCost')) {
    if (body.standardCost === null || body.standardCost === undefined) value.standardCost = null;
    else if (typeof body.standardCost !== 'number' || !Number.isFinite(body.standardCost) || body.standardCost < 0) errors.push({ field: 'standardCost', message: 'Standard cost must be 0 or more' });
    else value.standardCost = body.standardCost;
  }
  return { value, errors };
}

module.exports = { PRODUCT_TYPES, toProductDto, toProductDetailDto, uomToDto, buildListQuery, validateProductInput };
