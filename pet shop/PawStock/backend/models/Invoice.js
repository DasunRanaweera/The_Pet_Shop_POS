const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    invoiceType: { type: String, enum: ['sales', 'purchase'], required: true, index: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    partySnapshot: {
      name: { type: String, default: 'Walk-in Customer' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      address: { type: String, default: '' },
    },
    itemsSnapshot: { type: [mongoose.Schema.Types.Mixed], default: [] },
    subtotalMinor: { type: Number, required: true, min: 0 },
    discountMinor: { type: Number, default: 0, min: 0 },
    taxMinor: { type: Number, default: 0, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    paidMinor: { type: Number, default: 0, min: 0 },
    balanceDueMinor: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['unpaid', 'partially_paid', 'paid', 'void', 'refunded'],
      default: 'paid',
      index: true,
    },
    issuedAt: { type: Date, default: Date.now },
    dueAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Invoice', invoiceSchema);
