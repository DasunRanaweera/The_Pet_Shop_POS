const mongoose = require('mongoose');

const productVariantSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    variantName: {
      type: String,
      required: [true, 'Variant name is required'],
      trim: true,
    },
    sizeOrWeight: { type: String, trim: true, default: '' },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    barcode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    barcodeType: {
      type: String,
      enum: ['CODE128', 'EAN13', 'UPC', 'INTERNAL'],
      default: 'CODE128',
    },
    costPriceMinor: { type: Number, required: true, min: 0 },
    sellingPriceMinor: { type: Number, required: true, min: 0 },
    wholesalePriceMinor: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 5, min: 0 },
    // Cached sum of sellable InventoryBatch remainingQty; updated only by inventoryService
    cachedStockQty: { type: Number, default: 0, min: 0 },
    hasExpiry: { type: Boolean, default: false },
    suppliers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' }],
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProductVariant', productVariantSchema);
