const mongoose = require('mongoose');

const cashEventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['paid_in', 'paid_out'], required: true },
    amountMinor: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const cashierShiftSchema = new mongoose.Schema(
  {
    shiftNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    cashierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    openingCashMinor: { type: Number, required: true, min: 0 },
    cashSalesMinor: { type: Number, default: 0, min: 0 },
    cashRefundsMinor: { type: Number, default: 0, min: 0 },
    cashPaidInMinor: { type: Number, default: 0, min: 0 },
    cashPaidOutMinor: { type: Number, default: 0, min: 0 },
    expectedCashMinor: { type: Number, default: 0 },
    actualClosingCashMinor: { type: Number, default: null },
    cashDifferenceMinor: { type: Number, default: 0 },
    cashEvents: { type: [cashEventSchema], default: [] },
    status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
    openedAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashierShift', cashierShiftSchema);
