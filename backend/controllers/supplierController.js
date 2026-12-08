const Supplier = require('../models/Supplier');
const PurchaseOrder = require('../models/PurchaseOrder');
const { ok, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, searchRegex, iso } = require('../utils/http');
const { nextNumber } = require('../services/numbers');
const { audit } = require('../services/audit');

const OPEN = ['SUBMITTED', 'PARTIALLY_RECEIVED'];
const dto = (s, open = 0) => ({
  id: String(s._id), code: s.code, name: s.name, contactName: s.contactName ?? null, email: s.email ?? null, phone: s.phone ?? null,
  address: s.address ?? null, taxNumber: s.taxNumber ?? null, paymentTerms: s.paymentTerms ?? null, notes: s.notes ?? null,
  isActive: s.isActive !== false, openPurchaseOrders: open, createdAt: iso(s.createdAt), updatedAt: iso(s.updatedAt),
});
const openCounts = async (ids) => {
  const rows = await PurchaseOrder.aggregate([{ $match: { supplier: { $in: ids }, status: { $in: OPEN } } }, { $group: { _id: '$supplier', n: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.n]));
};

const TEXT = ['contactName', 'email', 'phone', 'address', 'taxNumber', 'paymentTerms', 'notes'];
function validate(body, partial) {
  const errors = [];
  const v = {};
  if (!partial || 'name' in body) {
    if (typeof body.name !== 'string' || !body.name.trim()) errors.push({ field: 'name', message: 'Name is required' });
    else v.name = body.name.trim();
  }
  if ('code' in body && body.code) v.code = String(body.code).trim().toUpperCase();
  for (const k of TEXT) if (k in body) v[k] = body[k] ? String(body[k]).trim() : null;
  if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) errors.push({ field: 'email', message: 'Enter a valid email address' });
  if ('isActive' in body) v.isActive = Boolean(body.isActive);
  if (errors.length) throw invalid(errors);
  return v;
}

exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { name: 'name', code: 'code', createdAt: 'createdAt' }, { sortBy: 'name', sortOrder: 'asc', pageSize: 20 });
  const filter = {};
  const rx = searchRegex(req.query.search);
  if (rx) filter.$or = [{ code: rx }, { name: rx }, { contactName: rx }, { email: rx }];
  if (req.query.isActive === 'true') filter.isActive = { $ne: false };
  if (req.query.isActive === 'false') filter.isActive = false;
  const [rows, total] = await Promise.all([Supplier.find(filter).sort(sort).skip(skip).limit(pageSize).lean(), Supplier.countDocuments(filter)]);
  const counts = await openCounts(rows.map((r) => r._id));
  return ok(res, rows.map((s) => dto(s, counts.get(String(s._id)) ?? 0)), { meta: pageMeta(page, pageSize, total) });
});

exports.get = asyncHandler(async (req, res) => {
  const s = await Supplier.findById(oid(req.params.id, 'Supplier')).lean();
  if (!s) throw notFound('Supplier');
  return ok(res, dto(s, (await openCounts([s._id])).get(String(s._id)) ?? 0));
});

exports.create = asyncHandler(async (req, res) => {
  const v = validate(req.body ?? {}, false);
  if (!v.code) v.code = await nextNumber('supplier', 'SUP');
  try {
    const s = await Supplier.create(v);
    await audit(req, 'SUPPLIER.CREATE', 'SUPPLIER', s._id, { code: s.code });
    return ok(res, dto(s.toObject()), { status: 201, message: 'Supplier created' });
  } catch (e) {
    if (e.code === 11000) throw conflict('DUPLICATE_RESOURCE', 'Supplier code already exists', [{ field: 'code', message: 'Supplier code already exists' }]);
    throw e;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const v = validate(req.body ?? {}, true);
  delete v.code; // codes are immutable once created
  const s = await Supplier.findByIdAndUpdate(oid(req.params.id, 'Supplier'), { $set: v }, { new: true }).lean();
  if (!s) throw notFound('Supplier');
  await audit(req, 'SUPPLIER.UPDATE', 'SUPPLIER', s._id, { fields: Object.keys(v) });
  return ok(res, dto(s, (await openCounts([s._id])).get(String(s._id)) ?? 0), { message: 'Supplier updated' });
});
