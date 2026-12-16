import { Customer, Payment, PurchaseOrder, Return, SalesOrder, Supplier } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/idGenerator.js';
import { recordAuditLog } from '../services/auditService.js';

// ================= SUPPLIERS =================
export const listSuppliers = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(search, 'i');
    filter.$or = [{ companyName: rx }, { contactPerson: rx }, { code: rx }, { email: rx }];
  }

  const [suppliers, total] = await Promise.all([
    Supplier.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Supplier.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: suppliers,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getSupplierById = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');

  const [purchaseOrders, payments] = await Promise.all([
    PurchaseOrder.find({ supplier: supplier._id })
      .populate('warehouse', 'name code')
      .sort({ createdAt: -1 })
      .limit(25),
    Payment.find({ partyModel: 'Supplier', partyId: supplier._id }).sort({ paidAt: -1 }).limit(25),
  ]);

  return sendSuccess(res, { data: { supplier, purchaseOrders, payments } });
});

export const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.create({
    ...req.body,
    code: (req.body.code || generateCode('SUP').slice(0, 11)).toUpperCase(),
    createdBy: req.user._id,
  });

  await recordAuditLog({
    user: req.user,
    action: 'SUPPLIER_CREATED',
    resourceType: 'Supplier',
    resourceId: supplier._id,
    summary: `Added supplier ${supplier.companyName} (${supplier.code})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Supplier created', data: supplier });
});

export const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!supplier) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');
  return sendSuccess(res, { message: 'Supplier updated', data: supplier });
});

// ================= CUSTOMERS =================
export const listCustomers = asyncHandler(async (req, res) => {
  const { search, status, customerType } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (status) filter.status = status;
  if (customerType) filter.customerType = customerType;
  if (search) {
    const rx = new RegExp(search, 'i');
    filter.$or = [{ name: rx }, { companyName: rx }, { phone: rx }, { code: rx }, { email: rx }];
  }

  const [customers, total] = await Promise.all([
    Customer.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Customer.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: customers,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

  const [salesOrders, payments, returns] = await Promise.all([
    SalesOrder.find({ customer: customer._id })
      .populate('warehouse', 'name code')
      .sort({ createdAt: -1 })
      .limit(25),
    Payment.find({ partyModel: 'Customer', partyId: customer._id }).sort({ paidAt: -1 }).limit(25),
    Return.find({ salesOrder: { $in: await SalesOrder.find({ customer: customer._id }).distinct('_id') } })
      .sort({ createdAt: -1 })
      .limit(20),
  ]);

  return sendSuccess(res, { data: { customer, salesOrders, payments, returns } });
});

export const createCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.create({
    ...req.body,
    code: (req.body.code || generateCode('CUS').slice(0, 11)).toUpperCase(),
    createdBy: req.user._id,
  });

  await recordAuditLog({
    user: req.user,
    action: 'CUSTOMER_CREATED',
    resourceType: 'Customer',
    resourceId: customer._id,
    summary: `Registered customer ${customer.name} (${customer.code})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Customer created', data: customer });
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');
  return sendSuccess(res, { message: 'Customer updated', data: customer });
});
