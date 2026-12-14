const mongoose = require('mongoose');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const StockMovement = require('../models/StockMovement');
const Sale = require('../models/Sale');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { toMinorUnits, fromMinorUnits } = require('../utils/constants');
const { normalizeBarcode, lookupVariantByBarcode } = require('../services/barcodeService');
const { recordAudit } = require('../services/auditService');
const { uploadImageBuffer, deleteCloudinaryImage } = require('../services/uploadService');

function toSlug(text) {
  const base = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `product-${Date.now()}`;
}

function serializeVariant(v) {
  return {
    id: v._id,
    _id: v._id,
    productId: v.productId,
    variantName: v.variantName,
    sizeOrWeight: v.sizeOrWeight,
    sku: v.sku,
    barcode: v.barcode || '',
    barcodeType: v.barcodeType,
    costPriceLkr: fromMinorUnits(v.costPriceMinor),
    sellingPriceLkr: fromMinorUnits(v.sellingPriceMinor),
    wholesalePriceLkr: fromMinorUnits(v.wholesalePriceMinor),
    costPriceMinor: v.costPriceMinor,
    sellingPriceMinor: v.sellingPriceMinor,
    wholesalePriceMinor: v.wholesalePriceMinor,
    reorderLevel: v.reorderLevel,
    cachedStockQty: v.cachedStockQty,
    hasExpiry: v.hasExpiry,
    isActive: v.isActive,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

const listProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
  const search = (req.query.search || '').trim();
  const categoryId = req.query.categoryId;
  const brandId = req.query.brandId;
  const petType = req.query.petType;
  const stockStatus = req.query.stockStatus; // in_stock | low_stock | out_of_stock
  const isActive = req.query.isActive;
  const sortBy = req.query.sortBy || 'createdAt';
  const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

  const productFilter = {};
  if (categoryId) productFilter.categoryId = categoryId;
  if (brandId) productFilter.brandId = brandId;
  if (petType) productFilter.petType = petType;
  if (isActive === 'true' || isActive === 'false') {
    productFilter.isActive = isActive === 'true';
  }

  if (search) {
    const matchingVariants = await ProductVariant.find({
      $or: [
        { sku: { $regex: search, $options: 'i' } },
        { barcode: { $regex: search, $options: 'i' } },
        { variantName: { $regex: search, $options: 'i' } },
      ],
    })
      .select('productId')
      .lean();
    const variantProductIds = matchingVariants.map((v) => v.productId);

    productFilter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { manufacturer: { $regex: search, $options: 'i' } },
      ...(variantProductIds.length > 0 ? [{ _id: { $in: variantProductIds } }] : []),
    ];
  }

  if (stockStatus) {
    let variantStockQuery = {};
    if (stockStatus === 'out_of_stock') {
      variantStockQuery = { cachedStockQty: 0 };
    } else if (stockStatus === 'low_stock') {
      variantStockQuery = { $expr: { $and: [{ $gt: ['$cachedStockQty', 0] }, { $lte: ['$cachedStockQty', '$reorderLevel'] }] } };
    } else if (stockStatus === 'in_stock') {
      variantStockQuery = { cachedStockQty: { $gt: 0 } };
    }
    const matchingVariantIds = await ProductVariant.find(variantStockQuery)
      .distinct('productId');
    productFilter._id = productFilter._id
      ? { $in: matchingVariantIds }
      : { $in: matchingVariantIds };
  }

  const sortField = ['name', 'createdAt', 'petType'].includes(sortBy) ? sortBy : 'createdAt';

  const [products, total] = await Promise.all([
    Product.find(productFilter)
      .populate('categoryId', 'name slug')
      .populate('brandId', 'name slug')
      .populate('defaultSupplierId', 'name code')
      .sort({ [sortField]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(productFilter),
  ]);

  const productIds = products.map((p) => p._id);
  const variants = await ProductVariant.find({ productId: { $in: productIds } })
    .sort({ createdAt: 1 })
    .lean();

  const variantMap = new Map();
  for (const v of variants) {
    const key = String(v.productId);
    if (!variantMap.has(key)) variantMap.set(key, []);
    variantMap.get(key).push(serializeVariant(v));
  }

  const items = products.map((p) => {
    const pVariants = variantMap.get(String(p._id)) || [];
    const totalStockQty = pVariants.reduce((sum, v) => sum + (v.cachedStockQty || 0), 0);
    return {
      ...p,
      id: p._id,
      variants: pVariants,
      variantCount: pVariants.length,
      totalStockQty,
    };
  });

  return sendSuccess(res, {
    message: 'Products retrieved',
    data: items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('categoryId', 'name slug')
    .populate('brandId', 'name slug')
    .populate('defaultSupplierId', 'name code phone')
    .lean();

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const variants = await ProductVariant.find({ productId: product._id }).sort({ createdAt: 1 }).lean();

  return sendSuccess(res, {
    message: 'Product details retrieved',
    data: {
      ...product,
      id: product._id,
      variants: variants.map(serializeVariant),
    },
  });
});

const createProduct = asyncHandler(async (req, res) => {
  const payload = req.body;

  const category = await Category.findById(payload.categoryId);
  if (!category) throw new ApiError(404, 'Selected category not found');

  if (payload.brandId) {
    const brand = await Brand.findById(payload.brandId);
    if (!brand) throw new ApiError(404, 'Selected brand not found');
  }

  // Validate no duplicate SKUs or barcodes within the submitted variants
  const skus = new Set();
  const barcodes = new Set();
  for (const v of payload.variants) {
    const skuUpper = v.sku.trim().toUpperCase();
    if (skus.has(skuUpper)) {
      throw new ApiError(400, `Duplicate SKU in request: ${skuUpper}`);
    }
    skus.add(skuUpper);

    const normalizedBarcode = normalizeBarcode(v.barcode);
    if (normalizedBarcode) {
      if (barcodes.has(normalizedBarcode)) {
        throw new ApiError(400, `Duplicate barcode in request: ${normalizedBarcode}`);
      }
      barcodes.add(normalizedBarcode);
    }
  }

  // Check database uniqueness before creation
  const existingSkus = await ProductVariant.find({ sku: { $in: Array.from(skus) } }).lean();
  if (existingSkus.length > 0) {
    throw new ApiError(409, `SKU already exists: ${existingSkus[0].sku}`);
  }
  if (barcodes.size > 0) {
    const existingBarcodes = await ProductVariant.find({
      barcode: { $in: Array.from(barcodes) },
    }).lean();
    if (existingBarcodes.length > 0) {
      throw new ApiError(409, `Barcode already assigned: ${existingBarcodes[0].barcode}`);
    }
  }

  let slug = toSlug(payload.name);
  const slugExists = await Product.exists({ slug });
  if (slugExists) {
    slug = `${slug}-${Date.now().toString().slice(-5)}`;
  }

  const session = await mongoose.startSession();
  let createdProduct;
  let createdVariants = [];

  try {
    await session.withTransaction(async () => {
      const [prod] = await Product.create(
        [
          {
            name: payload.name,
            slug,
            description: payload.description,
            categoryId: payload.categoryId,
            subcategory: payload.subcategory,
            brandId: payload.brandId || null,
            manufacturer: payload.manufacturer,
            petType: payload.petType,
            imageUrl: payload.imageUrl || '',
            storageRequirements: payload.storageRequirements,
            additionalInfo: payload.additionalInfo,
            defaultSupplierId: payload.defaultSupplierId || null,
            isActive: payload.isActive,
          },
        ],
        { session }
      );
      createdProduct = prod;

      const variantDocs = payload.variants.map((v) => {
        const doc = {
          productId: prod._id,
          variantName: v.variantName,
          sizeOrWeight: v.sizeOrWeight || '',
          sku: v.sku.trim().toUpperCase(),
          barcodeType: v.barcodeType || 'CODE128',
          costPriceMinor: toMinorUnits(v.costPriceLkr),
          sellingPriceMinor: toMinorUnits(v.sellingPriceLkr),
          wholesalePriceMinor: toMinorUnits(v.wholesalePriceLkr || 0),
          reorderLevel: v.reorderLevel ?? 5,
          cachedStockQty: 0, // Newly registered products never start with sellable stock
          hasExpiry: Boolean(v.hasExpiry),
          isActive: v.isActive ?? true,
        };
        const bc = normalizeBarcode(v.barcode);
        if (bc) doc.barcode = bc;
        return doc;
      });

      createdVariants = await ProductVariant.insertMany(variantDocs, { session });
    });
  } finally {
    await session.endSession();
  }

  await recordAudit({
    userId: req.user._id,
    action: 'PRODUCT_CREATED',
    entityType: 'Product',
    entityId: createdProduct._id,
    newValue: {
      name: createdProduct.name,
      variantSkus: createdVariants.map((v) => v.sku),
    },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product created successfully',
    data: {
      ...createdProduct.toObject(),
      id: createdProduct._id,
      variants: createdVariants.map(serializeVariant),
    },
  });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  const prev = { name: product.name, isActive: product.isActive, categoryId: product.categoryId };
  const updatableFields = [
    'name',
    'description',
    'categoryId',
    'subcategory',
    'brandId',
    'manufacturer',
    'petType',
    'imageUrl',
    'storageRequirements',
    'additionalInfo',
    'defaultSupplierId',
    'isActive',
  ];

  for (const field of updatableFields) {
    if (req.body[field] !== undefined) {
      product[field] = req.body[field];
    }
  }
  await product.save();

  await recordAudit({
    userId: req.user._id,
    action: 'PRODUCT_UPDATED',
    entityType: 'Product',
    entityId: product._id,
    previousValue: prev,
    newValue: { name: product.name, isActive: product.isActive, categoryId: product.categoryId },
    req,
  });

  return sendSuccess(res, {
    message: 'Product updated successfully',
    data: product,
  });
});

const archiveOrDeleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  const [hasMovements, hasSales] = await Promise.all([
    StockMovement.exists({ productId: product._id }),
    Sale.exists({ 'items.productId': product._id }),
  ]);

  if (hasMovements || hasSales) {
    product.isActive = false;
    await product.save();
    await ProductVariant.updateMany({ productId: product._id }, { isActive: false });

    await recordAudit({
      userId: req.user._id,
      action: 'PRODUCT_ARCHIVED',
      entityType: 'Product',
      entityId: product._id,
      newValue: { isActive: false },
      req,
    });

    return sendSuccess(res, {
      message: 'Product has historical transactions and was archived instead of deleted.',
      data: product,
    });
  }

  if (product.imagePublicId) {
    await deleteCloudinaryImage(product.imagePublicId);
  }
  await ProductVariant.deleteMany({ productId: product._id });
  await product.deleteOne();

  await recordAudit({
    userId: req.user._id,
    action: 'PRODUCT_DELETED',
    entityType: 'Product',
    entityId: product._id,
    previousValue: { name: product.name },
    req,
  });

  return sendSuccess(res, { message: 'Product deleted successfully', data: null });
});

const uploadProductImage = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  if (!req.file) throw new ApiError(400, 'Product image file is required');

  const uploaded = await uploadImageBuffer(req.file.buffer, 'pawstock/products');
  if (product.imagePublicId) {
    await deleteCloudinaryImage(product.imagePublicId);
  }
  product.imageUrl = uploaded.url;
  product.imagePublicId = uploaded.publicId;
  await product.save();

  return sendSuccess(res, {
    message: 'Product image uploaded successfully',
    data: product,
  });
});

