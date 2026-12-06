const UnitOfMeasure = require('../models/UnitOfMeasure');
const Product = require('../models/Product');
const Settings = require('../models/Settings');
const Warehouse = require('../models/Warehouse');
const StockBalance = require('../models/StockBalance');
const User = require('../models/User');
const { hashPassword } = require('./passwords');

const DEFAULT_UNITS = [
  { code: 'PCS', name: 'Piece', decimalPlaces: 0 },
  { code: 'SET', name: 'Set', decimalPlaces: 0 },
  { code: 'BOX', name: 'Box', decimalPlaces: 0 },
  { code: 'KG', name: 'Kilogram', decimalPlaces: 3 },
  { code: 'M', name: 'Meter', decimalPlaces: 3 },
  { code: 'M2', name: 'Square meter', decimalPlaces: 3 },
  { code: 'L', name: 'Liter', decimalPlaces: 3 },
];

/**
 * Runs once after the DB connects. Idempotent:
 *  1. makes sure default units + settings exist
 *  2. upgrades products saved by the first version (price/stockQuantity/category, no unit)
 *     so they match the shape the frontend needs.
 */
async function bootstrap() {
  await Promise.all(DEFAULT_UNITS.map((u) => UnitOfMeasure.updateOne({ code: u.code }, { $setOnInsert: u }, { upsert: true })));
  await Settings.updateOne({ key: 'default' }, { $setOnInsert: { key: 'default' } }, { upsert: true });

  // Default warehouse. Optionally seed the first administrator from environment variables.
  if (!(await Warehouse.exists({}))) await Warehouse.create({ code: 'MAIN', name: 'Main warehouse', isDefault: true });
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    await User.updateOne(
      { email },
      { $setOnInsert: { email, fullName: process.env.ADMIN_NAME || 'System Administrator', name: process.env.ADMIN_NAME || 'System Administrator', role: 'ADMIN', password: hashPassword(process.env.ADMIN_PASSWORD), isActive: true } },
      { upsert: true },
    );
  }

  const pcs = await UnitOfMeasure.findOne({ code: 'PCS' }).lean();
  const legacy = await Product.find({ $or: [{ uom: null }, { productType: { $exists: false } }, { onHand: { $exists: false } }] }).lean();
  for (const p of legacy) {
    await Product.collection.updateOne({ _id: p._id }, { $set: {
      uom: p.uom ?? pcs._id,
      productType: p.productType ?? 'RAW_MATERIAL',
      onHand: typeof p.onHand === 'number' ? p.onHand : (p.stockQuantity ?? 0),
      reserved: p.reserved ?? 0,
      minStock: p.minStock ?? 0,
      standardCost: p.standardCost ?? p.price ?? null,
      isActive: p.isActive ?? true,
    } });
  }
  // Stock used to live on the product itself; move it into the default warehouse once.
  const main = await Warehouse.findOne({ isDefault: true });
  const holders = await Product.find({ $or: [{ onHand: { $gt: 0 } }, { stockQuantity: { $gt: 0 } }] }).lean();
  for (const p of holders) {
    const qty = p.onHand > 0 ? p.onHand : p.stockQuantity;
    if (await StockBalance.exists({ product: p._id })) continue;
    await StockBalance.create({ product: p._id, warehouse: main._id, onHand: qty, reserved: 0 });
  }
  if (holders.length) await Product.collection.updateMany({ _id: { $in: holders.map((h) => h._id) } }, { $set: { onHand: 0, stockQuantity: 0 } });
  if (legacy.length) console.log(`Bootstrap: upgraded ${legacy.length} legacy product(s)`);
}

module.exports = bootstrap;
