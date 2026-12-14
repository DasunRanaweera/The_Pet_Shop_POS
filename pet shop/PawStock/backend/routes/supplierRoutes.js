const express = require('express');
const supplierController = require('../controllers/supplierController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  supplierSchema,
  updateSupplierSchema,
  supplierPaymentSchema,
} = require('../validators/inventoryPurchaseValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get(
  '/invoices',
  authorizePermissions(PERMISSIONS.SUPPLIERS_READ),
  supplierController.listSupplierInvoices
);
router.get('/', authorizePermissions(PERMISSIONS.SUPPLIERS_READ), supplierController.listSuppliers);
router.post(
  '/',
  authorizePermissions(PERMISSIONS.SUPPLIERS_WRITE),
  validate(supplierSchema),
  supplierController.createSupplier
);
router.get('/:id', authorizePermissions(PERMISSIONS.SUPPLIERS_READ), supplierController.getSupplierById);
router.put(
  '/:id',
  authorizePermissions(PERMISSIONS.SUPPLIERS_WRITE),
  validate(updateSupplierSchema),
  supplierController.updateSupplier
);
router.post(
  '/:id/payments',
  authorizePermissions(PERMISSIONS.PAYMENTS_WRITE),
  validate(supplierPaymentSchema),
  supplierController.recordSupplierPayment
);

module.exports = router;
