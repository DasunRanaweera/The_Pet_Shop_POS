const mongoose = require('mongoose');

const saleBatchAllocationSchema = new mongoose.Schema(
  {
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryBatch', required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCostMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleItemSchema = new mongoose.Schema(
  {
    variantId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    variantName: { type: String, required: true },
    sku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    discountMinor: { type: Number, default: 0, min: 0 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
    lineCostMinor: { type: Number, default: 0, min: 0 },
    batchAllocations: { type: [saleBatchAllocationSchema], default: [] },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    saleNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    invoiceNumber: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true, index: true },
    cashierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    shiftId: { type: mongoose.Schema.Types.ObjectId, ref: 'CashierShift', default: null },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
    channel: {
      type: String,
      enum: ['pos', 'online', 'wholesale'],
      default: 'pos',
    },
    items: { type: [saleItemSchema], required: true },
    subtotalMinor: { type: Number, required: true, min: 0 },
    discountMinor: { type: Number, default: 0, min: 0 },
    taxMinor: { type: Number, default: 0, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    totalCostMinor: { type: Number, default: 0, min: 0 },
    paidMinor: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['held', 'pending_payment', 'completed', 'partially_returned', 'returned', 'cancelled'],
      default: 'completed',
      index: true,
    },
    idempotencyKey: { type: String, unique: true, sparse: true },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

saleSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Sale', saleSchema);
