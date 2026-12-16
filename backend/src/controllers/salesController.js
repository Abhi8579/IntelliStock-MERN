import { runInTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import {
  Customer,
  Payment,
  Product,
  Return,
  SalesOrder,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/idGenerator.js';
import { MOVEMENT_TYPES, ROLES, SO_STATUS, roundCurrency } from '../utils/constants.js';
import { assertWarehouseAccess, getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { applyStockMovement, checkStockAlerts } from '../services/inventoryService.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRolesAndWarehouse } from '../services/notificationService.js';

export const listSalesOrders = asyncHandler(async (req, res) => {
  const { status, warehouse, customer, paymentStatus } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (status) filter.status = status;
  if (customer) filter.customer = customer;
  if (paymentStatus) filter.paymentStatus = paymentStatus;

  if (req.user.role !== ROLES.ADMIN) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
  } else if (warehouse) {
    filter.warehouse = warehouse;
  }

  const [orders, total] = await Promise.all([
    SalesOrder.find(filter)
      .populate('customer', 'name code phone email')
      .populate('warehouse', 'name code')
      .populate('items.product', 'name sku barcode unit')
      .populate('createdBy', 'fullName employeeCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    SalesOrder.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: orders,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getSalesOrderById = asyncHandler(async (req, res) => {
  const so = await SalesOrder.findById(req.params.id)
    .populate('customer')
    .populate('warehouse')
    .populate('items.product', 'name sku barcode unit')
    .populate('createdBy', 'fullName employeeCode')
    .populate('fulfilledBy', 'fullName employeeCode');

  if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');
  assertWarehouseAccess(req.user, so.warehouse._id || so.warehouse);

  const [payments, returns] = await Promise.all([
    Payment.find({ referenceModel: 'SalesOrder', referenceId: so._id }).sort({ paidAt: -1 }),
    Return.find({ salesOrder: so._id }).sort({ createdAt: -1 }),
  ]);

  return sendSuccess(res, { data: { salesOrder: so, payments, returns } });
});

export const createSalesOrder = asyncHandler(async (req, res) => {
  const {
    customer,
    warehouse,
    items,
    paymentMethod = 'cash',
    paidAmount = 0,
    notes = '',
    status = SO_STATUS.CONFIRMED,
    fulfillImmediately = false,
    idempotencyKey,
  } = req.body;

  assertWarehouseAccess(req.user, warehouse);

  if (idempotencyKey) {
    const existing = await SalesOrder.findOne({ idempotencyKey });
    if (existing) {
      return sendSuccess(res, { message: 'Sales order already processed (idempotent)', data: existing });
    }
  }

  const customerDoc = await Customer.findById(customer);
  if (!customerDoc) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

  let subtotal = 0;
  let discountAmount = 0;
  let taxAmount = 0;
  const normalizedItems = [];

  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product || product.status === 'archived') {
      throw new AppError(`Product ${item.product} is unavailable`, 400, 'PRODUCT_UNAVAILABLE');
    }

    const qty = Number(item.quantity);
    if (qty <= 0) throw new AppError('Quantity must be greater than 0', 400, 'INVALID_QUANTITY');

    const discPct = Number(item.discountPercent || 0);
    if (req.user.role !== ROLES.ADMIN && discPct > env.maxDiscountPercentManager) {
      throw new AppError(
        `Discount ${discPct}% exceeds authorized limit of ${env.maxDiscountPercentManager}%`,
        403,
        'DISCOUNT_LIMIT_EXCEEDED'
      );
    }

    const unitPrice = Number(item.unitPrice ?? product.sellingPrice);
    const taxRate = Number(item.taxRate ?? product.taxRate ?? 18);

    const gross = qty * unitPrice;
    const disc = roundCurrency((gross * discPct) / 100);
    const taxable = gross - disc;
    const tax = roundCurrency((taxable * taxRate) / 100);
    const lineTotal = roundCurrency(taxable + tax);

    subtotal += gross;
    discountAmount += disc;
    taxAmount += tax;

    normalizedItems.push({
      product: product._id,
      quantity: qty,
      unitPrice,
      unitCostSnapshot: product.purchasePrice,
      discountPercent: discPct,
      taxRate,
      lineTotal,
    });
  }

  subtotal = roundCurrency(subtotal);
  discountAmount = roundCurrency(discountAmount);
  taxAmount = roundCurrency(taxAmount);
  const totalAmount = roundCurrency(subtotal - discountAmount + taxAmount);
  const initialPaid = Math.min(totalAmount, Math.max(0, roundCurrency(Number(paidAmount) || 0)));

  const effectiveStatus = fulfillImmediately ? SO_STATUS.FULFILLED : status;
  let createdOrder;

  await runInTransaction(async (session) => {
    const orderNumber = generateCode('SO');
    const invoiceNumber = effectiveStatus !== SO_STATUS.DRAFT ? generateCode('INV') : undefined;

    const [so] = await SalesOrder.create(
      [
        {
          orderNumber,
          ...(invoiceNumber ? { invoiceNumber } : {}),
          customer,
          warehouse,
          items: normalizedItems,
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          paidAmount: initialPaid,
          paymentMethod,
          paymentStatus:
            initialPaid >= totalAmount ? 'paid' : initialPaid > 0 ? 'partial' : 'pending',
          status: effectiveStatus,
          stockReserved: !fulfillImmediately && effectiveStatus !== SO_STATUS.DRAFT,
          stockDeducted: fulfillImmediately,
          ...(idempotencyKey ? { idempotencyKey } : {}),
          notes,
          createdBy: req.user._id,
          ...(fulfillImmediately ? { fulfilledBy: req.user._id, fulfilledAt: new Date() } : {}),
        },
      ],
      { session }
    );

    let totalCogs = 0;

    if (fulfillImmediately) {
      for (const line of so.items) {
        const resMove = await applyStockMovement({
          productId: line.product,
          warehouseId: warehouse,
          movementType: MOVEMENT_TYPES.SALE_FULFILLMENT,
          quantity: line.quantity,
          performedBy: req.user._id,
          referenceModel: 'SalesOrder',
          referenceId: so._id,
          referenceNumber: so.orderNumber,
          reason: `Fulfilled sales order ${so.orderNumber}`,
          idempotencyKey: `so-fulfill-${so._id}-${line.product}`,
          session,
        });
        line.unitCostSnapshot = resMove.weightedAvgCost;
        totalCogs += resMove.weightedAvgCost * line.quantity;
      }
      so.totalCogs = roundCurrency(totalCogs);
      await so.save({ session });
    } else if (effectiveStatus !== SO_STATUS.DRAFT) {
      // Reserve stock on Confirmed/Processing
      for (const line of so.items) {
        await applyStockMovement({
          productId: line.product,
          warehouseId: warehouse,
          movementType: MOVEMENT_TYPES.SALE_RESERVATION,
          quantity: line.quantity,
          performedBy: req.user._id,
          referenceModel: 'SalesOrder',
          referenceId: so._id,
          referenceNumber: so.orderNumber,
          reason: `Reserved stock for ${so.orderNumber}`,
          idempotencyKey: `so-reserve-${so._id}-${line.product}`,
          session,
        });
      }
    }

    if (initialPaid > 0) {
      await Payment.create(
        [
          {
            paymentNumber: generateCode('PAY'),
            direction: 'inbound',
            paymentType: 'sales_payment',
            referenceModel: 'SalesOrder',
            referenceId: so._id,
            partyModel: 'Customer',
            partyId: customer,
            warehouse,
            amount: initialPaid,
            method: paymentMethod === 'credit' ? 'cash' : paymentMethod,
            recordedBy: req.user._id,
            notes: `Payment on ${so.orderNumber}`,
          },
        ],
        { session }
      );
    }

    if (effectiveStatus !== SO_STATUS.DRAFT) {
      await Customer.updateOne(
        { _id: customer },
        {
          $inc: {
            totalOrders: 1,
            totalSpending: totalAmount,
            totalPaid: initialPaid,
          },
        },
        { session }
      );
    }

    createdOrder = so;
  });

  if (effectiveStatus !== SO_STATUS.DRAFT) {
    for (const line of createdOrder.items) {
      await checkStockAlerts(line.product, warehouse);
    }
  }

  await notifyRolesAndWarehouse({
    roles: [ROLES.ADMIN, ROLES.MANAGER],
    warehouseId: warehouse,
    category: 'sales',
    severity: 'success',
    title: `Sales Order ${createdOrder.orderNumber} (${effectiveStatus})`,
    message: `Order ${createdOrder.orderNumber} created for INR ${totalAmount.toLocaleString('en-IN')}.`,
    link: '/manager/sales',
    relatedModel: 'SalesOrder',
    relatedId: createdOrder._id,
  });

  await recordAuditLog({
    user: req.user,
    action: 'SO_CREATED',
    resourceType: 'SalesOrder',
    resourceId: createdOrder._id,
    warehouse,
    summary: `Created Sales Order ${createdOrder.orderNumber} (${effectiveStatus}) for INR ${totalAmount}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Sales order created', data: createdOrder });
});

export const fulfillSalesOrder = asyncHandler(async (req, res) => {
  const so = await SalesOrder.findById(req.params.id);
  if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');

  assertWarehouseAccess(req.user, so.warehouse);

  if (so.status === SO_STATUS.FULFILLED && so.stockDeducted) {
    return sendSuccess(res, { message: 'Sales order is already fulfilled', data: so });
  }
  if (so.status === SO_STATUS.CANCELLED) {
    throw new AppError('Cannot fulfill a cancelled sales order', 400, 'SO_CANCELLED');
  }

  let updatedSo;
  await runInTransaction(async (session) => {
    const locked = await SalesOrder.findOne({ _id: so._id, stockDeducted: false }).session(session);
    if (!locked) {
      updatedSo = await SalesOrder.findById(so._id).session(session);
      return;
    }

    let totalCogs = 0;
    for (const line of locked.items) {
      const resMove = await applyStockMovement({
        productId: line.product,
        warehouseId: locked.warehouse,
        movementType: MOVEMENT_TYPES.SALE_FULFILLMENT,
        quantity: line.quantity,
        performedBy: req.user._id,
        referenceModel: 'SalesOrder',
        referenceId: locked._id,
        referenceNumber: locked.orderNumber,
        reason: `Fulfilled sales order ${locked.orderNumber}`,
        idempotencyKey: `so-fulfill-${locked._id}-${line.product}`,
        session,
      });
      line.unitCostSnapshot = resMove.weightedAvgCost;
      totalCogs += resMove.weightedAvgCost * line.quantity;
    }

    if (!locked.invoiceNumber) locked.invoiceNumber = generateCode('INV');
    locked.totalCogs = roundCurrency(totalCogs);
    locked.status = SO_STATUS.FULFILLED;
    locked.stockDeducted = true;
    locked.stockReserved = false;
    locked.fulfilledBy = req.user._id;
    locked.fulfilledAt = new Date();
    await locked.save({ session });
    updatedSo = locked;
  });

  for (const line of updatedSo.items) {
    await checkStockAlerts(line.product, updatedSo.warehouse);
  }

  await recordAuditLog({
    user: req.user,
    action: 'SO_FULFILLED',
    resourceType: 'SalesOrder',
    resourceId: updatedSo._id,
    warehouse: updatedSo.warehouse,
    summary: `Fulfilled Sales Order ${updatedSo.orderNumber}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: 'Sales order fulfilled and stock deducted', data: updatedSo });
});

export const cancelSalesOrder = asyncHandler(async (req, res) => {
  const { reason = 'Cancelled by user' } = req.body;
  const so = await SalesOrder.findById(req.params.id);
  if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');

  assertWarehouseAccess(req.user, so.warehouse);

  if (so.status === SO_STATUS.CANCELLED) {
    return sendSuccess(res, { message: 'Sales order already cancelled', data: so });
  }
  if (so.status === SO_STATUS.FULFILLED) {
    throw new AppError('Fulfilled orders must use the Sales Return workflow instead of cancellation', 400, 'USE_RETURN_FLOW');
  }

  await runInTransaction(async (session) => {
    const locked = await SalesOrder.findOne({ _id: so._id, status: { $ne: SO_STATUS.CANCELLED } }).session(session);
    if (!locked) return;

    if (locked.stockReserved) {
      for (const line of locked.items) {
        await applyStockMovement({
          productId: line.product,
          warehouseId: locked.warehouse,
          movementType: MOVEMENT_TYPES.SALE_RESERVATION_RELEASE,
          quantity: line.quantity,
          performedBy: req.user._id,
          referenceModel: 'SalesOrder',
          referenceId: locked._id,
          referenceNumber: locked.orderNumber,
          reason: `Released reservation on order cancellation (${reason})`,
          idempotencyKey: `so-cancel-rel-${locked._id}-${line.product}`,
          session,
        });
      }
      await Customer.updateOne(
        { _id: locked.customer },
        { $inc: { totalOrders: -1, totalSpending: -locked.totalAmount } },
        { session }
      );
    }

    locked.status = SO_STATUS.CANCELLED;
    locked.stockReserved = false;
    locked.cancelledAt = new Date();
    locked.cancellationReason = reason;
    await locked.save({ session });
  });

  await recordAuditLog({
    user: req.user,
    action: 'SO_CANCELLED',
    resourceType: 'SalesOrder',
    resourceId: so._id,
    warehouse: so.warehouse,
    summary: `Cancelled Sales Order ${so.orderNumber}: ${reason}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: 'Sales order cancelled and reserved stock released' });
});

export const recordSalesPayment = asyncHandler(async (req, res) => {
  const { amount, method = 'upi', transactionRef = '', notes = '' } = req.body;
  const so = await SalesOrder.findById(req.params.id);
  if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');

  assertWarehouseAccess(req.user, so.warehouse);
  const payAmt = roundCurrency(Number(amount));
  if (payAmt <= 0 || so.paidAmount + payAmt > so.totalAmount + 0.01) {
    throw new AppError('Invalid payment amount (exceeds invoice balance)', 400, 'INVALID_PAYMENT');
  }

  let payment;
  await runInTransaction(async (session) => {
    const [createdPay] = await Payment.create(
      [
        {
          paymentNumber: generateCode('PAY'),
          direction: 'inbound',
          paymentType: 'sales_payment',
          referenceModel: 'SalesOrder',
          referenceId: so._id,
          partyModel: 'Customer',
          partyId: so.customer,
          warehouse: so.warehouse,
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

    so.paidAmount = roundCurrency(so.paidAmount + payAmt);
    so.paymentStatus = so.paidAmount >= so.totalAmount ? 'paid' : 'partial';
    await so.save({ session });

    await Customer.updateOne({ _id: so.customer }, { $inc: { totalPaid: payAmt } }, { session });
  });

  return sendSuccess(res, { statusCode: 201, message: 'Customer payment recorded', data: { payment, salesOrder: so } });
});

export const processSalesReturn = asyncHandler(async (req, res) => {
  const { items, reason = 'Customer return', refundMethod = 'cash' } = req.body;
  const so = await SalesOrder.findById(req.params.id);
  if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');
  if (so.status !== SO_STATUS.FULFILLED) {
    throw new AppError('Returns can only be processed for fulfilled sales orders', 400, 'ORDER_NOT_FULFILLED');
  }

  assertWarehouseAccess(req.user, so.warehouse);

  let createdReturn;
  await runInTransaction(async (session) => {
    let totalRefund = 0;
    const returnItems = [];

    for (const rItem of items) {
      const qty = Number(rItem.quantity);
      const soLine = so.items.find((l) => String(l.product) === String(rItem.product));
      if (!soLine || qty <= 0 || qty > soLine.quantity) {
        throw new AppError('Invalid return product or quantity exceeds sold quantity', 400, 'INVALID_RETURN_ITEM');
      }

      const unitRefund = roundCurrency(soLine.lineTotal / soLine.quantity);
      totalRefund += roundCurrency(unitRefund * qty);

      if (rItem.condition === 'saleable') {
        await applyStockMovement({
          productId: soLine.product,
          warehouseId: so.warehouse,
          movementType: MOVEMENT_TYPES.SALE_RETURN_RESTOCK,
          quantity: qty,
          unitCost: soLine.unitCostSnapshot,
          performedBy: req.user._id,
          referenceModel: 'SalesOrder',
          referenceId: so._id,
          referenceNumber: so.orderNumber,
          reason: `Saleable return restocked (${reason})`,
          session,
        });
      } else {
        // Damaged return: increment damagedStock directly without inflating available stock
        await applyStockMovement({
          productId: soLine.product,
          warehouseId: so.warehouse,
          movementType: MOVEMENT_TYPES.SALE_RETURN_RESTOCK,
          quantity: qty,
          performedBy: req.user._id,
          referenceModel: 'SalesOrder',
          referenceId: so._id,
          referenceNumber: so.orderNumber,
          reason: `Damaged return logged (${reason})`,
          session,
        });
        await applyStockMovement({
          productId: soLine.product,
          warehouseId: so.warehouse,
          movementType: MOVEMENT_TYPES.DAMAGE_REPORT,
          quantity: qty,
          performedBy: req.user._id,
          referenceModel: 'SalesOrder',
          referenceId: so._id,
          referenceNumber: so.orderNumber,
          reason: `Moved returned damaged units to damaged stock`,
          session,
        });
      }

      returnItems.push({
        product: soLine.product,
        quantity: qty,
        condition: rItem.condition,
        unitRefundAmount: unitRefund,
      });
    }

    totalRefund = roundCurrency(totalRefund);
    const [ret] = await Return.create(
      [
        {
          returnNumber: generateCode('RET'),
          returnType: 'sales_return',
          salesOrder: so._id,
          warehouse: so.warehouse,
          items: returnItems,
          totalRefundAmount: totalRefund,
          reason,
          processedBy: req.user._id,
        },
      ],
      { session }
    );
    createdReturn = ret;

    if (totalRefund > 0) {
      await Payment.create(
        [
          {
            paymentNumber: generateCode('REF'),
            direction: 'outbound',
            paymentType: 'sales_refund',
            referenceModel: 'Return',
            referenceId: ret._id,
            partyModel: 'Customer',
            partyId: so.customer,
            warehouse: so.warehouse,
            amount: totalRefund,
            method: refundMethod,
            recordedBy: req.user._id,
            notes: `Refund for ${so.orderNumber}: ${reason}`,
          },
        ],
        { session }
      );
      await Customer.updateOne(
        { _id: so.customer },
        { $inc: { totalSpending: -totalRefund, totalPaid: -Math.min(so.paidAmount, totalRefund) } },
        { session }
      );
    }

    if (totalRefund >= so.totalAmount) {
      so.paymentStatus = 'refunded';
      await so.save({ session });
    }
  });

  await recordAuditLog({
    user: req.user,
    action: 'SALES_RETURN_PROCESSED',
    resourceType: 'Return',
    resourceId: createdReturn._id,
    warehouse: so.warehouse,
    summary: `Processed sales return ${createdReturn.returnNumber} for ${so.orderNumber}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Sales return processed', data: createdReturn });
});
