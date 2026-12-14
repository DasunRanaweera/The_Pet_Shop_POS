const PurchaseOrder = require('../models/PurchaseOrder');
const Supplier = require('../models/Supplier');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { fromMinorUnits } = require('../utils/constants');
const {
  generateDocumentNumber,
  buildOrderItemsAndTotals,
} = require('../services/purchaseService');
const { getDefaultLocationId } = require('../services/inventoryService');
const { recordAudit } = require('../services/auditService');

function serializePO(po) {
  return {
    ...po,
    id: po._id,
    subtotalLkr: fromMinorUnits(po.subtotalMinor),
    discountLkr: fromMinorUnits(po.discountMinor),
    transportChargeLkr: fromMinorUnits(po.transportChargeMinor),
    totalLkr: fromMinorUnits(po.totalMinor),
    items: (po.items || []).map((i) => ({
      ...i,
      unitCostLkr: fromMinorUnits(i.unitCostMinor),
      lineTotalLkr: fromMinorUnits(i.lineTotalMinor),
    })),
  };
}

const listPurchaseOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
  const status = req.query.status;
  const supplierId = req.query.supplierId;

  const filter = {};
  if (status) filter.status = status;
  if (supplierId) filter.supplierId = supplierId;

  const [orders, total] = await Promise.all([
    PurchaseOrder.find(filter)
      .populate('supplierId', 'name code phone')
      .populate('locationId', 'name code')
      .populate('createdBy', 'name')
      .populate('approvedBy', 'name')
      .populate('items.productId', 'name')
      .populate('items.variantId', 'variantName sku')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    PurchaseOrder.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Purchase orders retrieved',
    data: orders.map(serializePO),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getPurchaseOrderById = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id)
    .populate('supplierId', 'name code phone email address')
    .populate('locationId', 'name code')
    .populate('createdBy', 'name')
    .populate('approvedBy', 'name')
    .populate('items.productId', 'name')
    .populate('items.variantId', 'variantName sku barcode cachedStockQty')
    .lean();

  if (!po) throw new ApiError(404, 'Purchase order not found');

  return sendSuccess(res, {
    message: 'Purchase order retrieved',
    data: serializePO(po),
  });
});

const createPurchaseOrder = asyncHandler(async (req, res) => {
  const { supplierId, locationId, items, discountLkr, transportChargeLkr, expectedDeliveryDate, notes } =
    req.body;

  const supplier = await Supplier.findById(supplierId);
  if (!supplier || !supplier.isActive) {
    throw new ApiError(404, 'Active supplier not found');
  }

  const resolvedLocationId = locationId || (await getDefaultLocationId());
  const { resolvedItems, subtotalMinor, discountMinor, transportChargeMinor, totalMinor } =
    await buildOrderItemsAndTotals(items, discountLkr, transportChargeLkr);

  const poNumber = await generateDocumentNumber(PurchaseOrder, 'poNumber', 'PO');

  // IMPORTANT: Creating a PO never increases inventory. Only confirmed GRNs increase stock.
  const po = await PurchaseOrder.create({
    poNumber,
    supplierId: supplier._id,
    locationId: resolvedLocationId,
    items: resolvedItems,
    subtotalMinor,
    discountMinor,
    transportChargeMinor,
    totalMinor,
    status: 'draft',
    expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null,
    notes,
    createdBy: req.user._id,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'PO_CREATED',
    entityType: 'PurchaseOrder',
    entityId: po._id,
    newValue: { poNumber, totalMinor },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Purchase order draft created',
    data: serializePO(po.toObject()),
  });
});

const updateDraftPurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new ApiError(404, 'Purchase order not found');
  if (po.status !== 'draft') {
    throw new ApiError(400, 'Only draft purchase orders can be edited');
  }

  const { supplierId, items, discountLkr, transportChargeLkr, expectedDeliveryDate, notes } = req.body;
  if (supplierId) po.supplierId = supplierId;
  if (expectedDeliveryDate !== undefined) {
    po.expectedDeliveryDate = expectedDeliveryDate ? new Date(expectedDeliveryDate) : null;
  }
  if (notes !== undefined) po.notes = notes;

  if (items) {
    const totals = await buildOrderItemsAndTotals(items, discountLkr, transportChargeLkr);
    po.items = totals.resolvedItems;
    po.subtotalMinor = totals.subtotalMinor;
    po.discountMinor = totals.discountMinor;
    po.transportChargeMinor = totals.transportChargeMinor;
    po.totalMinor = totals.totalMinor;
  }

  await po.save();
  return sendSuccess(res, {
    message: 'Purchase order updated',
    data: serializePO(po.toObject()),
  });
});

const submitPurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new ApiError(404, 'Purchase order not found');
  if (po.status !== 'draft') {
    throw new ApiError(400, `Cannot submit purchase order with status "${po.status}"`);
  }

  po.status = 'submitted';
  await po.save();

  return sendSuccess(res, {
    message: 'Purchase order submitted for approval',
    data: serializePO(po.toObject()),
  });
});

const approvePurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new ApiError(404, 'Purchase order not found');
  if (!['draft', 'submitted'].includes(po.status)) {
    throw new ApiError(400, `Cannot approve purchase order with status "${po.status}"`);
  }

  po.status = 'approved';
  po.approvedBy = req.user._id;
  po.approvedAt = new Date();
  await po.save();

  await recordAudit({
    userId: req.user._id,
    action: 'PO_APPROVED',
    entityType: 'PurchaseOrder',
    entityId: po._id,
    newValue: { poNumber: po.poNumber, status: 'approved' },
    req,
  });

  return sendSuccess(res, {
    message: 'Purchase order approved and ready for goods receiving',
    data: serializePO(po.toObject()),
  });
});

const cancelPurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new ApiError(404, 'Purchase order not found');
  if (['partially_received', 'fully_received', 'cancelled'].includes(po.status)) {
    throw new ApiError(400, `Cannot cancel purchase order with status "${po.status}"`);
  }

  po.status = 'cancelled';
  await po.save();

  await recordAudit({
    userId: req.user._id,
    action: 'PO_CANCELLED',
    entityType: 'PurchaseOrder',
    entityId: po._id,
    newValue: { poNumber: po.poNumber, status: 'cancelled' },
    req,
  });

  return sendSuccess(res, {
    message: 'Purchase order cancelled',
    data: serializePO(po.toObject()),
  });
});

module.exports = {
  listPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updateDraftPurchaseOrder,
  submitPurchaseOrder,
  approvePurchaseOrder,
  cancelPurchaseOrder,
};
