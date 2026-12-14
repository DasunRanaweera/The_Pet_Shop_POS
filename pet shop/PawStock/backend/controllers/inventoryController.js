const mongoose = require('mongoose');
const InventoryBatch = require('../models/InventoryBatch');
const ProductVariant = require('../models/ProductVariant');
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const StockCount = require('../models/StockCount');
const BusinessSetting = require('../models/BusinessSetting');
const Location = require('../models/Location');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { fromMinorUnits } = require('../utils/constants');
const {
  allocateAndDeductStock,
  adjustBatchOrVariantStock,
  receiveBatchStock,
  getDefaultLocationId,
} = require('../services/inventoryService');
const { recordAudit } = require('../services/auditService');

const getInventoryOverview = asyncHandler(async (req, res) => {
  const now = new Date();
  const settings = await BusinessSetting.findOne().lean();
  const warningDays = settings?.expiryWarningDays?.length
    ? Math.max(...settings.expiryWarningDays)
    : 30;
  const nearExpiryThreshold = new Date(now);
  nearExpiryThreshold.setDate(nearExpiryThreshold.getDate() + warningDays);

  const [
    totalProducts,
    variantAgg,
    valuationAgg,
    nearExpiryCount,
    expiredCount,
    damagedAgg,
    recentMovements,
  ] = await Promise.all([
    Product.countDocuments({ isActive: true }),
    ProductVariant.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalVariants: { $sum: 1 },
          totalStockQty: { $sum: '$cachedStockQty' },
          lowStockCount: {
            $sum: { $cond: [{ $lte: ['$cachedStockQty', '$reorderLevel'] }, 1, 0] },
          },
        },
      },
    ]),
    InventoryBatch.aggregate([
      {
        $match: {
          status: 'active',
          remainingQty: { $gt: 0 },
          $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
        },
      },
      {
        $group: {
          _id: null,
          costValueMinor: { $sum: { $multiply: ['$remainingQty', '$costPriceMinor'] } },
          totalUnits: { $sum: '$remainingQty' },
        },
      },
    ]),
    InventoryBatch.countDocuments({
      status: 'active',
      remainingQty: { $gt: 0 },
      expiryDate: { $gt: now, $lte: nearExpiryThreshold },
    }),
    InventoryBatch.countDocuments({
      $or: [{ status: 'expired' }, { status: 'active', remainingQty: { $gt: 0 }, expiryDate: { $lte: now } }],
    }),
    StockMovement.aggregate([
      { $match: { movementType: 'damaged_writeoff' } },
      { $group: { _id: null, damagedQty: { $sum: { $abs: '$quantity' } } } },
    ]),
    StockMovement.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('productId', 'name')
      .populate('variantId', 'variantName sku')
      .populate('performedBy', 'name')
      .lean(),
  ]);

  const v = variantAgg[0] || { totalVariants: 0, totalStockQty: 0, lowStockCount: 0 };
  const val = valuationAgg[0] || { costValueMinor: 0, totalUnits: 0 };

  return sendSuccess(res, {
    message: 'Inventory overview retrieved',
    data: {
      summary: {
        totalProducts,
        totalVariants: v.totalVariants,
        totalStockQty: v.totalStockQty,
        inventoryCostValueLkr: fromMinorUnits(val.costValueMinor),
        lowStockCount: v.lowStockCount,
        nearExpiryCount,
        expiredCount,
        damagedUnitsTotal: damagedAgg[0]?.damagedQty || 0,
      },
      recentMovements: recentMovements.map((m) => ({
        ...m,
        unitCostLkr: fromMinorUnits(m.unitCostMinor),
      })),
    },
  });
});

