const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true, trim: true },
    referenceType: {
      type: String,
      enum: ['sale', 'purchase', 'supplier_invoice', 'refund', 'customer_balance'],
      required: true,
    },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    method: {
      type: String,
      enum: ['cash', 'card', 'bank_transfer', 'online_payhere', 'split'],
      required: true,
    },
    amountMinor: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'partially_paid', 'paid', 'failed', 'cancelled', 'refunded'],
      default: 'paid',
      index: true,
    },
    paymentReference: { type: String, trim: true, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    gatewayPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
