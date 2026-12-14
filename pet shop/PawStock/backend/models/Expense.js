const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    expenseNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    category: {
      type: String,
      enum: [
        'rent',
        'salaries',
        'electricity',
        'water',
        'internet',
        'transport',
        'delivery',
        'marketing',
        'maintenance',
        'packaging',
        'other',
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    amountMinor: { type: Number, required: true, min: 0 },
    expenseDate: { type: Date, default: Date.now, index: true },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'bank_transfer'],
      default: 'cash',
    },
    receiptUrl: { type: String, default: '' },
    receiptPublicId: { type: String, default: '' },
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isReversed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Expense', expenseSchema);
