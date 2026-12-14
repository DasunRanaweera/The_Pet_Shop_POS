const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    companyName: { type: String, trim: true, default: '' },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    contactPerson: { type: String, trim: true, default: '' },
    phone: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    businessRegNo: { type: String, trim: true, default: '' },
    paymentTermsDays: { type: Number, default: 30, min: 0 },
    creditLimitMinor: { type: Number, default: 0, min: 0 },
    openingBalanceMinor: { type: Number, default: 0 },
    currentBalanceMinor: { type: Number, default: 0 },
    notes: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Supplier', supplierSchema);
