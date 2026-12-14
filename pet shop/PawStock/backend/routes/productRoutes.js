const express = require('express');
const productController = require('../controllers/productController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { upload } = require('../middleware/uploadMiddleware');
const {
  createProductSchema,
  updateProductSchema,
  variantInputSchema,
  updateVariantSchema,
} = require('../validators/productValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', authorizePermissions(PERMISSIONS.PRODUCTS_READ), productController.listProducts);
router.get(
  '/variants',
  authorizePermissions(PERMISSIONS.PRODUCTS_READ),
  productController.listVariants
);
router.get(
  '/barcode/:barcode',
  authorizePermissions(PERMISSIONS.PRODUCTS_READ),
  productController.getByBarcode
);

router.post(
  '/',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  validate(createProductSchema),
  productController.createProduct
);
router.get('/:id', authorizePermissions(PERMISSIONS.PRODUCTS_READ), productController.getProductById);
router.put(
  '/:id',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  validate(updateProductSchema),
  productController.updateProduct
);
router.delete(
  '/:id',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  productController.archiveOrDeleteProduct
);

// Images
router.post(
  '/:id/image',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  upload.single('image'),
  productController.uploadProductImage
);
router.delete(
  '/:id/image',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  productController.removeProductImage
);

// Variants
router.post(
  '/:id/variants',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  validate(variantInputSchema),
  productController.addVariant
);
router.put(
  '/variants/:variantId',
  authorizePermissions(PERMISSIONS.PRODUCTS_WRITE),
  validate(updateVariantSchema),
  productController.updateVariant
);

module.exports = router;
