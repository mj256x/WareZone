const UnitOfMeasure = require('../models/UnitOfMeasure');
const Settings = require('../models/Settings');
const { ok, fail, asyncHandler } = require('../utils/http');

const unitDto = (u) => ({ id: String(u._id), code: u.code, name: u.name, decimalPlaces: u.decimalPlaces ?? 0, isActive: u.isActive !== false });

exports.settingsDto = (s) => ({
  companyName: s.companyName,
  currencyCode: s.currencyCode,
  timezone: s.timezone,
  updatedAt: new Date(s.updatedAt ?? Date.now()).toISOString(),
});

const loadSettings = () => Settings.findOneAndUpdate({ key: 'default' }, { $setOnInsert: { key: 'default' } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
exports.loadSettings = loadSettings;

// GET /api/v1/settings
exports.getSettings = asyncHandler(async (req, res) => ok(res, exports.settingsDto(await loadSettings())));

// PATCH /api/v1/settings
exports.updateSettings = asyncHandler(async (req, res) => {
  const { companyName, currencyCode, timezone } = req.body ?? {};
  const errors = [];
  const set = {};
  if (companyName !== undefined) (typeof companyName === 'string' && companyName.trim()) ? (set.companyName = companyName.trim()) : errors.push({ field: 'companyName', message: 'Company name is required' });
  if (currencyCode !== undefined) (typeof currencyCode === 'string' && /^[A-Za-z]{3}$/.test(currencyCode)) ? (set.currencyCode = currencyCode.toUpperCase()) : errors.push({ field: 'currencyCode', message: 'Use a 3-letter ISO currency code' });
  if (timezone !== undefined) (typeof timezone === 'string' && timezone.trim()) ? (set.timezone = timezone.trim()) : errors.push({ field: 'timezone', message: 'Time zone is required' });
  if (errors.length) return fail(res, 400, 'VALIDATION_ERROR', 'Request body, query or path parameters are invalid', errors);
  await loadSettings();
  const doc = await Settings.findOneAndUpdate({ key: 'default' }, { $set: set }, { new: true }).lean();
  return ok(res, exports.settingsDto(doc), { message: 'Settings updated' });
});

// GET /api/v1/units-of-measure
exports.listUnits = asyncHandler(async (req, res) => ok(res, (await UnitOfMeasure.find().sort({ code: 1 }).lean()).map(unitDto)));

// POST /api/v1/units-of-measure
exports.createUnit = asyncHandler(async (req, res) => {
  const { code, name, decimalPlaces = 0 } = req.body ?? {};
  const errors = [];
  if (typeof code !== 'string' || !code.trim()) errors.push({ field: 'code', message: 'Code is required' });
  if (typeof name !== 'string' || !name.trim()) errors.push({ field: 'name', message: 'Name is required' });
  if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 6) errors.push({ field: 'decimalPlaces', message: 'Decimal places must be 0-6' });
  if (errors.length) return fail(res, 400, 'VALIDATION_ERROR', 'Request body, query or path parameters are invalid', errors);
  try {
    const unit = await UnitOfMeasure.create({ code, name, decimalPlaces });
    return ok(res, unitDto(unit.toObject()), { status: 201, message: 'Unit created' });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, 'DUPLICATE_RESOURCE', 'Unit code already exists');
    throw error;
  }
});
