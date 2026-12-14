const Brand = require('../models/Brand');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { recordAudit } = require('../services/auditService');
const { uploadImageBuffer, deleteCloudinaryImage } = require('../services/uploadService');

function toSlug(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const listBrands = asyncHandler(async (req, res) => {
  const search = (req.query.search || '').trim();
  const isActive = req.query.isActive;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));

  const filter = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { manufacturer: { $regex: search, $options: 'i' } },
      { country: { $regex: search, $options: 'i' } },
    ];
  }
  if (isActive === 'true' || isActive === 'false') {
    filter.isActive = isActive === 'true';
  }

  const [brands, total, productCounts] = await Promise.all([
    Brand.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Brand.countDocuments(filter),
    Product.aggregate([
      { $match: { isActive: true, brandId: { $ne: null } } },
      { $group: { _id: '$brandId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(productCounts.map((b) => [String(b._id), b.count]));
  const items = brands.map((b) => ({
    ...b,
    id: b._id,
    productCount: countMap.get(String(b._id)) || 0,
  }));

  return sendSuccess(res, {
    message: 'Brands retrieved',
    data: items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const createBrand = asyncHandler(async (req, res) => {
  const { name, manufacturer, country, description, logoUrl, isActive } = req.body;
  const slug = toSlug(name);

  const existing = await Brand.findOne({ $or: [{ name }, { slug }] });
  if (existing) {
    throw new ApiError(409, 'Brand with this name already exists');
  }

  const brand = await Brand.create({
    name,
    slug,
    manufacturer,
    country,
    description,
    logoUrl: logoUrl || '',
    isActive,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'BRAND_CREATED',
    entityType: 'Brand',
    entityId: brand._id,
    newValue: { name: brand.name },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Brand created successfully',
    data: brand,
  });
});

const updateBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) {
    throw new ApiError(404, 'Brand not found');
  }

  const { name, manufacturer, country, description, logoUrl, isActive } = req.body;
  if (name !== undefined && name !== brand.name) {
    const slug = toSlug(name);
    const conflict = await Brand.findOne({
      _id: { $ne: brand._id },
      $or: [{ name }, { slug }],
    });
    if (conflict) throw new ApiError(409, 'Brand name already exists');
    brand.name = name;
    brand.slug = slug;
  }
  if (manufacturer !== undefined) brand.manufacturer = manufacturer;
  if (country !== undefined) brand.country = country;
  if (description !== undefined) brand.description = description;
  if (logoUrl !== undefined) brand.logoUrl = logoUrl;
  if (isActive !== undefined) brand.isActive = isActive;

  await brand.save();

  return sendSuccess(res, {
    message: 'Brand updated successfully',
    data: brand,
  });
});

const uploadBrandLogo = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) {
    throw new ApiError(404, 'Brand not found');
  }
  if (!req.file) {
    throw new ApiError(400, 'Logo image file is required');
  }

  const uploaded = await uploadImageBuffer(req.file.buffer, 'pawstock/brands');
  if (brand.logoPublicId) {
    await deleteCloudinaryImage(brand.logoPublicId);
  }
  brand.logoUrl = uploaded.url;
  brand.logoPublicId = uploaded.publicId;
  await brand.save();

  return sendSuccess(res, {
    message: 'Brand logo uploaded successfully',
    data: brand,
  });
});

const deleteBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) {
    throw new ApiError(404, 'Brand not found');
  }

  const productRefs = await Product.countDocuments({ brandId: brand._id });
  if (productRefs > 0) {
    brand.isActive = false;
    await brand.save();
    return sendSuccess(res, {
      message: 'Brand is linked to existing products and was deactivated instead of deleted.',
      data: brand,
    });
  }

  if (brand.logoPublicId) {
    await deleteCloudinaryImage(brand.logoPublicId);
  }
  await brand.deleteOne();

  return sendSuccess(res, { message: 'Brand deleted successfully', data: null });
});

module.exports = {
  listBrands,
  createBrand,
  updateBrand,
  uploadBrandLogo,
  deleteBrand,
};
