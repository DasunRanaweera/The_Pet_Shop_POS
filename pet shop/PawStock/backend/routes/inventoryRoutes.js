const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  stockAdjustmentSchema,
  stockTransferSchema,
  createStockCountSchema,
} = require('../validators/inventoryPurchaseValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', authorizePermissions(PERMISSIONS.INVENTORY_READ), inventoryController.getInventoryOverview);
router.get('/batches', authorizePermissions(PERMISSIONS.INVENTORY_READ), inventoryController.listBatches);
router.get('/low-stock', authorizePermissions(PERMISSIONS.INVENTORY_READ), inventoryController.listLowStock);
router.get('/expiring', authorizePermissions(PERMISSIONS.INVENTORY_READ), inventoryController.getExpiryBuckets);
router.get('/expired', authorizePermissions(PERMISSIONS.INVENTORY_READ), inventoryController.getExpiryBuckets);
router.get('/movements', authorizePermissions(PERMISSIONS.INVENTORY_READ), inventoryController.listMovements);
router.get('/valuation', authorizePermissions(PERMISSIONS.INVENTORY_READ), inventoryController.getValuation);

router.post(
  '/adjustments',
  authorizePermissions(PERMISSIONS.INVENTORY_ADJUST),
  validate(stockAdjustmentSchema),
  inventoryController.createAdjustment
);
router.post(
  '/transfers',
  authorizePermissions(PERMISSIONS.INVENTORY_ADJUST),
  validate(stockTransferSchema),
  inventoryController.transferStock
);

router.get('/counts', authorizePermissions(PERMISSIONS.INVENTORY_COUNT), inventoryController.listStockCounts);
router.post(
  '/counts',
  authorizePermissions(PERMISSIONS.INVENTORY_COUNT),
  validate(createStockCountSchema),
  inventoryController.createStockCount
);
router.post(
  '/counts/:id/confirm',
  authorizePermissions(PERMISSIONS.INVENTORY_ADJUST),
  inventoryController.confirmStockCount
);

module.exports = router;
