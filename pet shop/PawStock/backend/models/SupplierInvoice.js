const mongoose = require('mongoose');

const supplierInvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    purchaseOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', default: null },
    grnId: { type: mongoose.Schema.Types.ObjectId, ref: 'GoodsReceivedNote', default: null },
    totalMinor: { type: Number, required: true, min: 0 },
    paidMinor: { type: Number, default: 0, min: 0 },
    balanceDueMinor: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['unpaid', 'partially_paid', 'paid', 'cancelled'],
      default: 'unpaid',
      index: true,
    },
    issuedAt: { type: Date, default: Date.now },
    dueAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SupplierInvoice', supplierInvoiceSchema);
