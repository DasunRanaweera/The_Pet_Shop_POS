const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBatch = require('../models/InventoryBatch');
const PurchaseOrder = require('../models/PurchaseOrder');
const Supplier = require('../models/Supplier');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const BusinessSetting = require('../models/BusinessSetting');
const { fromMinorUnits } = require('../utils/constants');

function resolveDateRange(range = 'thisMonth', startDateStr, endDateStr) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  switch (range) {
    case 'today':
      return { start: startOfToday, end: endOfToday };
    case 'yesterday': {
      const start = new Date(startOfToday);
      start.setDate(start.getDate() - 1);
      const end = new Date(endOfToday);
      end.setDate(end.getDate() - 1);
      return { start, end };
    }
    case 'last7days': {
      const start = new Date(startOfToday);
      start.setDate(start.getDate() - 6);
      return { start, end: endOfToday };
    }
    case 'last30days': {
      const start = new Date(startOfToday);
      start.setDate(start.getDate() - 29);
      return { start, end: endOfToday };
    }
    case 'custom': {
      const start = startDateStr ? new Date(startDateStr) : startOfToday;
      const end = endDateStr ? new Date(endDateStr) : endOfToday;
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
    case 'thisMonth':
    default: {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { start, end: endOfToday };
    }
  }
}

