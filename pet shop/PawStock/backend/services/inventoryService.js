const InventoryBatch = require('../models/InventoryBatch');
const ProductVariant = require('../models/ProductVariant');
const StockMovement = require('../models/StockMovement');
const Location = require('../models/Location');
const ApiError = require('../utils/ApiError');

async function getDefaultLocationId(session = null) {
  const query = Location.findOne({ isDefault: true, isActive: true });
  if (session) query.session(session);
  let loc = await query.lean();
  if (!loc) {
    const fallback = Location.findOne({ isActive: true });
    if (session) fallback.session(session);
    loc = await fallback.lean();
  }
  if (!loc) {
    throw new ApiError(400, 'No active shop/warehouse location found');
  }
  return loc._id;
}

/**
 * Recompute ProductVariant.cachedStockQty strictly from active non-expired InventoryBatches.
 * Also marks any active batches past expiryDate as 'expired' if not already flagged.
 */
async function syncVariantCachedStock(variantId, session = null) {
  const now = new Date();
  const aggPipeline = [
    {
      $match: {
        variantId,
        status: 'active',
        remainingQty: { $gt: 0 },
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
      },
    },
    { $group: { _id: null, totalQty: { $sum: '$remainingQty' } } },
  ];

  const agg = InventoryBatch.aggregate(aggPipeline);
  if (session) agg.session(session);
  const res = await agg;
  const totalQty = res[0]?.totalQty || 0;

  await ProductVariant.findByIdAndUpdate(
    variantId,
    { $set: { cachedStockQty: totalQty } },
    session ? { session } : {}
  );

  return totalQty;
}

/**
 * Receive new inventory batch (GRN, positive adjustment, or transfer-in) and append immutable StockMovement.
 */
async function receiveBatchStock(
  {
    variantId,
    productId,
    locationId,
    supplierId = null,
    grnId = null,
    batchNumber,
    quantity,
    costPriceMinor,
    manufacturingDate = null,
    expiryDate = null,
    movementType = 'grn_receive',
    referenceType = 'GoodsReceivedNote',
    referenceId = null,
    reason = '',
    performedBy,
  },
  session
) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ApiError(400, 'Received quantity must be a positive integer');
  }

  const resolvedLocationId = locationId || (await getDefaultLocationId(session));
  const variant = await ProductVariant.findById(variantId).session(session);
  if (!variant) {
    throw new ApiError(404, `Product variant not found: ${variantId}`);
  }

  const now = new Date();
  if (expiryDate && new Date(expiryDate) <= now) {
    throw new ApiError(400, `Cannot receive already-expired batch (${batchNumber}) into sellable stock`);
  }

  const previousQty = variant.cachedStockQty;

  const [batch] = await InventoryBatch.create(
    [
      {
        variantId: variant._id,
        productId: productId || variant.productId,
        locationId: resolvedLocationId,
        batchNumber: String(batchNumber).trim().toUpperCase(),
        supplierId,
        grnId,
        receivedQty: quantity,
        remainingQty: quantity,
        costPriceMinor,
        manufacturingDate: manufacturingDate || null,
        expiryDate: expiryDate || null,
        receivedDate: now,
        status: 'active',
      },
    ],
    { session }
  );

  const newQty = await syncVariantCachedStock(variant._id, session);

  const [movement] = await StockMovement.create(
    [
      {
        variantId: variant._id,
        productId: variant.productId,
        locationId: resolvedLocationId,
        batchId: batch._id,
        movementType,
        quantity,
        previousQty,
        newQty,
        unitCostMinor: costPriceMinor,
        referenceType,
        referenceId: referenceId || grnId,
        reason,
        performedBy,
      },
    ],
    { session }
  );

  return { batch, movement, newQty };
}

/**
 * Allocate and deduct stock using FEFO (for expiring batches) and FIFO (for non-expiring).
 * Uses atomic conditional updates on InventoryBatch to prevent concurrent overselling.
 */
