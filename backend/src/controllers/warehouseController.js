import { runInTransaction } from '../config/db.js';
import {
  Inventory,
  StockMovement,
  StockTransfer,
  User,
  Warehouse,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/idGenerator.js';
import { MOVEMENT_TYPES, ROLES, TRANSFER_STATUS } from '../utils/constants.js';
import { assertWarehouseAccess, getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { applyStockMovement, checkStockAlerts } from '../services/inventoryService.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRolesAndWarehouse } from '../services/notificationService.js';

export const listWarehouses = asyncHandler(async (req, res) => {
  const filter = { isDeleted: false };
  if (req.user.role !== ROLES.ADMIN) {
    filter._id = { $in: getUserWarehouseIds(req.user) };
  }
  if (req.query.status) filter.status = req.query.status;

  const warehouses = await Warehouse.find(filter)
    .populate('manager', 'fullName employeeCode email phone')
    .sort({ createdAt: -1 })
    .lean();

  // Compute live stock summary per warehouse
  const invAgg = await Inventory.aggregate([
    { $match: { warehouse: { $in: warehouses.map((w) => w._id) } } },
    {
      $group: {
        _id: '$warehouse',
        totalProducts: { $sum: 1 },
        totalPhysicalUnits: { $sum: '$physicalStock' },
        totalReservedUnits: { $sum: '$reservedStock' },
        totalStockValue: { $sum: { $multiply: ['$physicalStock', '$weightedAvgCost'] } },
      },
    },
  ]);

  const aggMap = new Map(invAgg.map((a) => [String(a._id), a]));
  const empCounts = await User.aggregate([
    { $match: { role: ROLES.EMPLOYEE, isDeleted: false, isActive: true } },
    { $group: { _id: '$assignedWarehouse', count: { $sum: 1 } } },
  ]);
  const empMap = new Map(empCounts.map((e) => [String(e._id), e.count]));

  const enriched = warehouses.map((w) => {
    const stats = aggMap.get(String(w._id)) || {
      totalProducts: 0,
      totalPhysicalUnits: 0,
      totalReservedUnits: 0,
      totalStockValue: 0,
    };
    return {
      ...w,
      stats: {
        ...stats,
        employeeCount: empMap.get(String(w._id)) || 0,
        utilizationPercent: Math.min(
          100,
          Math.round((stats.totalPhysicalUnits / (w.capacityUnits || 10000)) * 100)
        ),
      },
    };
  });

  return sendSuccess(res, { data: enriched });
});

export const getWarehouseById = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.findOne({ _id: req.params.id, isDeleted: false }).populate(
    'manager',
    'fullName employeeCode email phone'
  );
  if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');

  assertWarehouseAccess(req.user, warehouse._id);

  const [inventoryItems, team, recentMovements] = await Promise.all([
    Inventory.find({ warehouse: warehouse._id })
      .populate('product', 'name sku barcode sellingPrice purchasePrice minStockThreshold unit status')
      .sort({ physicalStock: 1 }),
    User.find({ assignedWarehouse: warehouse._id, isDeleted: false }).select(
      'fullName employeeCode role designation isActive avatar'
    ),
    StockMovement.find({ warehouse: warehouse._id })
      .populate('product', 'name sku')
      .populate('performedBy', 'fullName employeeCode')
      .sort({ createdAt: -1 })
      .limit(20),
  ]);

  return sendSuccess(res, {
    data: {
      warehouse,
      inventory: inventoryItems,
      team,
      recentMovements,
    },
  });
});

export const createWarehouse = asyncHandler(async (req, res) => {
  const code = (req.body.code || generateCode('WH').slice(0, 10)).toUpperCase();
  const warehouse = await Warehouse.create({ ...req.body, code });

  if (req.body.manager) {
    await User.updateOne(
      { _id: req.body.manager },
      { $set: { assignedWarehouse: warehouse._id }, $addToSet: { assignedWarehouses: warehouse._id } }
    );
  }

  await recordAuditLog({
    user: req.user,
    action: 'WAREHOUSE_CREATED',
    resourceType: 'Warehouse',
    resourceId: warehouse._id,
    warehouse: warehouse._id,
    summary: `Created warehouse ${warehouse.name} (${warehouse.code})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Warehouse created successfully',
    data: warehouse,
  });
});

export const updateWarehouse = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.findOne({ _id: req.params.id, isDeleted: false });
  if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');

  if (req.user.role === ROLES.MANAGER) {
    assertWarehouseAccess(req.user, warehouse._id);
  }

  Object.assign(warehouse, req.body);
  await warehouse.save();

  if (req.body.manager) {
    await User.updateOne(
      { _id: req.body.manager },
      { $set: { assignedWarehouse: warehouse._id }, $addToSet: { assignedWarehouses: warehouse._id } }
    );
  }

  await recordAuditLog({
    user: req.user,
    action: 'WAREHOUSE_UPDATED',
    resourceType: 'Warehouse',
    resourceId: warehouse._id,
    warehouse: warehouse._id,
    summary: `Updated warehouse ${warehouse.name} (${warehouse.code})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: 'Warehouse updated', data: warehouse });
});

