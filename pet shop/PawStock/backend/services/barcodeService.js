const crypto = require('crypto');
const ProductVariant = require('../models/ProductVariant');
const InventoryBatch = require('../models/InventoryBatch');

function normalizeBarcode(raw) {
  if (raw === undefined || raw === null) return undefined;
  const trimmed = String(raw).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function computeEan13CheckDigit(first12) {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(first12[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return String((10 - (sum % 10)) % 10);
}

function randomDigits(length) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += String(crypto.randomInt(0, 10));
  }
  return out;
}

async function generateUniqueBarcode(format = 'CODE128') {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    let candidate;
    if (format === 'EAN13') {
      // '200' prefix is reserved for internal store EAN-13 barcodes
      const body12 = `200${randomDigits(9)}`;
      candidate = `${body12}${computeEan13CheckDigit(body12)}`;
    } else {
      candidate = `PWK${randomDigits(9)}`;
    }

    const exists = await ProductVariant.exists({ barcode: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw new Error('Failed to generate unique barcode after multiple attempts');
}

function slugToken(text, maxLen = 4) {
  return String(text || 'ITM')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, maxLen)
    .padEnd(2, 'X');
}

async function generateUniqueSku(productName = 'PET', variantName = 'STD') {
  const prefix = `${slugToken(productName, 4)}-${slugToken(variantName, 4)}`;
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const suffix = randomDigits(4);
    const candidate = `${prefix}-${suffix}`;
    const exists = await ProductVariant.exists({ sku: candidate });
    if (!exists) {
      return candidate;
    }
  }
  throw new Error('Failed to generate unique SKU after multiple attempts');
}

async function lookupVariantByBarcode(rawCode) {
  const barcode = normalizeBarcode(rawCode);
  if (!barcode) return null;

  const variant = await ProductVariant.findOne({ barcode })
    .populate({
      path: 'productId',
      populate: [
        { path: 'categoryId', select: 'name slug' },
        { path: 'brandId', select: 'name slug' },
      ],
    })
    .lean();

  if (!variant) return null;

  const now = new Date();
  const sellableBatches = await InventoryBatch.find({
    variantId: variant._id,
    status: 'active',
    remainingQty: { $gt: 0 },
    $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
  })
    .sort({ expiryDate: 1, receivedDate: 1 })
    .lean();

  const sellableQty = sellableBatches.reduce((sum, b) => sum + b.remainingQty, 0);

  return {
    variant,
    sellableQty,
    sellableBatches,
  };
}

module.exports = {
  normalizeBarcode,
  computeEan13CheckDigit,
  generateUniqueBarcode,
  generateUniqueSku,
  lookupVariantByBarcode,
};
