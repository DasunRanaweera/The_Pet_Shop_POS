const express = require('express');
const barcodeController = require('../controllers/barcodeController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  generateBarcodeSchema,
  generateSkuSchema,
  labelRequestSchema,
} = require('../validators/productValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get(
  '/lookup/:code',
  authorizePermissions(PERMISSIONS.PRODUCTS_READ),
  barcodeController.lookupBarcode
);
router.post(
  '/generate',
  authorizePermissions(PERMISSIONS.BARCODE_MANAGE),
  validate(generateBarcodeSchema),
  barcodeController.generateBarcode
);
router.post(
  '/generate-sku',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  validate(generateSkuSchema),
  barcodeController.generateSku
);
router.post(
  '/labels',
  authorizePermissions(PERMISSIONS.BARCODE_MANAGE),
  validate(labelRequestSchema),
  barcodeController.getLabelData
);

module.exports = router;
