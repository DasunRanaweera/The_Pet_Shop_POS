const mongoose = require('mongoose');

const stockCountItemSchema = new mongoose.Schema(
  {
    variantId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    systemQty: { type: Number, required: true, min: 0 },
    countedQty: { type: Number, required: true, min: 0 },
    varianceQty: { type: Number, required: true },
  },
  { _id: false }
);

const stockCountSchema = new mongoose.Schema(
  {
    countNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    items: { type: [stockCountItemSchema], default: [] },
    status: { type: String, enum: ['in_progress', 'completed', 'cancelled'], default: 'in_progress' },
    countedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StockCount', stockCountSchema);
