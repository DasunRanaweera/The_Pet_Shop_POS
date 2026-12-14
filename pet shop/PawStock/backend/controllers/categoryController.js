const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { recordAudit } = require('../services/auditService');

function toSlug(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const listCategories = asyncHandler(async (req, res) => {
  const search = (req.query.search || '').trim();
  const isActive = req.query.isActive;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));

  const filter = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }
  if (isActive === 'true' || isActive === 'false') {
    filter.isActive = isActive === 'true';
  }

  const [categories, total, productCounts] = await Promise.all([
    Category.find(filter)
      .populate('parentCategoryId', 'name slug')
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Category.countDocuments(filter),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(productCounts.map((c) => [String(c._id), c.count]));
  const items = categories.map((c) => ({
    ...c,
    id: c._id,
    productCount: countMap.get(String(c._id)) || 0,
  }));

  return sendSuccess(res, {
    message: 'Categories retrieved',
    data: items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description, parentCategoryId, isActive } = req.body;
  const slug = toSlug(name);

  const existing = await Category.findOne({ $or: [{ name }, { slug }] });
  if (existing) {
    throw new ApiError(409, 'Category with this name already exists');
  }

  if (parentCategoryId) {
    const parent = await Category.findById(parentCategoryId);
    if (!parent) throw new ApiError(404, 'Parent category not found');
  }

  const category = await Category.create({
    name,
    slug,
    description,
    parentCategoryId: parentCategoryId || null,
    isActive,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'CATEGORY_CREATED',
    entityType: 'Category',
    entityId: category._id,
    newValue: { name: category.name, slug: category.slug },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created successfully',
    data: category,
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const prev = category.toObject();
  const { name, description, parentCategoryId, isActive } = req.body;

  if (name !== undefined && name !== category.name) {
    const slug = toSlug(name);
    const conflict = await Category.findOne({
      _id: { $ne: category._id },
      $or: [{ name }, { slug }],
    });
    if (conflict) throw new ApiError(409, 'Category name already exists');
    category.name = name;
    category.slug = slug;
  }
  if (description !== undefined) category.description = description;
  if (parentCategoryId !== undefined) {
    if (parentCategoryId && String(parentCategoryId) === String(category._id)) {
      throw new ApiError(400, 'Category cannot be its own parent');
    }
    category.parentCategoryId = parentCategoryId || null;
  }
  if (isActive !== undefined) category.isActive = isActive;

  await category.save();

  await recordAudit({
    userId: req.user._id,
    action: 'CATEGORY_UPDATED',
    entityType: 'Category',
    entityId: category._id,
    previousValue: { name: prev.name, isActive: prev.isActive },
    newValue: { name: category.name, isActive: category.isActive },
    req,
  });

  return sendSuccess(res, {
    message: 'Category updated successfully',
    data: category,
  });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const [productRefs, childRefs] = await Promise.all([
    Product.countDocuments({ categoryId: category._id }),
    Category.countDocuments({ parentCategoryId: category._id }),
  ]);

  if (productRefs > 0) {
    throw new ApiError(
      400,
      `Cannot delete category referenced by ${productRefs} product(s). Reassign products or deactivate the category instead.`
    );
  }
  if (childRefs > 0) {
    throw new ApiError(400, 'Cannot delete category that has child subcategories.');
  }

  await category.deleteOne();

  await recordAudit({
    userId: req.user._id,
    action: 'CATEGORY_DELETED',
    entityType: 'Category',
    entityId: category._id,
    previousValue: { name: category.name },
    req,
  });

  return sendSuccess(res, { message: 'Category deleted successfully', data: null });
});

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
