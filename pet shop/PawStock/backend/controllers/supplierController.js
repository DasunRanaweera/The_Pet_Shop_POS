const mongoose = require('mongoose');
const Supplier = require('../models/Supplier');
const SupplierInvoice = require('../models/SupplierInvoice');
const PurchaseOrder = require('../models/PurchaseOrder');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { toMinorUnits, fromMinorUnits } = require('../utils/constants');
const { generateDocumentNumber } = require('../services/purchaseService');
const { recordAudit } = require('../services/auditService');

function serializeSupplier(s) {
  return {
    ...s,
    id: s._id,
    creditLimitLkr: fromMinorUnits(s.creditLimitMinor || 0),
    openingBalanceLkr: fromMinorUnits(s.openingBalanceMinor || 0),
    currentBalanceLkr: fromMinorUnits(s.currentBalanceMinor || 0),
  };
}

const listSuppliers = asyncHandler(async (req, res) => {
  const search = (req.query.search || '').trim();
  const isActive = req.query.isActive;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));

  const filter = {};
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { companyName: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { contactPerson: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }
  if (isActive === 'true' || isActive === 'false') {
    filter.isActive = isActive === 'true';
  }

  const [suppliers, total] = await Promise.all([
    Supplier.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Supplier.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Suppliers retrieved',
    data: suppliers.map(serializeSupplier),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const createSupplier = asyncHandler(async (req, res) => {
  const payload = req.body;
  const code = payload.code
    ? payload.code.trim().toUpperCase()
    : await generateDocumentNumber(Supplier, 'code', 'SUP');

  if (await Supplier.exists({ code })) {
    throw new ApiError(409, `Supplier code already exists: ${code}`);
  }

  const openingMinor = toMinorUnits(payload.openingBalanceLkr || 0);
  const supplier = await Supplier.create({
    name: payload.name,
    companyName: payload.companyName || '',
    code,
    contactPerson: payload.contactPerson || '',
    phone: payload.phone,
    email: payload.email || '',
    address: payload.address || '',
    businessRegNo: payload.businessRegNo || '',
    paymentTermsDays: payload.paymentTermsDays ?? 30,
    creditLimitMinor: toMinorUnits(payload.creditLimitLkr || 0),
    openingBalanceMinor: openingMinor,
    currentBalanceMinor: openingMinor,
    notes: payload.notes || '',
    isActive: payload.isActive ?? true,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'SUPPLIER_CREATED',
    entityType: 'Supplier',
    entityId: supplier._id,
    newValue: { name: supplier.name, code: supplier.code },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Supplier registered successfully',
    data: serializeSupplier(supplier.toObject()),
  });
});

const getSupplierById = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id).lean();
  if (!supplier) throw new ApiError(404, 'Supplier not found');

  const [products, purchaseOrders, invoices] = await Promise.all([
    Product.find({ defaultSupplierId: supplier._id, isActive: true }).select('name petType').lean(),
    PurchaseOrder.find({ supplierId: supplier._id }).sort({ createdAt: -1 }).limit(20).lean(),
    SupplierInvoice.find({ supplierId: supplier._id }).sort({ issuedAt: -1 }).limit(20).lean(),
  ]);

  return sendSuccess(res, {
    message: 'Supplier details retrieved',
    data: {
      ...serializeSupplier(supplier),
      products,
      purchaseOrders: purchaseOrders.map((po) => ({
        ...po,
        totalLkr: fromMinorUnits(po.totalMinor),
      })),
      invoices: invoices.map((inv) => ({
        ...inv,
        totalLkr: fromMinorUnits(inv.totalMinor),
        paidLkr: fromMinorUnits(inv.paidMinor),
        balanceDueLkr: fromMinorUnits(inv.balanceDueMinor),
      })),
    },
  });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new ApiError(404, 'Supplier not found');

  const p = req.body;
  const fields = [
    'name',
    'companyName',
    'contactPerson',
    'phone',
    'email',
    'address',
    'businessRegNo',
    'paymentTermsDays',
    'notes',
    'isActive',
  ];
  for (const f of fields) {
    if (p[f] !== undefined) supplier[f] = p[f];
  }
  if (p.creditLimitLkr !== undefined) {
    supplier.creditLimitMinor = toMinorUnits(p.creditLimitLkr);
  }
  await supplier.save();

  return sendSuccess(res, {
    message: 'Supplier updated successfully',
    data: serializeSupplier(supplier.toObject()),
  });
});