async function getDashboardOverview({ range = 'thisMonth', startDate, endDate } = {}) {
  const now = new Date();
  const { start, end } = resolveDateRange(range, startDate, endDate);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

  const settings = await BusinessSetting.findOne().lean();
  const warningDays = settings?.expiryWarningDays?.length
    ? Math.max(...settings.expiryWarningDays)
    : 30;
  const nearExpiryThreshold = new Date(now);
  nearExpiryThreshold.setDate(nearExpiryThreshold.getDate() + warningDays);

  const [
    totalProducts,
    variantStats,
    batchValuation,
    nearExpiryCount,
    expiredCount,
    pendingPurchaseOrdersCount,
    supplierPayablesAgg,
    todaySalesAgg,
    monthlySalesAgg,
    rangeSalesAgg,
    rangeExpensesAgg,
    recentSales,
    recentPurchases,
    lowStockItems,
    expiringBatches,
    dailySalesChart,
    salesByCategoryChart,
  ] = await Promise.all([
    Product.countDocuments({ isActive: true }),
    ProductVariant.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalVariants: { $sum: 1 },
          totalInventoryQty: { $sum: '$cachedStockQty' },
          lowStockCount: {
            $sum: {
              $cond: [{ $lte: ['$cachedStockQty', '$reorderLevel'] }, 1, 0],
            },
          },
        },
      },
    ]),
    InventoryBatch.aggregate([
      { $match: { status: 'active', remainingQty: { $gt: 0 } } },
      {
        $group: {
          _id: null,
          totalCostValueMinor: { $sum: { $multiply: ['$remainingQty', '$costPriceMinor'] } },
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
      remainingQty: { $gt: 0 },
      $or: [{ status: 'expired' }, { expiryDate: { $lte: now } }],
    }),
    PurchaseOrder.countDocuments({
      status: { $in: ['submitted', 'approved', 'partially_received'] },
    }),
    Supplier.aggregate([
      { $match: { isActive: true, currentBalanceMinor: { $gt: 0 } } },
      { $group: { _id: null, totalPayablesMinor: { $sum: '$currentBalanceMinor' } } },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: startOfToday, $lte: now } } },
      {
        $group: {
          _id: null,
          totalSalesMinor: { $sum: '$totalMinor' },
          totalCostMinor: { $sum: '$totalCostMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: startOfMonth, $lte: now } } },
      {
        $group: {
          _id: null,
          totalSalesMinor: { $sum: '$totalMinor' },
          totalCostMinor: { $sum: '$totalCostMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: null,
          totalSalesMinor: { $sum: '$totalMinor' },
          totalCostMinor: { $sum: '$totalCostMinor' },
          count: { $sum: 1 },
        },
      },
    ]),
    Expense.aggregate([
      { $match: { isReversed: false, expenseDate: { $gte: start, $lte: end } } },
      { $group: { _id: null, totalExpensesMinor: { $sum: '$amountMinor' } } },
    ]),
    Sale.find({ status: { $ne: 'cancelled' } })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('customerId', 'name')
      .populate('cashierId', 'name')
      .lean(),
    PurchaseOrder.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('supplierId', 'name')
      .lean(),
    ProductVariant.find({
      isActive: true,
      $expr: { $lte: ['$cachedStockQty', '$reorderLevel'] },
    })
      .sort({ cachedStockQty: 1 })
      .limit(6)
      .populate('productId', 'name')
      .lean(),
    InventoryBatch.find({
      status: 'active',
      remainingQty: { $gt: 0 },
      expiryDate: { $ne: null, $lte: nearExpiryThreshold },
    })
      .sort({ expiryDate: 1 })
      .limit(6)
      .populate('productId', 'name')
      .populate('variantId', 'variantName sku')
      .lean(),
    Sale.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: settings?.timezone || 'Asia/Colombo',
            },
          },
          revenueMinor: { $sum: '$totalMinor' },
          costMinor: { $sum: '$totalCostMinor' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'categories',
          localField: 'product.categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$category.name', 'Uncategorized'] },
          totalMinor: { $sum: '$items.lineTotalMinor' },
          qty: { $sum: '$items.quantity' },
        },
      },
      { $sort: { totalMinor: -1 } },
      { $limit: 6 },
    ]),
  ]);

  const vStat = variantStats[0] || { totalVariants: 0, totalInventoryQty: 0, lowStockCount: 0 };
  const valStat = batchValuation[0] || { totalCostValueMinor: 0, totalUnits: 0 };
  const todaySale = todaySalesAgg[0] || { totalSalesMinor: 0, totalCostMinor: 0, count: 0 };
  const monthSale = monthlySalesAgg[0] || { totalSalesMinor: 0, totalCostMinor: 0, count: 0 };
  const rangeSale = rangeSalesAgg[0] || { totalSalesMinor: 0, totalCostMinor: 0, count: 0 };
  const rangeExp = rangeExpensesAgg[0] || { totalExpensesMinor: 0 };

  return {
    filter: { range, startDate: start, endDate: end },
    kpis: {
      totalProducts,
      totalVariants: vStat.totalVariants,
      totalInventoryQty: vStat.totalInventoryQty,
      inventoryCostValue: fromMinorUnits(valStat.totalCostValueMinor),
      todaySales: fromMinorUnits(todaySale.totalSalesMinor),
      todayOrders: todaySale.count,
      monthlySales: fromMinorUnits(monthSale.totalSalesMinor),
      todayGrossProfit: fromMinorUnits(todaySale.totalSalesMinor - todaySale.totalCostMinor),
      rangeSales: fromMinorUnits(rangeSale.totalSalesMinor),
      rangeGrossProfit: fromMinorUnits(rangeSale.totalSalesMinor - rangeSale.totalCostMinor),
      totalExpenses: fromMinorUnits(rangeExp.totalExpensesMinor),
      lowStockCount: vStat.lowStockCount,
      nearExpiryCount,
      expiredCount,
      pendingPurchaseOrdersCount,
      outstandingSupplierPayments: fromMinorUnits(supplierPayablesAgg[0]?.totalPayablesMinor || 0),
    },
    charts: {
      dailySales: dailySalesChart.map((d) => ({
        date: d._id,
        revenue: fromMinorUnits(d.revenueMinor),
        cost: fromMinorUnits(d.costMinor),
        profit: fromMinorUnits(d.revenueMinor - d.costMinor),
        orders: d.orders,
      })),
      salesByCategory: salesByCategoryChart.map((c) => ({
        category: c._id,
        revenue: fromMinorUnits(c.totalMinor),
        qty: c.qty,
      })),
    },
    alerts: {
      lowStockItems: lowStockItems.map((item) => ({
        id: item._id,
        productName: item.productId?.name || 'Unknown Product',
        variantName: item.variantName,
        sku: item.sku,
        stockQty: item.cachedStockQty,
        reorderLevel: item.reorderLevel,
      })),
      expiringBatches: expiringBatches.map((b) => ({
        id: b._id,
        productName: b.productId?.name || 'Unknown Product',
        variantName: b.variantId?.variantName || '',
        sku: b.variantId?.sku || '',
        batchNumber: b.batchNumber,
        remainingQty: b.remainingQty,
        expiryDate: b.expiryDate,
      })),
    },
    recentSales: recentSales.map((s) => ({
      id: s._id,
      saleNumber: s.saleNumber,
      invoiceNumber: s.invoiceNumber,
      customerName: s.customerId?.name || 'Walk-in Customer',
      cashierName: s.cashierId?.name || '',
      total: fromMinorUnits(s.totalMinor),
      status: s.status,
      createdAt: s.createdAt,
    })),
    recentPurchases: recentPurchases.map((po) => ({
      id: po._id,
      poNumber: po.poNumber,
      supplierName: po.supplierId?.name || '',
      total: fromMinorUnits(po.totalMinor),
      status: po.status,
      createdAt: po.createdAt,
    })),
  };
}

module.exports = { getDashboardOverview };