const removeProductImage = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  if (product.imagePublicId) {
    await deleteCloudinaryImage(product.imagePublicId);
  }
  product.imageUrl = '';
  product.imagePublicId = '';
  await product.save();

  return sendSuccess(res, {
    message: 'Product image removed',
    data: product,
  });
});

const listVariants = asyncHandler(async (req, res) => {
  const search = (req.query.search || '').trim();
  const productId = req.query.productId;
  const isActive = req.query.isActive;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));

  const filter = {};
  if (productId) filter.productId = productId;
  if (isActive === 'true' || isActive === 'false') {
    filter.isActive = isActive === 'true';
  }
  if (search) {
    const matchingProducts = await Product.find({
      name: { $regex: search, $options: 'i' },
    })
      .select('_id')
      .lean();
    const productIds = matchingProducts.map((p) => p._id);
    filter.$or = [
      { sku: { $regex: search, $options: 'i' } },
      { barcode: { $regex: search, $options: 'i' } },
      { variantName: { $regex: search, $options: 'i' } },
      ...(productIds.length > 0 ? [{ productId: { $in: productIds } }] : []),
    ];
  }

  const [variants, total] = await Promise.all([
    ProductVariant.find(filter)
      .populate({
        path: 'productId',
        select: 'name petType imageUrl isActive categoryId brandId',
        populate: [
          { path: 'categoryId', select: 'name' },
          { path: 'brandId', select: 'name' },
        ],
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ProductVariant.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Product variants retrieved',
    data: variants.map((v) => ({
      ...serializeVariant(v),
      product: v.productId,
    })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const addVariant = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  const v = req.body;
  const sku = v.sku.trim().toUpperCase();
  const barcode = normalizeBarcode(v.barcode);

  if (await ProductVariant.exists({ sku })) {
    throw new ApiError(409, `SKU already exists: ${sku}`);
  }
  if (barcode && (await ProductVariant.exists({ barcode }))) {
    throw new ApiError(409, `Barcode already exists: ${barcode}`);
  }

  const variantData = {
    productId: product._id,
    variantName: v.variantName,
    sizeOrWeight: v.sizeOrWeight || '',
    sku,
    barcodeType: v.barcodeType || 'CODE128',
    costPriceMinor: toMinorUnits(v.costPriceLkr),
    sellingPriceMinor: toMinorUnits(v.sellingPriceLkr),
    wholesalePriceMinor: toMinorUnits(v.wholesalePriceLkr || 0),
    reorderLevel: v.reorderLevel ?? 5,
    cachedStockQty: 0,
    hasExpiry: Boolean(v.hasExpiry),
    isActive: v.isActive ?? true,
  };
  if (barcode) variantData.barcode = barcode;

  const variant = await ProductVariant.create(variantData);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Variant added successfully',
    data: serializeVariant(variant.toObject()),
  });
});

const updateVariant = asyncHandler(async (req, res) => {
  const variant = await ProductVariant.findById(req.params.variantId);
  if (!variant) throw new ApiError(404, 'Product variant not found');

  const prev = {
    costPriceMinor: variant.costPriceMinor,
    sellingPriceMinor: variant.sellingPriceMinor,
    barcode: variant.barcode,
    sku: variant.sku,
  };

  const v = req.body;
  if (v.sku !== undefined) {
    const nextSku = v.sku.trim().toUpperCase();
    const conflict = await ProductVariant.exists({ _id: { $ne: variant._id }, sku: nextSku });
    if (conflict) throw new ApiError(409, `SKU already exists: ${nextSku}`);
    variant.sku = nextSku;
  }

  if (v.barcode !== undefined) {
    const nextBarcode = normalizeBarcode(v.barcode);
    if (nextBarcode) {
      const conflict = await ProductVariant.exists({
        _id: { $ne: variant._id },
        barcode: nextBarcode,
      });
      if (conflict) throw new ApiError(409, `Barcode already assigned: ${nextBarcode}`);
      variant.barcode = nextBarcode;
    } else {
      variant.barcode = undefined;
    }
  }

  if (v.variantName !== undefined) variant.variantName = v.variantName;
  if (v.sizeOrWeight !== undefined) variant.sizeOrWeight = v.sizeOrWeight;
  if (v.barcodeType !== undefined) variant.barcodeType = v.barcodeType;
  if (v.costPriceLkr !== undefined) variant.costPriceMinor = toMinorUnits(v.costPriceLkr);
  if (v.sellingPriceLkr !== undefined) variant.sellingPriceMinor = toMinorUnits(v.sellingPriceLkr);
  if (v.wholesalePriceLkr !== undefined) {
    variant.wholesalePriceMinor = toMinorUnits(v.wholesalePriceLkr);
  }
  if (v.reorderLevel !== undefined) variant.reorderLevel = v.reorderLevel;
  if (v.hasExpiry !== undefined) variant.hasExpiry = v.hasExpiry;
  if (v.isActive !== undefined) variant.isActive = v.isActive;

  await variant.save();

  if (
    prev.costPriceMinor !== variant.costPriceMinor ||
    prev.sellingPriceMinor !== variant.sellingPriceMinor
  ) {
    await recordAudit({
      userId: req.user._id,
      action: 'VARIANT_PRICE_UPDATED',
      entityType: 'ProductVariant',
      entityId: variant._id,
      previousValue: prev,
      newValue: {
        costPriceMinor: variant.costPriceMinor,
        sellingPriceMinor: variant.sellingPriceMinor,
      },
      req,
    });
  }

  return sendSuccess(res, {
    message: 'Variant updated successfully',
    data: serializeVariant(variant.toObject()),
  });
});

const getByBarcode = asyncHandler(async (req, res) => {
  const result = await lookupVariantByBarcode(req.params.barcode);
  if (!result) {
    throw new ApiError(404, 'No product variant found for this barcode');
  }

  const { variant, sellableQty } = result;
  return sendSuccess(res, {
    message: 'Product found',
    data: {
      ...serializeVariant(variant),
      product: variant.productId,
      sellableQty,
    },
  });
});

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  archiveOrDeleteProduct,
  uploadProductImage,
  removeProductImage,
  listVariants,
  addVariant,
  updateVariant,
  getByBarcode,
};