// Stock Transfers: Requested -> Approved -> Dispatched -> In Transit -> Received
export const listStockTransfers = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (status) filter.status = status;

  if (req.user.role !== ROLES.ADMIN) {
    const whIds = getUserWarehouseIds(req.user);
    filter.$or = [{ sourceWarehouse: { $in: whIds } }, { destinationWarehouse: { $in: whIds } }];
  }

  const [transfers, total] = await Promise.all([
    StockTransfer.find(filter)
      .populate('sourceWarehouse', 'name code')
      .populate('destinationWarehouse', 'name code')
      .populate('items.product', 'name sku unit')
      .populate('requestedBy', 'fullName employeeCode')
      .populate('approvedBy', 'fullName employeeCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    StockTransfer.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: transfers,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const createStockTransfer = asyncHandler(async (req, res) => {
  const { sourceWarehouse, destinationWarehouse, items, notes } = req.body;
  if (String(sourceWarehouse) === String(destinationWarehouse)) {
    throw new AppError('Source and destination warehouses must be different', 400, 'SAME_WAREHOUSE');
  }

  if (req.user.role === ROLES.MANAGER) {
    const allowed = getUserWarehouseIds(req.user);
    if (!allowed.includes(String(sourceWarehouse)) && !allowed.includes(String(destinationWarehouse))) {
      throw new AppError('Unauthorized warehouse for transfer request', 403, 'FORBIDDEN_WAREHOUSE');
    }
  }

  // Verify available stock in source warehouse before allowing request
  for (const item of items) {
    const inv = await Inventory.findOne({ product: item.product, warehouse: sourceWarehouse });
    const avail = inv ? Math.max(0, inv.physicalStock - inv.reservedStock) : 0;
    if (avail < item.quantity) {
      throw new AppError(
        `Insufficient available stock in source warehouse (Available: ${avail}, Requested: ${item.quantity})`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }
  }

  const transfer = await StockTransfer.create({
    transferNumber: generateCode('TRF'),
    sourceWarehouse,
    destinationWarehouse,
    items,
    status: TRANSFER_STATUS.REQUESTED,
    requestedBy: req.user._id,
    notes: notes || '',
    timeline: [{ status: TRANSFER_STATUS.REQUESTED, by: req.user._id, note: notes || 'Transfer requested' }],
  });

  await notifyRolesAndWarehouse({
    roles: [ROLES.ADMIN],
    category: 'transfer',
    severity: 'info',
    title: `Stock Transfer Requested (${transfer.transferNumber})`,
    message: `${req.user.fullName} requested a stock transfer.`,
    link: '/admin/warehouses',
    relatedModel: 'StockTransfer',
    relatedId: transfer._id,
  });

  await recordAuditLog({
    user: req.user,
    action: 'TRANSFER_REQUESTED',
    resourceType: 'StockTransfer',
    resourceId: transfer._id,
    warehouse: sourceWarehouse,
    summary: `Requested transfer ${transfer.transferNumber}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Stock transfer requested', data: transfer });
});

export const advanceStockTransferStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { nextStatus, note = '', rejectionReason = '' } = req.body;

  const transfer = await StockTransfer.findById(id);
  if (!transfer) throw new AppError('Stock transfer not found', 404, 'TRANSFER_NOT_FOUND');

  const validTransitions = {
    requested: ['approved', 'rejected', 'cancelled'],
    approved: ['dispatched', 'cancelled'],
    dispatched: ['in_transit', 'received'],
    in_transit: ['received'],
  };

  if (!validTransitions[transfer.status]?.includes(nextStatus)) {
    throw new AppError(
      `Invalid transfer status transition from '${transfer.status}' to '${nextStatus}'`,
      400,
      'INVALID_TRANSITION'
    );
  }

  if (nextStatus === 'approved' || nextStatus === 'rejected') {
    if (req.user.role !== ROLES.ADMIN) {
      throw new AppError('Only Admin can approve or reject stock transfers', 403, 'ADMIN_REQUIRED');
    }
  } else if (nextStatus === 'dispatched' || nextStatus === 'in_transit') {
    assertWarehouseAccess(req.user, transfer.sourceWarehouse);
  } else if (nextStatus === 'received') {
    assertWarehouseAccess(req.user, transfer.destinationWarehouse);
  }

  await runInTransaction(async (session) => {
    const locked = await StockTransfer.findOne({ _id: id, status: transfer.status }).session(session);
    if (!locked) {
      throw new AppError('Transfer status has already been updated', 409, 'CONFLICT_STATUS');
    }

    if (nextStatus === TRANSFER_STATUS.DISPATCHED) {
      // Deduct from source warehouse; NOT available at destination until received!
      for (const item of locked.items) {
        const resMove = await applyStockMovement({
          productId: item.product,
          warehouseId: locked.sourceWarehouse,
          movementType: MOVEMENT_TYPES.TRANSFER_DISPATCH,
          quantity: item.quantity,
          performedBy: req.user._id,
          referenceModel: 'StockTransfer',
          referenceId: locked._id,
          referenceNumber: locked.transferNumber,
          reason: `Dispatched to destination warehouse (${locked.transferNumber})`,
          idempotencyKey: `trf-dispatch-${locked._id}-${item.product}`,
          session,
        });
        item.unitCost = resMove.weightedAvgCost;
      }
      locked.dispatchedBy = req.user._id;
      locked.dispatchedAt = new Date();
    } else if (nextStatus === TRANSFER_STATUS.RECEIVED) {
      for (const item of locked.items) {
        await applyStockMovement({
          productId: item.product,
          warehouseId: locked.destinationWarehouse,
          movementType: MOVEMENT_TYPES.TRANSFER_RECEIPT,
          quantity: item.quantity,
          unitCost: item.unitCost || undefined,
          performedBy: req.user._id,
          referenceModel: 'StockTransfer',
          referenceId: locked._id,
          referenceNumber: locked.transferNumber,
          reason: `Received from source warehouse (${locked.transferNumber})`,
          idempotencyKey: `trf-receive-${locked._id}-${item.product}`,
          session,
        });
      }
      locked.receivedBy = req.user._id;
      locked.receivedAt = new Date();
    } else if (nextStatus === TRANSFER_STATUS.APPROVED) {
      locked.approvedBy = req.user._id;
      locked.approvedAt = new Date();
    } else if (nextStatus === TRANSFER_STATUS.IN_TRANSIT) {
      locked.inTransitAt = new Date();
    } else if (nextStatus === TRANSFER_STATUS.REJECTED) {
      locked.rejectionReason = rejectionReason || note || 'Rejected';
    }

    locked.status = nextStatus;
    locked.timeline.push({ status: nextStatus, by: req.user._id, note: note || rejectionReason || `Marked ${nextStatus}` });
    await locked.save({ session });
  });

  if (nextStatus === TRANSFER_STATUS.DISPATCHED) {
    for (const item of transfer.items) {
      await checkStockAlerts(item.product, transfer.sourceWarehouse);
    }
  }

  await notifyRolesAndWarehouse({
    roles: [ROLES.ADMIN, ROLES.MANAGER],
    warehouseId: nextStatus === TRANSFER_STATUS.RECEIVED ? transfer.destinationWarehouse : transfer.sourceWarehouse,
    category: 'transfer',
    severity: 'info',
    title: `Transfer ${transfer.transferNumber} ${nextStatus.replace('_', ' ')}`,
    message: `Stock transfer ${transfer.transferNumber} moved to '${nextStatus}'.`,
    link: '/manager/transfers',
    relatedModel: 'StockTransfer',
    relatedId: transfer._id,
  });

  await recordAuditLog({
    user: req.user,
    action: `TRANSFER_${nextStatus.toUpperCase()}`,
    resourceType: 'StockTransfer',
    resourceId: transfer._id,
    warehouse: transfer.sourceWarehouse,
    summary: `Stock transfer ${transfer.transferNumber} transitioned to ${nextStatus}`,
    ipAddress: req.ip || '',
  });

  const updated = await StockTransfer.findById(id)
    .populate('sourceWarehouse', 'name code')
    .populate('destinationWarehouse', 'name code')
    .populate('items.product', 'name sku unit');

  return sendSuccess(res, { message: `Transfer updated to ${nextStatus}`, data: updated });
});
