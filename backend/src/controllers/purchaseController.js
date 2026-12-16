import { runInTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import {
  ApprovalRequest,
  Payment,
  Product,
  PurchaseOrder,
  Setting,
  Supplier,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/idGenerator.js';
import { APPROVAL_TYPES, MOVEMENT_TYPES, PO_STATUS, ROLES, roundCurrency } from '../utils/constants.js';
import { assertWarehouseAccess, getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { applyStockMovement } from '../services/inventoryService.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRolesAndWarehouse } from '../services/notificationService.js';

export const listPurchaseOrders = asyncHandler(async (req, res) => {
  const { status, warehouse, supplier } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (status) filter.status = status;
  if (supplier) filter.supplier = supplier;

  if (req.user.role !== ROLES.ADMIN) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
  } else if (warehouse) {
    filter.warehouse = warehouse;
  }

  const [orders, total] = await Promise.all([
    PurchaseOrder.find(filter)
      .populate('supplier', 'companyName code phone email')
      .populate('warehouse', 'name code')
      .populate('items.product', 'name sku unit')
      .populate('createdBy', 'fullName employeeCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    PurchaseOrder.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: orders,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getPurchaseOrderById = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id)
    .populate('supplier')
    .populate('warehouse')
    .populate('items.product', 'name sku barcode unit')
    .populate('createdBy', 'fullName employeeCode')
    .populate('approvedBy', 'fullName employeeCode');

  if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');
  assertWarehouseAccess(req.user, po.warehouse._id || po.warehouse);

  const payments = await Payment.find({ referenceModel: 'PurchaseOrder', referenceId: po._id }).sort({ paidAt: -1 });
  return sendSuccess(res, { data: { purchaseOrder: po, payments } });
});

export const createPurchaseOrder = asyncHandler(async (req, res) => {
  const { supplier, warehouse, items, expectedDeliveryDate, notes = '', saveAsDraft = false } = req.body;
  assertWarehouseAccess(req.user, warehouse);

  const supplierDoc = await Supplier.findById(supplier);
  if (!supplierDoc) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');

  let subtotal = 0;
  let discountAmount = 0;
  let taxAmount = 0;
  const normalizedItems = [];

  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product) throw new AppError(`Product ${item.product} not found`, 404, 'PRODUCT_NOT_FOUND');

    const qty = Number(item.orderedQuantity);
    const unitCost = Number(item.unitCost ?? product.purchasePrice);
    const discPct = Number(item.discountPercent || 0);
    const taxRate = Number(item.taxRate ?? product.taxRate ?? 18);

    const gross = qty * unitCost;
    const disc = roundCurrency((gross * discPct) / 100);
    const taxable = gross - disc;
    const tax = roundCurrency((taxable * taxRate) / 100);
    const lineTotal = roundCurrency(taxable + tax);

    subtotal += gross;
    discountAmount += disc;
    taxAmount += tax;

    normalizedItems.push({
      product: product._id,
      orderedQuantity: qty,
      receivedQuantity: 0,
      unitCost,
      discountPercent: discPct,
      taxRate,
      lineTotal,
    });
  }

  subtotal = roundCurrency(subtotal);
  discountAmount = roundCurrency(discountAmount);
  taxAmount = roundCurrency(taxAmount);
  const totalAmount = roundCurrency(subtotal - discountAmount + taxAmount);

  const thresholdSetting = await Setting.findOne({ key: 'highValuePoThreshold' });
  const globalLimit = Number(thresholdSetting?.value ?? env.highValuePoThreshold);
  const effectiveLimit =
    req.user.role === ROLES.MANAGER
      ? Math.min(globalLimit, req.user.purchaseApprovalLimit || globalLimit)
      : Infinity;

  const requiresAdminApproval = req.user.role !== ROLES.ADMIN && totalAmount > effectiveLimit;
  let status = PO_STATUS.APPROVED;
  if (saveAsDraft) {
    status = PO_STATUS.DRAFT;
  } else if (requiresAdminApproval) {
    status = PO_STATUS.PENDING_APPROVAL;
  }

  let po;
  await runInTransaction(async (session) => {
    const [created] = await PurchaseOrder.create(
      [
        {
          poNumber: generateCode('PO'),
          supplier,
          warehouse,
          items: normalizedItems,
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          status,
          requiresAdminApproval,
          expectedDeliveryDate: expectedDeliveryDate || null,
          notes,
          createdBy: req.user._id,
          ...(status === PO_STATUS.APPROVED ? { approvedBy: req.user._id, approvedAt: new Date() } : {}),
        },
      ],
      { session }
    );
    po = created;

    if (status === PO_STATUS.PENDING_APPROVAL) {
      await ApprovalRequest.create(
        [
          {
            requestNumber: generateCode('APR'),
            requestedBy: req.user._id,
            requestType: APPROVAL_TYPES.HIGH_VALUE_PO,
            title: `High-Value PO Approval: ${po.poNumber} (INR ${totalAmount.toLocaleString('en-IN')})`,
            description: `Purchase Order ${po.poNumber} exceeds approval limit of INR ${effectiveLimit.toLocaleString('en-IN')}.`,
            relatedModel: 'PurchaseOrder',
            relatedId: po._id,
            warehouse,
            requiredApproverRole: ROLES.ADMIN,
            priority: totalAmount > effectiveLimit * 2 ? 'urgent' : 'high',
            history: [{ status: 'pending', by: req.user._id, comment: 'Auto-routed for high-value PO approval' }],
          },
        ],
        { session }
      );
    }
  });

  if (status === PO_STATUS.PENDING_APPROVAL) {
    await notifyRolesAndWarehouse({
      roles: [ROLES.ADMIN],
      category: 'purchase',
      severity: 'warning',
      title: `PO Approval Needed: ${po.poNumber}`,
      message: `${req.user.fullName} created ${po.poNumber} (INR ${totalAmount}) requiring Admin approval.`,
      link: '/admin/approvals',
      relatedModel: 'PurchaseOrder',
      relatedId: po._id,
    });
  } else {
    await notifyRolesAndWarehouse({
      roles: [ROLES.ADMIN, ROLES.MANAGER],
      warehouseId: warehouse,
      category: 'purchase',
      severity: 'info',
      title: `New Purchase Order: ${po.poNumber}`,
      message: `Purchase Order ${po.poNumber} created for INR ${totalAmount}.`,
      link: '/manager/purchases',
      relatedModel: 'PurchaseOrder',
      relatedId: po._id,
    });
  }

  await recordAuditLog({
    user: req.user,
    action: 'PO_CREATED',
    resourceType: 'PurchaseOrder',
    resourceId: po._id,
    warehouse,
    summary: `Created Purchase Order ${po.poNumber} (${status}) for INR ${totalAmount}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Purchase order created', data: po });
});

export const updatePurchaseOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');

  assertWarehouseAccess(req.user, po.warehouse);

  if (status === PO_STATUS.APPROVED && req.user.role !== ROLES.ADMIN) {
    throw new AppError('Only Admin can approve pending purchase orders', 403, 'ADMIN_REQUIRED');
  }
  if (status === PO_STATUS.CANCELLED && [PO_STATUS.RECEIVED, PO_STATUS.PARTIALLY_RECEIVED].includes(po.status)) {
    throw new AppError('Cannot cancel a purchase order that has already received stock', 400, 'PO_ALREADY_RECEIVED');
  }

  po.status = status;
  if (status === PO_STATUS.APPROVED) {
    po.approvedBy = req.user._id;
    po.approvedAt = new Date();
  }
  await po.save();

  await recordAuditLog({
    user: req.user,
    action: `PO_STATUS_${status.toUpperCase()}`,
    resourceType: 'PurchaseOrder',
    resourceId: po._id,
    warehouse: po.warehouse,
    summary: `PO ${po.poNumber} status changed to ${status}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: `Purchase order updated to ${status}`, data: po });
});

export const receivePurchaseOrder = asyncHandler(async (req, res) => {
  const { items, note = '', idempotencyKey } = req.body;
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');

  assertWarehouseAccess(req.user, po.warehouse);

  if (idempotencyKey && po.receiptHistory.some((r) => r.idempotencyKey === idempotencyKey)) {
    return sendSuccess(res, { message: 'Receipt already processed (idempotent)', data: po });
  }

  if (![PO_STATUS.APPROVED, PO_STATUS.ORDERED, PO_STATUS.PARTIALLY_RECEIVED].includes(po.status)) {
    throw new AppError(
      `Cannot receive products for a Purchase Order in '${po.status}' status`,
      400,
      'PO_NOT_RECEIVABLE'
    );
  }

  let updatedPo;
  await runInTransaction(async (session) => {
    const lockedPo = await PurchaseOrder.findById(po._id).session(session);
    if (idempotencyKey && lockedPo.receiptHistory.some((r) => r.idempotencyKey === idempotencyKey)) {
      updatedPo = lockedPo;
      return;
    }

    const receiptItems = [];
    for (const rItem of items) {
      const qty = Number(rItem.quantity);
      if (qty <= 0) continue;

      const line = lockedPo.items.find((i) => String(i.product) === String(rItem.product));
      if (!line) {
        throw new AppError(`Product ${rItem.product} is not part of this purchase order`, 400, 'ITEM_NOT_IN_PO');
      }

      if (line.receivedQuantity + qty > line.orderedQuantity) {
        throw new AppError(
          `Cannot receive more than ordered quantity (Ordered: ${line.orderedQuantity}, Already Received: ${line.receivedQuantity}, Attempting: ${qty})`,
          400,
          'OVER_RECEIPT_FORBIDDEN'
        );
      }

      line.receivedQuantity += qty;

      await applyStockMovement({
        productId: line.product,
        warehouseId: lockedPo.warehouse,
        movementType: MOVEMENT_TYPES.PURCHASE_RECEIPT,
        quantity: qty,
        unitCost: line.unitCost,
        performedBy: req.user._id,
        referenceModel: 'PurchaseOrder',
        referenceId: lockedPo._id,
        referenceNumber: lockedPo.poNumber,
        batchNumber: rItem.batchNumber || '',
        expiryDate: rItem.expiryDate || null,
        reason: `Received against ${lockedPo.poNumber}${note ? `: ${note}` : ''}`,
        idempotencyKey: idempotencyKey ? `${idempotencyKey}-${line.product}` : undefined,
        session,
      });

      receiptItems.push({
        product: line.product,
        quantity: qty,
        batchNumber: rItem.batchNumber || '',
        expiryDate: rItem.expiryDate || null,
      });
    }

    if (receiptItems.length === 0) {
      throw new AppError('At least one product with positive quantity must be received', 400, 'EMPTY_RECEIPT');
    }

    const allReceived = lockedPo.items.every((i) => i.receivedQuantity >= i.orderedQuantity);
    lockedPo.status = allReceived ? PO_STATUS.RECEIVED : PO_STATUS.PARTIALLY_RECEIVED;
    if (allReceived) lockedPo.receivedAt = new Date();

    lockedPo.receiptHistory.push({
      receivedBy: req.user._id,
      idempotencyKey: idempotencyKey || generateCode('RCV'),
      items: receiptItems,
      note,
    });

    await lockedPo.save({ session });

    // Update supplier total purchased when fully/partially received for accurate payables
    const receivedValue = receiptItems.reduce((sum, ri) => {
      const poLine = lockedPo.items.find((l) => String(l.product) === String(ri.product));
      const perUnitWithTax = poLine ? poLine.lineTotal / poLine.orderedQuantity : 0;
      return sum + ri.quantity * perUnitWithTax;
    }, 0);

    await Supplier.updateOne(
      { _id: lockedPo.supplier },
      { $inc: { totalPurchasedAmount: roundCurrency(receivedValue) } },
      { session }
    );

    updatedPo = lockedPo;
  });

  await recordAuditLog({
    user: req.user,
    action: 'PO_RECEIVED',
    resourceType: 'PurchaseOrder',
    resourceId: po._id,
    warehouse: po.warehouse,
    summary: `Recorded inventory receipt for ${po.poNumber} (Status: ${updatedPo.status})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    message: `Inventory received (${updatedPo.status.replace('_', ' ')})`,
    data: updatedPo,
  });
});

export const recordPurchasePayment = asyncHandler(async (req, res) => {
  const { amount, method = 'bank_transfer', transactionRef = '', notes = '' } = req.body;
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');

  assertWarehouseAccess(req.user, po.warehouse);
  const payAmt = roundCurrency(Number(amount));
  if (payAmt <= 0 || po.paidAmount + payAmt > po.totalAmount + 0.01) {
    throw new AppError('Invalid payment amount (exceeds PO balance)', 400, 'INVALID_PAYMENT');
  }

  let payment;
  await runInTransaction(async (session) => {
    const [createdPay] = await Payment.create(
      [
        {
          paymentNumber: generateCode('PAY'),
          direction: 'outbound',
          paymentType: 'purchase_payment',
          referenceModel: 'PurchaseOrder',
          referenceId: po._id,
          partyModel: 'Supplier',
          partyId: po.supplier,
          warehouse: po.warehouse,
          amount: payAmt,
          method,
          transactionRef,
          recordedBy: req.user._id,
          notes,
        },
      ],
      { session }
    );
    payment = createdPay;

    po.paidAmount = roundCurrency(po.paidAmount + payAmt);
    po.paymentStatus = po.paidAmount >= po.totalAmount ? 'paid' : 'partial';
    await po.save({ session });

    await Supplier.updateOne({ _id: po.supplier }, { $inc: { totalPaidAmount: payAmt } }, { session });
  });

  await recordAuditLog({
    user: req.user,
    action: 'PO_PAYMENT_RECORDED',
    resourceType: 'PurchaseOrder',
    resourceId: po._id,
    warehouse: po.warehouse,
    summary: `Recorded payment of INR ${payAmt} for ${po.poNumber}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Payment recorded', data: { payment, purchaseOrder: po } });
});
