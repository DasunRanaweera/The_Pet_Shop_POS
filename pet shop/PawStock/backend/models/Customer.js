const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, trim: true, index: true, default: '' },
    email: { type: String, lowercase: true, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    membershipTier: {
      type: String,
      enum: ['standard', 'silver', 'gold', 'platinum'],
      default: 'standard',
    },
    loyaltyPoints: { type: Number, default: 0, min: 0 },
    customDiscountPercent: { type: Number, default: 0, min: 0, max: 100 },
    totalSpentMinor: { type: Number, default: 0, min: 0 },
    outstandingBalanceMinor: { type: Number, default: 0, min: 0 },
    isWalkIn: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Customer', customerSchema);
