const Warehouse = require('../models/Warehouse');
const StockBalance = require('../models/StockBalance');
const { ok, asyncHandler, notFound, invalid, conflict, oid, iso } = require('../utils/http');
const { audit } = require('../services/audit');

const dto = (w) => ({ id: String(w._id), code: w.code, name: w.name, address: w.address ?? null, isDefault: Boolean(w.isDefault), isActive: w.isActive !== false, createdAt: iso(w.createdAt) });

function validate(body, partial) {
  const errors = [];
  const v = {};
  if (!partial || 'code' in body) {
    if (typeof body.code !== 'string' || !body.code.trim()) errors.push({ field: 'code', message: 'Code is required' });
    else v.code = body.code.trim().toUpperCase();
  }
  if (!partial || 'name' in body) {
    if (typeof body.name !== 'string' || !body.name.trim()) errors.push({ field: 'name', message: 'Name is required' });
    else v.name = body.name.trim();
  }
  if ('address' in body) v.address = body.address ? String(body.address) : null;
  if ('isDefault' in body) v.isDefault = Boolean(body.isDefault);
  if ('isActive' in body) v.isActive = Boolean(body.isActive);
  if (errors.length) throw invalid(errors);
  return v;
}

exports.list = asyncHandler(async (req, res) => ok(res, (await Warehouse.find().sort({ code: 1 }).lean()).map(dto)));

exports.get = asyncHandler(async (req, res) => {
  const w = await Warehouse.findById(oid(req.params.id, 'Warehouse')).lean();
  if (!w) throw notFound('Warehouse');
  return ok(res, dto(w));
});

exports.create = asyncHandler(async (req, res) => {
  const v = validate(req.body ?? {}, false);
  if (!(await Warehouse.exists({ isDefault: true }))) v.isDefault = true;
  if (v.isDefault) await Warehouse.updateMany({}, { $set: { isDefault: false } });
  try {
    const w = await Warehouse.create(v);
    await audit(req, 'WAREHOUSE.CREATE', 'WAREHOUSE', w._id, { code: w.code });
    return ok(res, dto(w.toObject()), { status: 201, message: 'Warehouse created' });
  } catch (e) {
    if (e.code === 11000) throw conflict('DUPLICATE_RESOURCE', 'Warehouse code already exists');
    throw e;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const current = await Warehouse.findById(oid(req.params.id, 'Warehouse'));
  if (!current) throw notFound('Warehouse');
  const v = validate(req.body ?? {}, true);
  if (v.isActive === false) {
    if (current.isDefault) throw conflict('WAREHOUSE_IN_USE', 'The default warehouse cannot be deactivated');
    if (await StockBalance.exists({ warehouse: current._id, onHand: { $gt: 0 } })) throw conflict('WAREHOUSE_IN_USE', 'A warehouse that holds stock cannot be deactivated');
  }
  if (v.isDefault === false && current.isDefault) throw conflict('WAREHOUSE_IN_USE', 'Choose another default warehouse instead');
  if (v.isDefault) { await Warehouse.updateMany({ _id: { $ne: current._id } }, { $set: { isDefault: false } }); v.isActive = true; }
  try {
    const w = await Warehouse.findByIdAndUpdate(current._id, { $set: v }, { new: true }).lean();
    await audit(req, 'WAREHOUSE.UPDATE', 'WAREHOUSE', w._id, { fields: Object.keys(v) });
    return ok(res, dto(w), { message: 'Warehouse updated' });
  } catch (e) {
    if (e.code === 11000) throw conflict('DUPLICATE_RESOURCE', 'Warehouse code already exists');
    throw e;
  }
});
