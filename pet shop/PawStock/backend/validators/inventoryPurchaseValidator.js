const { z } = require('zod');

const stockAdjustmentSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  batchId: z.string().nullable().optional().default(null),
  locationId: z.string().nullable().optional().default(null),
  movementType: z.enum([
    'adjustment_in',
    'adjustment_out',
    'damaged_writeoff',
    'expired_writeoff',
    'supplier_return',
  ]),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  reason: z.string().trim().min(3, 'Reason is required').max(300),
});

const stockTransferSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  fromLocationId: z.string().min(1, 'Source location is required'),
  toLocationId: z.string().min(1, 'Destination location is required'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  reason: z.string().trim().max(300).optional().default('Branch stock transfer'),
});

const createStockCountSchema = z.object({
  locationId: z.string().nullable().optional().default(null),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        countedQty: z.number().int().min(0),
      })
    )
    .min(1, 'At least one variant count is required'),
});

const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(120),
  companyName: z.string().trim().max(150).optional().default(''),
  code: z.string().trim().min(2).max(40).optional(),
  contactPerson: z.string().trim().max(100).optional().default(''),
  phone: z.string().trim().min(7, 'Phone number is required').max(30),
  email: z.string().trim().email().or(z.literal('')).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  businessRegNo: z.string().trim().max(60).optional().default(''),
  paymentTermsDays: z.number().int().min(0).max(365).optional().default(30),
  creditLimitLkr: z.number().min(0).optional().default(0),
  openingBalanceLkr: z.number().optional().default(0),
  notes: z.string().trim().max(500).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

const updateSupplierSchema = supplierSchema.partial();

const supplierPaymentSchema = z.object({
  supplierInvoiceId: z.string().nullable().optional().default(null),
  amountLkr: z.number().positive('Payment amount must be positive'),
  method: z.enum(['cash', 'card', 'bank_transfer']),
  paymentReference: z.string().trim().max(100).optional().default(''),
});

const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, 'Supplier is required'),
  locationId: z.string().nullable().optional().default(null),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        orderedQty: z.number().int().min(1),
        unitCostLkr: z.number().min(0),
      })
    )
    .min(1, 'At least one item is required'),
  discountLkr: z.number().min(0).optional().default(0),
  transportChargeLkr: z.number().min(0).optional().default(0),
  expectedDeliveryDate: z.string().nullable().optional().default(null),
  notes: z.string().trim().max(500).optional().default(''),
});

const createGrnSchema = z.object({
  purchaseOrderId: z.string().min(1, 'Purchase order is required'),
  supplierInvoiceNumber: z.string().trim().max(60).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        receivedQty: z.number().int().min(0),
        acceptedQty: z.number().int().min(0),
        rejectedQty: z.number().int().min(0).optional().default(0),
        unitCostLkr: z.number().min(0),
        batchNumber: z.string().trim().min(1, 'Batch number is required').max(60),
        manufacturingDate: z.string().nullable().optional().default(null),
        expiryDate: z.string().nullable().optional().default(null),
      })
    )
    .min(1, 'At least one received item is required'),
});

module.exports = {
  stockAdjustmentSchema,
  stockTransferSchema,
  createStockCountSchema,
  supplierSchema,
  updateSupplierSchema,
  supplierPaymentSchema,
  purchaseOrderSchema,
  createGrnSchema,
};
