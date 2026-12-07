const Counter = require('../models/Counter');

/** Atomic human-readable sequence numbers: PO-000001, MO-000001, ... */
async function nextSeq(key) {
  const doc = await Counter.findOneAndUpdate({ key }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return doc.seq;
}
async function nextNumber(key, prefix) {
  return `${prefix}-${String(await nextSeq(key)).padStart(6, '0')}`;
}
module.exports = { nextSeq, nextNumber };
