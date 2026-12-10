const express = require('express');
const router = express.Router();
const m = require('../controllers/masterDataController');
const r = require('../controllers/reportsController');
const w = require('../controllers/warehouseController');
const i = require('../controllers/inventoryController');
const s = require('../controllers/supplierController');
const po = require('../controllers/purchaseOrderController');
const b = require('../controllers/bomController');
const p = require('../controllers/productionController');
const wo = require('../controllers/workOrderController');
const q = require('../controllers/qualityController');
const u = require('../controllers/userController');
const a = require('../controllers/auditController');

// master data + dashboard + reports
router.route('/settings').get(m.getSettings).patch(m.updateSettings);
router.route('/units-of-measure').get(m.listUnits).post(m.createUnit);
router.get('/dashboard/summary', r.dashboard);
router.get('/reports/inventory', r.inventory);
router.get('/reports/production', r.production);
router.get('/reports/procurement', r.procurement);

// warehouses + inventory
router.route('/warehouses').get(w.list).post(w.create);
router.route('/warehouses/:id').get(w.get).patch(w.update);
router.get('/inventory/balances', i.balances);
router.get('/inventory/movements', i.movements);
router.get('/inventory/low-stock', i.lowStock);
router.post('/inventory/adjustments', i.createAdjustment);

// procurement
router.route('/suppliers').get(s.list).post(s.create);
router.route('/suppliers/:id').get(s.get).patch(s.update);
router.route('/purchase-orders').get(po.list).post(po.create);
router.route('/purchase-orders/:id').get(po.get).patch(po.update);
router.post('/purchase-orders/:id/submit', po.submit);
router.post('/purchase-orders/:id/cancel', po.cancel);
router.route('/purchase-orders/:id/receipts').get(po.receipts).post(po.receive);

// manufacturing
router.route('/boms').get(b.list).post(b.create);
router.route('/boms/:id').get(b.get).patch(b.update);
router.post('/boms/:id/activate', b.activate);
router.post('/boms/:id/new-version', b.newVersion);
router.get('/boms/:id/requirements', b.requirements);
router.route('/production-orders').get(p.list).post(p.create);
router.get('/production-orders/:id', p.get);
router.post('/production-orders/:id/plan', p.plan);
router.post('/production-orders/:id/check-materials', p.checkMaterials);
router.post('/production-orders/:id/release', p.release);
router.post('/production-orders/:id/start', p.start);
router.post('/production-orders/:id/issue-materials', p.issueMaterials);
router.post('/production-orders/:id/complete', p.complete);
router.post('/production-orders/:id/cancel', p.cancel);
router.get('/work-orders', wo.list);
router.get('/work-orders/:id', wo.get);
router.post('/work-orders/:id/start', wo.start);
router.post('/work-orders/:id/complete', wo.complete);

// quality
router.route('/quality-checks').get(q.list).post(q.create);
router.get('/quality-checks/:id', q.get);
router.post('/quality-checks/:id/approve', q.approve);
router.post('/quality-checks/:id/reject', q.reject);

// administration
router.get('/roles', u.roles);
router.route('/users').get(u.list).post(u.create);
router.route('/users/:id').get(u.get).patch(u.update);
router.patch('/users/:id/status', u.setStatus);
router.get('/audit-logs', a.list);

module.exports = router;
