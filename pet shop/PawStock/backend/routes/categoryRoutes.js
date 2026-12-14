const express = require('express');
const categoryController = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const { authorizePermissions } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  createCategorySchema,
  updateCategorySchema,
} = require('../validators/productValidator');
const { PERMISSIONS } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', authorizePermissions(PERMISSIONS.PRODUCTS_READ), categoryController.listCategories);
router.post(
  '/',
  authorizePermissions(PERMISSIONS.CATEGORIES_MANAGE),
  validate(createCategorySchema),
  categoryController.createCategory
);
router.put(
  '/:id',
  authorizePermissions(PERMISSIONS.CATEGORIES_MANAGE),
  validate(updateCategorySchema),
  categoryController.updateCategory
);
router.delete(
  '/:id',
  authorizePermissions(PERMISSIONS.CATEGORIES_MANAGE),
  categoryController.deleteCategory
);

module.exports = router;
