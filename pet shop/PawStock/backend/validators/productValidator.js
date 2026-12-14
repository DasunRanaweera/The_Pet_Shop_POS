const { z } = require('zod');

const PET_TYPES = [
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
];

const BARCODE_TYPES = ['CODE128', 'EAN13', 'UPC', 'INTERNAL'];

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(80),
  description: z.string().trim().max(300).optional().default(''),
  parentCategoryId: z.string().nullable().optional().default(null),
  isActive: z.boolean().optional().default(true),
});

const updateCategorySchema = createCategorySchema.partial();

const createBrandSchema = z.object({
  name: z.string().trim().min(2, 'Brand name must be at least 2 characters').max(80),
  manufacturer: z.string().trim().max(120).optional().default(''),
  country: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(300).optional().default(''),
  logoUrl: z.string().trim().optional().default(''),
  isActive: z.boolean().optional().default(true),
});

const updateBrandSchema = createBrandSchema.partial();

const variantInputSchema = z.object({
  variantName: z.string().trim().min(1, 'Variant name is required').max(100),
  sizeOrWeight: z.string().trim().max(50).optional().default(''),
  sku: z.string().trim().min(2, 'SKU is required').max(60),
  barcode: z.string().trim().max(64).optional().nullable(),
  barcodeType: z.enum(BARCODE_TYPES).optional().default('CODE128'),
  costPriceLkr: z.number().min(0, 'Cost price cannot be negative'),
  sellingPriceLkr: z.number().min(0, 'Selling price cannot be negative'),
  wholesalePriceLkr: z.number().min(0).optional().default(0),
  reorderLevel: z.number().int().min(0).optional().default(5),
  hasExpiry: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

const updateVariantSchema = variantInputSchema.partial();

const createProductSchema = z.object({
  name: z.string().trim().min(2, 'Product name must be at least 2 characters').max(150),
  description: z.string().trim().max(2000).optional().default(''),
  categoryId: z.string().min(1, 'Category is required'),
  subcategory: z.string().trim().max(80).optional().default(''),
  brandId: z.string().nullable().optional().default(null),
  manufacturer: z.string().trim().max(120).optional().default(''),
  petType: z.enum(PET_TYPES).optional().default('All Pets'),
  imageUrl: z.string().trim().optional().default(''),
  storageRequirements: z.string().trim().max(300).optional().default(''),
  additionalInfo: z.string().trim().max(1000).optional().default(''),
  defaultSupplierId: z.string().nullable().optional().default(null),
  isActive: z.boolean().optional().default(true),
  variants: z.array(variantInputSchema).min(1, 'At least one product variant is required'),
});

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(2000).optional(),
  categoryId: z.string().min(1).optional(),
  subcategory: z.string().trim().max(80).optional(),
  brandId: z.string().nullable().optional(),
  manufacturer: z.string().trim().max(120).optional(),
  petType: z.enum(PET_TYPES).optional(),
  imageUrl: z.string().trim().optional(),
  storageRequirements: z.string().trim().max(300).optional(),
  additionalInfo: z.string().trim().max(1000).optional(),
  defaultSupplierId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

const generateBarcodeSchema = z.object({
  format: z.enum(['CODE128', 'EAN13', 'INTERNAL']).optional().default('CODE128'),
});

const generateSkuSchema = z.object({
  productName: z.string().trim().optional().default('PET'),
  variantName: z.string().trim().optional().default('STD'),
});

const labelRequestSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.number().int().min(1).max(200).default(1),
      })
    )
    .min(1),
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
  createBrandSchema,
  updateBrandSchema,
  variantInputSchema,
  updateVariantSchema,
  createProductSchema,
  updateProductSchema,
  generateBarcodeSchema,
  generateSkuSchema,
  labelRequestSchema,
};
