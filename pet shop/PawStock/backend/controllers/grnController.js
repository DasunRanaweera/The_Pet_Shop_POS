const GoodsReceivedNote = require('../models/GoodsReceivedNote');
const PurchaseOrder = require('../models/PurchaseOrder');
const ProductVariant = require('../models/ProductVariant');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { toMinorUnits, fromMinorUnits } = require('../utils/constants');
const {
  generateDocumentNumber,
  confirmGrnTransaction,
} = require('../services/purchaseService');
const { recordAudit } = require('../services/auditService');

function serializeGrn(grn) {
  return {
    ...grn,
    id: grn._id,
    items: (grn.items || []).map((i) => ({
      ...i,
      unitCostLkr: fromMinorUnits(i.unitCostMinor),
    })),
  };
}

const listGrns = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
  const purchaseOrderId = req.query.purchaseOrderId;
  const status = req.query.status;

  const filter = {};
  if (purchaseOrderId) filter.purchaseOrderId = purchaseOrderId;
  if (status) filter.status = status;

  const [grns, total] = await Promise.all([
    GoodsReceivedNote.find(filter)
      .populate('purchaseOrderId', 'poNumber status')
      .populate('supplierId', 'name code')
      .populate('receivedBy', 'name')
      .populate('confirmedBy', 'name')
      .populate('items.productId', 'name')
      .populate('items.variantId', 'variantName sku')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    GoodsReceivedNote.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Goods received notes retrieved',
    data: grns.map(serializeGrn),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getGrnById = asyncHandler(async (req, res) => {
  const grn = await GoodsReceivedNote.findById(req.params.id)
    .populate('purchaseOrderId', 'poNumber status totalMinor')
    .populate('supplierId', 'name code phone')
    .populate('receivedBy', 'name')
    .populate('confirmedBy', 'name')
    .populate('items.productId', 'name')
    .populate('items.variantId', 'variantName sku')
    .lean();

  if (!grn) throw new ApiError(404, 'GRN not found');

  return sendSuccess(res, { message: 'GRN details retrieved', data: serializeGrn(grn) });
});

const createGrn = asyncHandler(async (req, res) => {
  const { purchaseOrderId, supplierInvoiceNumber, notes, items } = req.body;

  const po = await PurchaseOrder.findById(purchaseOrderId);
  if (!po) throw new ApiError(404, 'Purchase order not found');
  if (!['approved', 'partially_received'].includes(po.status)) {
    throw new ApiError(
      400,
      `Only approved or partially received purchase orders can be received (status: ${po.status})`
    );
  }

  const variantIds = items.map((i) => i.variantId);
  const variants = await ProductVariant.find({ _id: { $in: variantIds } }).lean();
  const variantMap = new Map(variants.map((v) => [String(v._id), v]));

  const grnItems = items.map((i) => {
    const v = variantMap.get(String(i.variantId));
    if (!v) throw new ApiError(404, `Variant not found: ${i.variantId}`);
    if (i.acceptedQty + (i.rejectedQty || 0) > i.receivedQty) {
      throw new ApiError(400, `Accepted + rejected exceeds received quantity for ${v.sku}`);
    }
    return {
      variantId: v._id,
      productId: v.productId,
      receivedQty: i.receivedQty,
      acceptedQty: i.acceptedQty,
      rejectedQty: i.rejectedQty || 0,
      unitCostMinor: toMinorUnits(i.unitCostLkr),
      batchNumber: i.batchNumber.trim().toUpperCase(),
      manufacturingDate: i.manufacturingDate ? new Date(i.manufacturingDate) : null,
      expiryDate: i.expiryDate ? new Date(i.expiryDate) : null,
    };
  });

  const grnNumber = await generateDocumentNumber(GoodsReceivedNote, 'grnNumber', 'GRN');

  const grn = await GoodsReceivedNote.create({
    grnNumber,
    purchaseOrderId: po._id,
    supplierId: po.supplierId,
    locationId: po.locationId,
    items: grnItems,
    status: 'draft',
    receivedBy: req.user._id,
    supplierInvoiceNumber: supplierInvoiceNumber || '',
    notes: notes || '',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'GRN draft created. Confirm receipt to update inventory.',
    data: serializeGrn(grn.toObject()),
  });
});

const confirmGrn = asyncHandler(async (req, res) => {
  const result = await confirmGrnTransaction(req.params.id, req.user._id);

  await recordAudit({
    userId: req.user._id,
    action: 'GRN_CONFIRMED',
    entityType: 'GoodsReceivedNote',
    entityId: result.grn._id,
    newValue: {
      grnNumber: result.grn.grnNumber,
      poStatus: result.purchaseOrder.status,
    },
    req,
  });

  return sendSuccess(res, {
    message: 'GRN confirmed and inventory batches updated',
    data: {
      grn: serializeGrn(result.grn.toObject()),
      purchaseOrderStatus: result.purchaseOrder.status,
      supplierInvoice: result.supplierInvoice,
    },
  });
});

module.exports = {
  listGrns,
  getGrnById,
  createGrn,
  confirmGrn,
};
