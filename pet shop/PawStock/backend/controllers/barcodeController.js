const ProductVariant = require('../models/ProductVariant');
const BusinessSetting = require('../models/BusinessSetting');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { fromMinorUnits } = require('../utils/constants');
const {
  generateUniqueBarcode,
  generateUniqueSku,
  lookupVariantByBarcode,
} = require('../services/barcodeService');

const lookupBarcode = asyncHandler(async (req, res) => {
  const result = await lookupVariantByBarcode(req.params.code);
  if (!result) {
    throw new ApiError(404, 'No product variant matches this barcode');
  }
  const { variant, sellableQty } = result;
  return sendSuccess(res, {
    message: 'Barcode lookup successful',
    data: {
      id: variant._id,
      variantName: variant.variantName,
      sizeOrWeight: variant.sizeOrWeight,
      sku: variant.sku,
      barcode: variant.barcode,
      barcodeType: variant.barcodeType,
      sellingPriceLkr: fromMinorUnits(variant.sellingPriceMinor),
      costPriceLkr: fromMinorUnits(variant.costPriceMinor),
      cachedStockQty: variant.cachedStockQty,
      sellableQty,
      hasExpiry: variant.hasExpiry,
      isActive: variant.isActive && Boolean(variant.productId?.isActive),
      product: variant.productId,
    },
  });
});

const generateBarcode = asyncHandler(async (req, res) => {
  const format = req.body?.format || 'CODE128';
  const barcode = await generateUniqueBarcode(format);

  return sendSuccess(res, {
    message: 'Unique barcode generated',
    data: { barcode, barcodeType: format },
  });
});

const generateSku = asyncHandler(async (req, res) => {
  const { productName, variantName } = req.body || {};
  const sku = await generateUniqueSku(productName, variantName);

  return sendSuccess(res, {
    message: 'Unique SKU generated',
    data: { sku },
  });
});

const getLabelData = asyncHandler(async (req, res) => {
  const { items } = req.body;
  const variantIds = items.map((i) => i.variantId);

  const [variants, settings] = await Promise.all([
    ProductVariant.find({ _id: { $in: variantIds } })
      .populate('productId', 'name')
      .lean(),
    BusinessSetting.findOne().lean(),
  ]);

  const variantMap = new Map(variants.map((v) => [String(v._id), v]));
  const shopName = settings?.shopName || 'PawStock Pet Shop';
  const currency = settings?.currency || 'LKR';

  const labels = [];
  for (const item of items) {
    const v = variantMap.get(String(item.variantId));
    if (!v) {
      throw new ApiError(404, `Variant not found: ${item.variantId}`);
    }
    if (!v.barcode) {
      throw new ApiError(400, `Variant ${v.sku} does not have a barcode assigned yet`);
    }
    labels.push({
      variantId: v._id,
      shopName,
      productName: v.productId?.name || 'Pet Product',
      variantName: v.variantName,
      sku: v.sku,
      barcode: v.barcode,
      barcodeType: v.barcodeType,
      sellingPriceLkr: fromMinorUnits(v.sellingPriceMinor),
      currency,
      quantity: item.quantity || 1,
    });
  }

  return sendSuccess(res, {
    message: 'Barcode label data prepared',
    data: labels,
  });
});

module.exports = {
  lookupBarcode,
  generateBarcode,
  generateSku,
  getLabelData,
};
