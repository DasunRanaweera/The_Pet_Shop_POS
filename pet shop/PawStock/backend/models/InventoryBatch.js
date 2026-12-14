const mongoose = require('mongoose');

const inventoryBatchSchema = new mongoose.Schema(
  {
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    grnId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GoodsReceivedNote',
      default: null,
    },
    receivedQty: { type: Number, required: true, min: 0 },
    remainingQty: { type: Number, required: true, min: 0 },
    costPriceMinor: { type: Number, required: true, min: 0 },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null, index: true },
    receivedDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['active', 'depleted', 'expired', 'damaged', 'quarantined'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

inventoryBatchSchema.index({ variantId: 1, locationId: 1, expiryDate: 1, receivedDate: 1 });

module.exports = mongoose.model('InventoryBatch', inventoryBatchSchema);
