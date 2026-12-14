const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        'low_stock',
        'near_expiry',
        'expired_product',
        'new_purchase_order',
        'goods_received',
        'pending_supplier_payment',
        'outstanding_customer_payment',
        'new_online_order',
        'payment_success',
        'payment_failed',
        'return_request',
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
    targetRoles: { type: [String], default: [] },
    recipientUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    entityType: { type: String, default: '' },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    dedupeKey: { type: String, unique: true, sparse: true },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
