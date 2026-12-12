const User = require('../models/User');
const { ok, asyncHandler, notFound, invalid, conflict, oid, paging, pageMeta, searchRegex, iso } = require('../utils/http');
const { audit } = require('../services/audit');
const { hashPassword } = require('../utils/passwords');

const ROLES = [
  { code: 'ADMIN', name: 'Administrator', description: 'Full access, users and settings' },
  { code: 'INVENTORY_MANAGER', name: 'Inventory manager', description: 'Products, warehouses and stock' },
  { code: 'PROCUREMENT_OFFICER', name: 'Procurement officer', description: 'Suppliers, purchase orders and receiving' },
  { code: 'PRODUCTION_MANAGER', name: 'Production manager', description: 'BOMs and production orders' },
  { code: 'QUALITY_INSPECTOR', name: 'Quality inspector', description: 'Inspections and approvals' },
  { code: 'OPERATOR', name: 'Operator', description: 'Shop-floor work orders' },
];
const CODES = ROLES.map((r) => r.code);
const roleOf = (u) => (CODES.includes(String(u.role).toUpperCase()) ? String(u.role).toUpperCase() : 'OPERATOR');

// scrypt is built into Node, so no extra dependency is needed. Stored as "salt:hash".
const hash = hashPassword;

const dto = (u) => ({
  id: String(u._id), email: u.email, fullName: u.fullName ?? u.name ?? u.email, fullNameAlt: u.fullNameAlt ?? '', role: roleOf(u), roleName: ROLES.find((r) => r.code === roleOf(u)).name,
  isActive: u.isActive !== false, lastLoginAt: iso(u.lastLoginAt), createdAt: iso(u.createdAt), updatedAt: iso(u.updatedAt),
});

exports.ROLES = ROLES;
exports.hash = hash;

exports.roles = asyncHandler(async (req, res) => ok(res, ROLES));

exports.list = asyncHandler(async (req, res) => {
  const { page, pageSize, skip, sort } = paging(req.query, { createdAt: 'createdAt', fullName: 'fullName', email: 'email', role: 'role' });
  const filter = {};
  if (CODES.includes(req.query.role)) filter.role = new RegExp(`^${req.query.role}$`, 'i');
  if (req.query.isActive === 'true') filter.isActive = { $ne: false };
  if (req.query.isActive === 'false') filter.isActive = false;
  const rx = searchRegex(req.query.search);
  if (rx) filter.$or = [{ email: rx }, { fullName: rx }, { name: rx }];
  const [rows, total] = await Promise.all([User.find(filter).sort(sort).skip(skip).limit(pageSize).lean(), User.countDocuments(filter)]);
  return ok(res, rows.map(dto), { meta: pageMeta(page, pageSize, total) });
});

exports.get = asyncHandler(async (req, res) => {
  const u = await User.findById(oid(req.params.id, 'User')).lean();
  if (!u) throw notFound('User');
  return ok(res, dto(u));
});

function validate(b, partial) {
  const errors = [];
  const v = {};
  if (!partial || 'email' in b) { if (typeof b.email !== 'string' || !/^\S+@\S+\.\S+$/.test(b.email.trim())) errors.push({ field: 'email', message: 'Enter a valid email' }); else v.email = b.email.trim().toLowerCase(); }
  if (typeof b.fullNameAlt === 'string') v.fullNameAlt = b.fullNameAlt.trim().slice(0, 150);
  if (!partial || 'fullName' in b) { if (typeof b.fullName !== 'string' || !b.fullName.trim()) errors.push({ field: 'fullName', message: 'Full name is required' }); else v.fullName = b.fullName.trim(); }
  if (!partial || 'role' in b) { if (!CODES.includes(b.role)) errors.push({ field: 'role', message: 'Choose a role' }); else v.role = b.role; }
  if (!partial || 'password' in b) {
    if (partial && !b.password) { /* empty password on edit = keep the current one */ }
    else if (typeof b.password !== 'string' || b.password.length < 4) errors.push({ field: 'password', message: 'Password must be at least 4 characters' });
    else v.password = hash(b.password);
  }
  if (errors.length) throw invalid(errors);
  return v;
}

exports.create = asyncHandler(async (req, res) => {
  const v = validate(req.body ?? {}, false);
  try {
    const u = await User.create({ ...v, name: v.fullName });
    await audit(req, 'USER.CREATE', 'USER', u._id, { email: u.email, role: u.role });
    return ok(res, dto(u.toObject()), { status: 201, message: 'User created' });
  } catch (e) {
    if (e.code === 11000) throw conflict('DUPLICATE_RESOURCE', 'A user with this email already exists', [{ field: 'email', message: 'Already in use' }]);
    throw e;
  }
});

async function activeAdmins(excludeId) {
  return User.countDocuments({ _id: { $ne: excludeId }, isActive: { $ne: false }, role: /^admin$/i });
}

exports.update = asyncHandler(async (req, res) => {
  const current = await User.findById(oid(req.params.id, 'User'));
  if (!current) throw notFound('User');
  const v = validate(req.body ?? {}, true);
  if (v.role && v.role !== 'ADMIN' && roleOf(current) === 'ADMIN' && (await activeAdmins(current._id)) === 0) throw conflict('LAST_ADMIN', 'At least one active administrator is required');
  if (v.fullName) v.name = v.fullName;
  try {
    const u = await User.findByIdAndUpdate(current._id, { $set: v }, { new: true }).lean();
    await audit(req, 'USER.UPDATE', 'USER', u._id, { fields: Object.keys(v).filter((k) => k !== 'password'), passwordChanged: Boolean(v.password) });
    return ok(res, dto(u), { message: 'User updated' });
  } catch (e) {
    if (e.code === 11000) throw conflict('DUPLICATE_RESOURCE', 'A user with this email already exists');
    throw e;
  }
});

exports.setStatus = asyncHandler(async (req, res) => {
  if (typeof req.body?.isActive !== 'boolean') throw invalid([{ field: 'isActive', message: 'isActive must be true or false' }]);
  const current = await User.findById(oid(req.params.id, 'User'));
  if (!current) throw notFound('User');
  if (!req.body.isActive) {
    if (String(current._id) === String(req.user.id)) throw conflict('CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own account');
    if (roleOf(current) === 'ADMIN' && (await activeAdmins(current._id)) === 0) throw conflict('LAST_ADMIN', 'At least one active administrator is required');
  }
  const u = await User.findByIdAndUpdate(current._id, { $set: { isActive: req.body.isActive } }, { new: true }).lean();
  await audit(req, 'USER.STATUS', 'USER', u._id, { isActive: u.isActive });
  return ok(res, dto(u), { message: u.isActive ? 'User activated' : 'User deactivated' });
});
