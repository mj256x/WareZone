const express = require('express');
const router = express.Router();
const c = require('../controllers/productController');

router.route('/').get(c.getProducts).post(c.createProduct);
router.route('/:id').get(c.getProduct).patch(c.updateProduct);
router.patch('/:id/status', c.setProductStatus);

module.exports = router;
