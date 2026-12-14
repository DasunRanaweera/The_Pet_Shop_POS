const mongoose = require('mongoose');

const grnItemSchema = new mongoose.Schema(
  {
    variantId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    receivedQty: { type: Number, required: true, min: 0 },
    acceptedQty: { type: Number, required: true, min: 0 },
    rejectedQty: { type: Number, default: 0, min: 0 },
    unitCostMinor: { type: Number, required: true, min: 0 },
    batchNumber: { type: String, required: true, trim: true, uppercase: true },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
  },
  { _id: false }
);

const goodsReceivedNoteSchema = new mongoose.Schema(
  {
    grnNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    purchaseOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true, index: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    items: { type: [grnItemSchema], required: true },
    status: {
      type: String,
      enum: ['draft', 'confirmed', 'cancelled'],
      default: 'draft',
      index: true,
    },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    confirmedAt: { type: Date, default: null },
    supplierInvoiceNumber: { type: String, trim: true, default: '' },
    supplierInvoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'SupplierInvoice', default: null },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GoodsReceivedNote', goodsReceivedNoteSchema);
