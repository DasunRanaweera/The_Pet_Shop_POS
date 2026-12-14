const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: { type: String, trim: true, default: '' },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    subcategory: { type: String, trim: true, default: '' },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      default: null,
      index: true,
    },
    manufacturer: { type: String, trim: true, default: '' },
    petType: {
      type: String,
      enum: [
        'Dog',
        'Dogs',
        'Cat',
        'Cats',
        'Bird',
        'Birds',
        'Fish',
        'Rabbit',
        'Rabbits',
        'Small Pet',
        'Reptile',
        'All Pets',
        'Other Pets',
      ],
      default: 'All Pets',
      index: true,
    },
    imageUrl: { type: String, default: '' },
    imagePublicId: { type: String, default: '' },
    storageRequirements: { type: String, trim: true, default: '' },
    additionalInfo: { type: String, trim: true, default: '' },
    defaultSupplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', manufacturer: 'text' });

module.exports = mongoose.model('Product', productSchema);
