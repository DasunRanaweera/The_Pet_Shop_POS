const mongoose = require('mongoose');

const loyaltyTransactionSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    saleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale', default: null },
    points: { type: Number, required: true },
    type: { type: String, enum: ['earn', 'redeem', 'adjust'], required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('LoyaltyTransaction', loyaltyTransactionSchema);