const listSupplierInvoices = asyncHandler(async (req, res) => {
  const supplierId = req.query.supplierId;
  const status = req.query.status;

  const filter = {};
  if (supplierId) filter.supplierId = supplierId;
  if (status) filter.status = status;

  const invoices = await SupplierInvoice.find(filter)
    .populate('supplierId', 'name code phone')
    .populate('purchaseOrderId', 'poNumber')
    .populate('grnId', 'grnNumber')
    .sort({ issuedAt: -1 })
    .limit(100)
    .lean();

  return sendSuccess(res, {
    message: 'Supplier invoices retrieved',
    data: invoices.map((inv) => ({
      ...inv,
      id: inv._id,
      totalLkr: fromMinorUnits(inv.totalMinor),
      paidLkr: fromMinorUnits(inv.paidMinor),
      balanceDueLkr: fromMinorUnits(inv.balanceDueMinor),
    })),
  });
});

const recordSupplierPayment = asyncHandler(async (req, res) => {
  const { supplierInvoiceId, amountLkr, method, paymentReference } = req.body;
  const amountMinor = toMinorUnits(amountLkr);

  const session = await mongoose.startSession();
  let paymentDoc;
  let updatedSupplier;

  try {
    await session.withTransaction(async () => {
      const supplier = await Supplier.findById(req.params.id).session(session);
      if (!supplier) throw new ApiError(404, 'Supplier not found');

      let invoice = null;
      if (supplierInvoiceId) {
        invoice = await SupplierInvoice.findOne({
          _id: supplierInvoiceId,
          supplierId: supplier._id,
        }).session(session);
        if (!invoice) throw new ApiError(404, 'Supplier invoice not found');
        if (amountMinor > invoice.balanceDueMinor) {
          throw new ApiError(
            400,
            `Payment exceeds invoice balance due (${fromMinorUnits(invoice.balanceDueMinor)} LKR)`
          );
        }
        invoice.paidMinor += amountMinor;
        invoice.balanceDueMinor -= amountMinor;
        invoice.status = invoice.balanceDueMinor === 0 ? 'paid' : 'partially_paid';
        await invoice.save({ session });
      }

      supplier.currentBalanceMinor = Math.max(0, supplier.currentBalanceMinor - amountMinor);
      await supplier.save({ session });
      updatedSupplier = supplier;

      const txId = `SPAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const [pay] = await Payment.create(
        [
          {
            transactionId: txId,
            referenceType: invoice ? 'supplier_invoice' : 'purchase',
            referenceId: invoice ? invoice._id : supplier._id,
            method,
            amountMinor,
            status: 'paid',
            paymentReference: paymentReference || '',
            recordedBy: req.user._id,
            paidAt: new Date(),
          },
        ],
        { session }
      );
      paymentDoc = pay;
    });
  } finally {
    await session.endSession();
  }

  await recordAudit({
    userId: req.user._id,
    action: 'SUPPLIER_PAYMENT_RECORDED',
    entityType: 'Supplier',
    entityId: updatedSupplier._id,
    newValue: { amountMinor, method, supplierInvoiceId },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Supplier payment recorded successfully',
    data: {
      payment: paymentDoc,
      supplierBalanceLkr: fromMinorUnits(updatedSupplier.currentBalanceMinor),
    },
  });
});

module.exports = {
  listSuppliers,
  createSupplier,
  getSupplierById,
  updateSupplier,
  listSupplierInvoices,
  recordSupplierPayment,
};
