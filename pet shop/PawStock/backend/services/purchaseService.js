const mongoose = require('mongoose');
const PurchaseOrder = require('../models/PurchaseOrder');
const GoodsReceivedNote = require('../models/GoodsReceivedNote');
const Supplier = require('../models/Supplier');
const SupplierInvoice = require('../models/SupplierInvoice');
const ProductVariant = require('../models/ProductVariant');
const ApiError = require('../utils/ApiError');
const { toMinorUnits } = require('../utils/constants');
const { getDefaultLocationId, receiveBatchStock } = require('./inventoryService');

async function generateDocumentNumber(Model, field, prefix) {
  const count = await Model.countDocuments();
  let seq = count + 1;
  for (let i = 0; i < 20; i += 1) {
    const candidate = `${prefix}-${String(seq + i).padStart(5, '0')}`;
    const exists = await Model.exists({ [field]: candidate });
    if (!exists) return candidate;
  }
  return `${prefix}-${Date.now()}`;
}

async function buildOrderItemsAndTotals(items, discountLkr = 0, transportChargeLkr = 0) {
  const variantIds = items.map((i) => i.variantId);
  const variants = await ProductVariant.find({ _id: { $in: variantIds } }).lean();
  const variantMap = new Map(variants.map((v) => [String(v._id), v]));

  let subtotalMinor = 0;
  const resolvedItems = items.map((item) => {
    const v = variantMap.get(String(item.variantId));
    if (!v) throw new ApiError(404, `Product variant not found: ${item.variantId}`);
    const unitCostMinor = toMinorUnits(item.unitCostLkr);
    const lineTotalMinor = unitCostMinor * item.orderedQty;
    subtotalMinor += lineTotalMinor;
    return {
      variantId: v._id,
      productId: v.productId,
      orderedQty: item.orderedQty,
      receivedQty: 0,
      unitCostMinor,
      lineTotalMinor,
    };
  });

  const discountMinor = toMinorUnits(discountLkr || 0);
  const transportChargeMinor = toMinorUnits(transportChargeLkr || 0);
  if (discountMinor > subtotalMinor) {
    throw new ApiError(400, 'Purchase discount cannot exceed subtotal');
  }
  const totalMinor = subtotalMinor - discountMinor + transportChargeMinor;

  return { resolvedItems, subtotalMinor, discountMinor, transportChargeMinor, totalMinor };
}

async function confirmGrnTransaction(grnId, userId) {
  const session = await mongoose.startSession();
  let confirmedGrn;
  let updatedPo;
  let createdInvoice = null;

  try {
    await session.withTransaction(async () => {
      const grn = await GoodsReceivedNote.findById(grnId).session(session);
      if (!grn) throw new ApiError(404, 'GRN not found');
      if (grn.status !== 'draft') {
        throw new ApiError(400, `GRN ${grn.grnNumber} is already ${grn.status}`);
      }

      const po = await PurchaseOrder.findById(grn.purchaseOrderId).session(session);
      if (!po) throw new ApiError(404, 'Linked Purchase Order not found');
      if (!['approved', 'partially_received'].includes(po.status)) {
        throw new ApiError(
          400,
          `Purchase Order ${po.poNumber} must be approved before receiving goods (current status: ${po.status})`
        );
      }

      const locationId = grn.locationId || po.locationId || (await getDefaultLocationId(session));
      let acceptedValueMinor = 0;

      for (const item of grn.items) {
        if (item.acceptedQty + item.rejectedQty > item.receivedQty) {
          throw new ApiError(
            400,
            `Accepted + rejected quantity cannot exceed received quantity for batch ${item.batchNumber}`
          );
        }

        const poItem = po.items.find((p) => String(p.variantId) === String(item.variantId));
        if (!poItem) {
          throw new ApiError(400, 'GRN contains a variant not listed on the Purchase Order');
        }
        const remainingAllowed = poItem.orderedQty - poItem.receivedQty;
        if (item.acceptedQty > remainingAllowed) {
          throw new ApiError(
            400,
            `Accepted quantity (${item.acceptedQty}) exceeds remaining PO quantity (${remainingAllowed})`
          );
        }

        if (item.acceptedQty > 0) {
          await receiveBatchStock(
            {
              variantId: item.variantId,
              productId: item.productId,
              locationId,
              supplierId: grn.supplierId,
              grnId: grn._id,
              batchNumber: item.batchNumber,
              quantity: item.acceptedQty,
              costPriceMinor: item.unitCostMinor,
              manufacturingDate: item.manufacturingDate,
              expiryDate: item.expiryDate,
              movementType: 'grn_receive',
              referenceType: 'GoodsReceivedNote',
              referenceId: grn._id,
              reason: `GRN ${grn.grnNumber} for PO ${po.poNumber}`,
              performedBy: userId,
            },
            session
          );

          await ProductVariant.findByIdAndUpdate(
            item.variantId,
            {
              $addToSet: { suppliers: grn.supplierId },
              $set: { costPriceMinor: item.unitCostMinor },
            },
            { session }
          );

          poItem.receivedQty += item.acceptedQty;
          acceptedValueMinor += item.acceptedQty * item.unitCostMinor;
        }
      }

      const allFullyReceived = po.items.every((p) => p.receivedQty >= p.orderedQty);
      const anyReceived = po.items.some((p) => p.receivedQty > 0);
      po.status = allFullyReceived
        ? 'fully_received'
        : anyReceived
        ? 'partially_received'
        : po.status;
      await po.save({ session });
      updatedPo = po;

      if (acceptedValueMinor > 0) {
        const supplier = await Supplier.findById(grn.supplierId).session(session);
        const invoiceNo =
          grn.supplierInvoiceNumber ||
          (await generateDocumentNumber(SupplierInvoice, 'invoiceNumber', 'SINV'));

        const dueAt = new Date();
        dueAt.setDate(dueAt.getDate() + (supplier?.paymentTermsDays ?? 30));

        const [inv] = await SupplierInvoice.create(
          [
            {
              invoiceNumber: invoiceNo,
              supplierId: grn.supplierId,
              purchaseOrderId: po._id,
              grnId: grn._id,
              totalMinor: acceptedValueMinor,
              paidMinor: 0,
              balanceDueMinor: acceptedValueMinor,
              status: 'unpaid',
              issuedAt: new Date(),
              dueAt,
            },
          ],
          { session }
        );
        createdInvoice = inv;
        grn.supplierInvoiceId = inv._id;

        if (supplier) {
          supplier.currentBalanceMinor += acceptedValueMinor;
          await supplier.save({ session });
        }
      }

      grn.status = 'confirmed';
      grn.confirmedBy = userId;
      grn.confirmedAt = new Date();
      await grn.save({ session });
      confirmedGrn = grn;
    });
  } finally {
    await session.endSession();
  }

  return { grn: confirmedGrn, purchaseOrder: updatedPo, supplierInvoice: createdInvoice };
}

module.exports = {
  generateDocumentNumber,
  buildOrderItemsAndTotals,
  confirmGrnTransaction,
};
