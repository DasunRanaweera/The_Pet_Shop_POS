const mongoose = require('mongoose');

const businessSettingSchema = new mongoose.Schema(
  {
    shopName: { type: String, default: 'PawStock Pet Shop', trim: true },
    tagline: { type: String, default: 'Pet Food, Nutrition & Care Retail', trim: true },
    country: { type: String, default: 'Sri Lanka', trim: true },
    currency: { type: String, default: 'LKR', trim: true },
    currencySymbol: { type: String, default: 'LKR', trim: true },
    timezone: { type: String, default: 'Asia/Colombo', trim: true },
    phone: { type: String, default: '+94 11 234 5678', trim: true },
    email: { type: String, default: 'hello@pawstock.lk', trim: true },
    address: { type: String, default: 'No. 42, Galle Road, Colombo 03, Sri Lanka', trim: true },
    taxRatePercent: { type: Number, default: 0, min: 0, max: 100 },
    expiryWarningDays: { type: [Number], default: [30, 60, 90] },
    loyaltyEarnRateLkr: { type: Number, default: 100, min: 1 },
    invoicePrefix: { type: String, default: 'INV', trim: true },
    poPrefix: { type: String, default: 'PO', trim: true },
    grnPrefix: { type: String, default: 'GRN', trim: true },
    receiptFooterMessage: {
      type: String,
      default: 'Thank you for caring for your pets with PawStock!',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BusinessSetting', businessSettingSchema);