const listBatches = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
  const variantId = req.query.variantId;
  const status = req.query.status;
  const search = (req.query.search || '').trim();
  const expiryWindowDays = req.query.expiryWindowDays ? Number(req.query.expiryWindowDays) : null;

  const filter = {};
  if (variantId) filter.variantId = variantId;
  if (status) filter.status = status;

  if (search) {
    const matchingProducts = await Product.find({ name: { $regex: search, $options: 'i' } })
      .select('_id')
      .lean();
    const productIds = matchingProducts.map((p) => p._id);
    filter.$or = [
      { batchNumber: { $regex: search, $options: 'i' } },
      ...(productIds.length > 0 ? [{ productId: { $in: productIds } }] : []),
    ];
  }

  const now = new Date();
  if (expiryWindowDays && Number.isFinite(expiryWindowDays)) {
    const end = new Date(now);
    end.setDate(end.getDate() + expiryWindowDays);
    filter.expiryDate = { $gt: now, $lte: end };
    filter.remainingQty = { $gt: 0 };
  }

  const [batches, total] = await Promise.all([
    InventoryBatch.find(filter)
      .populate('productId', 'name petType')
      .populate('variantId', 'variantName sku barcode sellingPriceMinor')
      .populate('supplierId', 'name code')
      .populate('locationId', 'name code')
      .sort({ expiryDate: 1, receivedDate: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    InventoryBatch.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Inventory batches retrieved',
    data: batches.map((b) => ({
      ...b,
      id: b._id,
      costPriceLkr: fromMinorUnits(b.costPriceMinor),
      isExpired: Boolean(b.expiryDate && new Date(b.expiryDate) <= now),
    })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const listLowStock = asyncHandler(async (req, res) => {
  const variants = await ProductVariant.find({
    isActive: true,
    $expr: { $lte: ['$cachedStockQty', '$reorderLevel'] },
  })
    .populate({
      path: 'productId',
      select: 'name categoryId brandId petType',
      populate: [
        { path: 'categoryId', select: 'name' },
        { path: 'brandId', select: 'name' },
      ],
    })
    .sort({ cachedStockQty: 1 })
    .lean();

  return sendSuccess(res, {
    message: 'Low-stock variants retrieved',
    data: variants.map((v) => ({
      ...v,
      id: v._id,
      costPriceLkr: fromMinorUnits(v.costPriceMinor),
      sellingPriceLkr: fromMinorUnits(v.sellingPriceMinor),
    })),
  });
});

const getExpiryBuckets = asyncHandler(async (req, res) => {
  const now = new Date();
  const settings = await BusinessSetting.findOne().lean();
  const windows = (settings?.expiryWarningDays || [30, 60, 90]).sort((a, b) => a - b);
  const maxWindow = Number(req.query.days || windows[windows.length - 1] || 90);
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() + maxWindow);

  const [expired, nearExpiry] = await Promise.all([
    InventoryBatch.find({
      remainingQty: { $gt: 0 },
      $or: [{ status: 'expired' }, { status: 'active', expiryDate: { $lte: now } }],
    })
      .populate('productId', 'name')
      .populate('variantId', 'variantName sku')
      .populate('supplierId', 'name')
      .sort({ expiryDate: 1 })
      .lean(),
    InventoryBatch.find({
      status: 'active',
      remainingQty: { $gt: 0 },
      expiryDate: { $gt: now, $lte: cutoff },
    })
      .populate('productId', 'name')
      .populate('variantId', 'variantName sku')
      .populate('supplierId', 'name')
      .sort({ expiryDate: 1 })
      .lean(),
  ]);

  const serialize = (b) => ({
    ...b,
    id: b._id,
    costPriceLkr: fromMinorUnits(b.costPriceMinor),
    daysRemaining: b.expiryDate
      ? Math.ceil((new Date(b.expiryDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null,
  });

  return sendSuccess(res, {
    message: 'Expiry report retrieved',
    data: {
      warningWindows: windows,
      expired: expired.map(serialize),
      nearExpiry: nearExpiry.map(serialize),
    },
  });
});

const listMovements = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
  const movementType = req.query.movementType;
  const variantId = req.query.variantId;
  const startDate = req.query.startDate;
  const endDate = req.query.endDate;

  const filter = {};
  if (movementType) filter.movementType = movementType;
  if (variantId) filter.variantId = variantId;
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  const [movements, total] = await Promise.all([
    StockMovement.find(filter)
      .populate('productId', 'name')
      .populate('variantId', 'variantName sku')
      .populate('batchId', 'batchNumber expiryDate')
      .populate('locationId', 'name code')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    StockMovement.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Stock movements retrieved',
    data: movements.map((m) => ({
      ...m,
      id: m._id,
      unitCostLkr: fromMinorUnits(m.unitCostMinor),
    })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const getValuation = asyncHandler(async (req, res) => {
  const now = new Date();
  const rows = await InventoryBatch.aggregate([
    {
      $match: {
        status: 'active',
        remainingQty: { $gt: 0 },
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
      },
    },
    {
      $group: {
        _id: '$variantId',
        totalUnits: { $sum: '$remainingQty' },
        totalCostMinor: { $sum: { $multiply: ['$remainingQty', '$costPriceMinor'] } },
      },
    },
    {
      $lookup: {
        from: 'productvariants',
        localField: '_id',
        foreignField: '_id',
        as: 'variant',
      },
    },
    { $unwind: '$variant' },
    {
      $lookup: {
        from: 'products',
        localField: 'variant.productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    { $sort: { totalCostMinor: -1 } },
  ]);

  let grandTotalCostMinor = 0;
  let grandTotalRetailMinor = 0;
  let grandTotalUnits = 0;

  const items = rows.map((r) => {
    const retailMinor = r.totalUnits * (r.variant.sellingPriceMinor || 0);
    grandTotalCostMinor += r.totalCostMinor;
    grandTotalRetailMinor += retailMinor;
    grandTotalUnits += r.totalUnits;
    return {
      variantId: r._id,
      productName: r.product.name,
      variantName: r.variant.variantName,
      sku: r.variant.sku,
      totalUnits: r.totalUnits,
      costValueLkr: fromMinorUnits(r.totalCostMinor),
      retailValueLkr: fromMinorUnits(retailMinor),
    };
  });

  return sendSuccess(res, {
    message: 'Inventory valuation retrieved',
    data: {
      totals: {
        totalUnits: grandTotalUnits,
        totalCostValueLkr: fromMinorUnits(grandTotalCostMinor),
        totalRetailValueLkr: fromMinorUnits(grandTotalRetailMinor),
      },
      items,
    },
  });
});

const createAdjustment = asyncHandler(async (req, res) => {
  const { variantId, batchId, locationId, movementType, quantity, reason } = req.body;
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      result = await adjustBatchOrVariantStock(
        {
          variantId,
          batchId,
          locationId,
          movementType,
          quantity,
          reason,
          performedBy: req.user._id,
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }

  await recordAudit({
    userId: req.user._id,
    action: 'STOCK_ADJUSTMENT',
    entityType: 'ProductVariant',
    entityId: variantId,
    newValue: { movementType, quantity, reason, newQty: result.newQty },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Stock adjustment recorded successfully',
    data: { newStockQty: result.newQty },
  });
});

const transferStock = asyncHandler(async (req, res) => {
  const { variantId, fromLocationId, toLocationId, quantity, reason } = req.body;
  if (fromLocationId === toLocationId) {
    throw new ApiError(400, 'Source and destination locations must be different');
  }

  const [fromLoc, toLoc] = await Promise.all([
    Location.findById(fromLocationId),
    Location.findById(toLocationId),
  ]);
  if (!fromLoc || !toLoc) throw new ApiError(404, 'Location not found');

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const deducted = await allocateAndDeductStock(
        {
          variantId,
          locationId: fromLocationId,
          quantity,
          movementType: 'transfer_out',
          referenceType: 'LocationTransfer',
          reason: reason || `Transfer to ${toLoc.name}`,
          performedBy: req.user._id,
        },
        session
      );

      for (const alloc of deducted.allocations) {
        await receiveBatchStock(
          {
            variantId,
            locationId: toLocationId,
            batchNumber: `${alloc.batchNumber}-TR`,
            quantity: alloc.quantity,
            costPriceMinor: alloc.unitCostMinor,
            movementType: 'transfer_in',
            referenceType: 'LocationTransfer',
            reason: reason || `Transfer from ${fromLoc.name}`,
            performedBy: req.user._id,
          },
          session
        );
      }
    });
  } finally {
    await session.endSession();
  }

  return sendSuccess(res, { message: 'Stock transferred successfully', data: null });
});

const listStockCounts = asyncHandler(async (req, res) => {
  const counts = await StockCount.find()
    .populate('countedBy', 'name')
    .populate('approvedBy', 'name')
    .populate('items.variantId', 'variantName sku')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return sendSuccess(res, { message: 'Stock counts retrieved', data: counts });
});

const createStockCount = asyncHandler(async (req, res) => {
  const { locationId, items } = req.body;
  const resolvedLocationId = locationId || (await getDefaultLocationId());

  const variantIds = items.map((i) => i.variantId);
  const variants = await ProductVariant.find({ _id: { $in: variantIds } }).lean();
  const variantMap = new Map(variants.map((v) => [String(v._id), v]));

  const countItems = items.map((item) => {
    const v = variantMap.get(String(item.variantId));
    if (!v) throw new ApiError(404, `Variant not found: ${item.variantId}`);
    return {
      variantId: v._id,
      systemQty: v.cachedStockQty,
      countedQty: item.countedQty,
      varianceQty: item.countedQty - v.cachedStockQty,
    };
  });

  const seq = (await StockCount.countDocuments()) + 1;
  const countNumber = `CNT-${String(seq).padStart(5, '0')}`;

  const doc = await StockCount.create({
    countNumber,
    locationId: resolvedLocationId,
    items: countItems,
    status: 'in_progress',
    countedBy: req.user._id,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Physical stock count created',
    data: doc,
  });
});

const confirmStockCount = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  let updated;
  try {
    await session.withTransaction(async () => {
      const countDoc = await StockCount.findById(req.params.id).session(session);
      if (!countDoc) throw new ApiError(404, 'Stock count not found');
      if (countDoc.status !== 'in_progress') {
        throw new ApiError(400, `Stock count is already ${countDoc.status}`);
      }

      for (const item of countDoc.items) {
        if (item.varianceQty === 0) continue;
        await adjustBatchOrVariantStock(
          {
            variantId: item.variantId,
            locationId: countDoc.locationId,
            movementType: item.varianceQty > 0 ? 'adjustment_in' : 'adjustment_out',
            quantity: Math.abs(item.varianceQty),
            reason: `Physical stock count reconciliation (${countDoc.countNumber})`,
            referenceType: 'StockCount',
            referenceId: countDoc._id,
            performedBy: req.user._id,
          },
          session
        );
      }

      countDoc.status = 'completed';
      countDoc.approvedBy = req.user._id;
      countDoc.completedAt = new Date();
      await countDoc.save({ session });
      updated = countDoc;
    });
  } finally {
    await session.endSession();
  }

  await recordAudit({
    userId: req.user._id,
    action: 'STOCK_COUNT_CONFIRMED',
    entityType: 'StockCount',
    entityId: updated._id,
    newValue: { countNumber: updated.countNumber },
    req,
  });

  return sendSuccess(res, {
    message: 'Stock count reconciled and inventory updated',
    data: updated,
  });
});

module.exports = {
  getInventoryOverview,
  listBatches,
  listLowStock,
  getExpiryBuckets,
  listMovements,
  getValuation,
  createAdjustment,
  transferStock,
  listStockCounts,
  createStockCount,
  confirmStockCount,
};