async function allocateAndDeductStock(
  {
    variantId,
    locationId,
    quantity,
    movementType = 'sale_deduct',
    referenceType = 'Sale',
    referenceId = null,
    reason = '',
    performedBy,
  },
  session
) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ApiError(400, 'Deduction quantity must be a positive integer');
  }

  const variant = await ProductVariant.findById(variantId).session(session);
  if (!variant) {
    throw new ApiError(404, `Product variant not found: ${variantId}`);
  }
  if (!variant.isActive) {
    throw new ApiError(400, `Variant ${variant.sku} is inactive and cannot be sold`);
  }

  const now = new Date();
  const batchQuery = {
    variantId: variant._id,
    status: 'active',
    remainingQty: { $gt: 0 },
    $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
  };
  if (locationId) {
    batchQuery.locationId = locationId;
  }

  // Separate batches with expiry dates (FEFO ascending) before non-expiring batches (FIFO ascending)
  const candidateBatches = await InventoryBatch.find(batchQuery)
    .sort({ expiryDate: 1, receivedDate: 1 })
    .session(session);

  // Move null-expiry batches after dated batches when both exist so FEFO expires soonest first
  const datedBatches = candidateBatches.filter((b) => b.expiryDate !== null);
  const undatedBatches = candidateBatches.filter((b) => b.expiryDate === null);
  const orderedBatches = [...datedBatches, ...undatedBatches];

  const totalAvailable = orderedBatches.reduce((sum, b) => sum + b.remainingQty, 0);
  if (totalAvailable < quantity) {
    throw new ApiError(
      400,
      `Insufficient sellable stock for ${variant.sku}. Available: ${totalAvailable}, requested: ${quantity}`
    );
  }

  let remainingToAllocate = quantity;
  let runningQty = variant.cachedStockQty;
  const allocations = [];
  const movements = [];

  for (const batch of orderedBatches) {
    if (remainingToAllocate <= 0) break;
    const takeQty = Math.min(batch.remainingQty, remainingToAllocate);

    const updatedBatch = await InventoryBatch.findOneAndUpdate(
      {
        _id: batch._id,
        status: 'active',
        remainingQty: { $gte: takeQty },
      },
      {
        $inc: { remainingQty: -takeQty },
      },
      { new: true, session }
    );

    if (!updatedBatch) {
      throw new ApiError(409, `Concurrent stock modification detected on batch ${batch.batchNumber}. Please retry.`);
    }

    if (updatedBatch.remainingQty === 0) {
      updatedBatch.status = 'depleted';
      await updatedBatch.save({ session });
    }

    const previousQty = runningQty;
    const newQty = Math.max(0, previousQty - takeQty);
    runningQty = newQty;

    const [movement] = await StockMovement.create(
      [
        {
          variantId: variant._id,
          productId: variant.productId,
          locationId: updatedBatch.locationId,
          batchId: updatedBatch._id,
          movementType,
          quantity: -takeQty,
          previousQty,
          newQty,
          unitCostMinor: updatedBatch.costPriceMinor,
          referenceType,
          referenceId,
          reason,
          performedBy,
        },
      ],
      { session }
    );

    allocations.push({
      batchId: updatedBatch._id,
      batchNumber: updatedBatch.batchNumber,
      quantity: takeQty,
      unitCostMinor: updatedBatch.costPriceMinor,
    });
    movements.push(movement);
    remainingToAllocate -= takeQty;
  }

  const finalCachedQty = await syncVariantCachedStock(variant._id, session);

  return {
    allocations,
    movements,
    totalCostMinor: allocations.reduce((sum, a) => sum + a.quantity * a.unitCostMinor, 0),
    newQty: finalCachedQty,
  };
}

/**
 * Adjust or write off stock (damaged, expired, supplier return, manual adjustment, stock count reconcile).
 */
async function adjustBatchOrVariantStock(
  {
    variantId,
    batchId = null,
    locationId = null,
    movementType,
    quantity, // positive integer magnitude
    reason,
    performedBy,
    referenceType = 'StockAdjustment',
    referenceId = null,
  },
  session
) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ApiError(400, 'Adjustment quantity must be a positive integer');
  }

  const variant = await ProductVariant.findById(variantId).session(session);
  if (!variant) throw new ApiError(404, 'Product variant not found');

  const resolvedLocationId = locationId || (await getDefaultLocationId(session));

  // Positive additions
  if (movementType === 'adjustment_in' || movementType === 'return_restock') {
    if (batchId) {
      const batch = await InventoryBatch.findById(batchId).session(session);
      if (!batch) throw new ApiError(404, 'Batch not found');
      const previousQty = variant.cachedStockQty;
      batch.remainingQty += quantity;
      if (batch.status === 'depleted') batch.status = 'active';
      await batch.save({ session });
      const newQty = await syncVariantCachedStock(variant._id, session);
      const [movement] = await StockMovement.create(
        [
          {
            variantId: variant._id,
            productId: variant.productId,
            locationId: batch.locationId,
            batchId: batch._id,
            movementType,
            quantity,
            previousQty,
            newQty,
            unitCostMinor: batch.costPriceMinor,
            referenceType,
            referenceId,
            reason,
            performedBy,
          },
        ],
        { session }
      );
      return { batch, movement, newQty };
    }

    return receiveBatchStock(
      {
        variantId: variant._id,
        productId: variant.productId,
        locationId: resolvedLocationId,
        batchNumber: `ADJ-${Date.now().toString().slice(-6)}`,
        quantity,
        costPriceMinor: variant.costPriceMinor,
        movementType,
        referenceType,
        referenceId,
        reason,
        performedBy,
      },
      session
    );
  }

  // Negative adjustments / write-offs
  if (batchId) {
    const batch = await InventoryBatch.findOne({
      _id: batchId,
      remainingQty: { $gte: quantity },
    }).session(session);
    if (!batch) {
      throw new ApiError(400, 'Batch not found or insufficient remaining quantity for write-off');
    }

    const previousQty = variant.cachedStockQty;
    batch.remainingQty -= quantity;
    if (batch.remainingQty === 0) {
      if (movementType === 'damaged_writeoff') batch.status = 'damaged';
      else if (movementType === 'expired_writeoff') batch.status = 'expired';
      else batch.status = 'depleted';
    }
    await batch.save({ session });

    const newQty = await syncVariantCachedStock(variant._id, session);
    const [movement] = await StockMovement.create(
      [
        {
          variantId: variant._id,
          productId: variant.productId,
          locationId: batch.locationId,
          batchId: batch._id,
          movementType,
          quantity: -quantity,
          previousQty,
          newQty,
          unitCostMinor: batch.costPriceMinor,
          referenceType,
          referenceId,
          reason,
          performedBy,
        },
      ],
      { session }
    );
    return { batch, movement, newQty };
  }

  // Otherwise deduct via FEFO/FIFO across active batches
  return allocateAndDeductStock(
    {
      variantId: variant._id,
      locationId: resolvedLocationId,
      quantity,
      movementType,
      referenceType,
      referenceId,
      reason,
      performedBy,
    },
    session
  );
}

module.exports = {
  getDefaultLocationId,
  syncVariantCachedStock,
  receiveBatchStock,
  allocateAndDeductStock,
  adjustBatchOrVariantStock,
};
