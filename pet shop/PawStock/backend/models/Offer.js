const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    type: {
      type: String,
      enum: ['percentage', 'fixed', 'bundle', 'buy_x_get_y', 'loyalty', 'clearance'],
      required: true,
    },
    value: { type: Number, required: true, min: 0 },
    buyQty: { type: Number, default: 0, min: 0 },
    getQty: { type: Number, default: 0, min: 0 },
    applicableScope: {
      type: String,
      enum: ['all', 'products', 'categories'],
      default: 'all',
    },
    productIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    categoryIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    minPurchaseMinor: { type: Number, default: 0, min: 0 },
    usageLimit: { type: Number, default: null },
    usedCount: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Offer', offerSchema);
