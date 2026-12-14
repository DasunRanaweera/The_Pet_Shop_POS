const express = require('express');
const purchaseController = require('../controllers/purchaseController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { purchaseOrderSchema } = require('../validators/inventoryPurchaseValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', authorizePermissions(PERMISSIONS.PURCHASES_READ), purchaseController.listPurchaseOrders);
router.post(
  '/',
  authorizePermissions(PERMISSIONS.PURCHASES_WRITE),
  validate(purchaseOrderSchema),
  purchaseController.createPurchaseOrder
);
router.get('/:id', authorizePermissions(PERMISSIONS.PURCHASES_READ), purchaseController.getPurchaseOrderById);
router.put(
  '/:id',
  authorizePermissions(PERMISSIONS.PURCHASES_WRITE),
  validate(purchaseOrderSchema.partial()),
  purchaseController.updateDraftPurchaseOrder
);
router.post(
  '/:id/submit',
  authorizePermissions(PERMISSIONS.PURCHASES_WRITE),
  purchaseController.submitPurchaseOrder
);
router.post(
  '/:id/approve',
  authorizePermissions(PERMISSIONS.PURCHASES_APPROVE),
  purchaseController.approvePurchaseOrder
);
router.post(
  '/:id/cancel',
  authorizePermissions(PERMISSIONS.PURCHASES_WRITE),
  purchaseController.cancelPurchaseOrder
);

module.exports = router;
