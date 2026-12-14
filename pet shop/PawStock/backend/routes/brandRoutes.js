const express = require('express');
const brandController = require('../controllers/brandController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { upload } = require('../middleware/uploadMiddleware');
const { createBrandSchema, updateBrandSchema } = require('../validators/productValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', authorizePermissions(PERMISSIONS.PRODUCTS_READ), brandController.listBrands);
router.post(
  '/',
  authorizePermissions(PERMISSIONS.BRANDS_MANAGE),
  validate(createBrandSchema),
  brandController.createBrand
);
router.put(
  '/:id',
  authorizePermissions(PERMISSIONS.BRANDS_MANAGE),
  validate(updateBrandSchema),
  brandController.updateBrand
);
router.post(
  '/:id/logo',
  authorizePermissions(PERMISSIONS.BRANDS_MANAGE),
  upload.single('logo'),
  brandController.uploadBrandLogo
);
router.delete(
  '/:id',
  authorizePermissions(PERMISSIONS.BRANDS_MANAGE),
  brandController.deleteBrand
);

module.exports = router;
