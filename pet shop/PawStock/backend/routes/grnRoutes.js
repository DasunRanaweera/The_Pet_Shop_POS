const express = require('express');
const grnController = require('../controllers/grnController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { createGrnSchema } = require('../validators/inventoryPurchaseValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', authorizePermissions(PERMISSIONS.GRN_MANAGE), grnController.listGrns);
router.post(
  '/',
  authorizePermissions(PERMISSIONS.GRN_MANAGE),
  validate(createGrnSchema),
  grnController.createGrn
);
router.get('/:id', authorizePermissions(PERMISSIONS.GRN_MANAGE), grnController.getGrnById);
router.post('/:id/confirm', authorizePermissions(PERMISSIONS.GRN_MANAGE), grnController.confirmGrn);

module.exports = router;
