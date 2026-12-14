const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema(
  {
    refundNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    returnId: { type: mongoose.Schema.Types.ObjectId, ref: 'Return', required: true, index: true },
    saleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale', required: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    amountMinor: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['cash', 'card', 'bank_transfer', 'store_credit'], required: true },
    status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'completed' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Refund', refundSchema);
