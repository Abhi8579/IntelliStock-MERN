import { runInTransaction } from '../config/db.js';
import {
  ApprovalRequest,
  Inventory,
  InventoryBatch,
  Product,
  SalesOrder,
  StockMovement,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/idGenerator.js';
import { APPROVAL_TYPES, MOVEMENT_TYPES, ROLES, roundCurrency } from '../utils/constants.js';
import { assertWarehouseAccess, getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { applyStockMovement, checkStockAlerts } from '../services/inventoryService.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRolesAndWarehouse } from '../services/notificationService.js';

export const listInventory = asyncHandler(async (req, res) => {
  const { warehouse, search, lowStockOnly, outOfStockOnly } = req.query;
  const { page, limit, skip } = getPagination(req.query);

  const filter = {};
  if (req.user.role !== ROLES.ADMIN) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
  } else if (warehouse) {
    filter.warehouse = warehouse;
  }

  let items = await Inventory.find(filter)
    .populate({
      path: 'product',
      select: 'name sku barcode category brand unit purchasePrice sellingPrice minStockThreshold maxStockThreshold reorderQuantity safetyStock preferredSupplier status',
      populate: [
        { path: 'category', select: 'name' },
        { path: 'brand', select: 'name' },
        { path: 'preferredSupplier', select: 'companyName leadTimeDays' },
      ],
    })
    .populate('warehouse', 'name code location')
    .sort({ updatedAt: -1 })
    .lean();

  items = items
    .filter((i) => i.product && i.product.status !== 'archived')
    .map((i) => ({
      ...i,
      availableStock: Math.max(0, i.physicalStock - i.reservedStock),
      stockValue: roundCurrency(i.physicalStock * (i.weightedAvgCost || i.product.purchasePrice || 0)),
    }));

  if (search) {
    const q = search.toLowerCase();
    items = items.filter(
      (i) =>
        i.product.name.toLowerCase().includes(q) ||
        i.product.sku.toLowerCase().includes(q) ||
        i.product.barcode.toLowerCase().includes(q)
    );
  }
  if (lowStockOnly === 'true') {
    items = items.filter((i) => i.availableStock > 0 && i.availableStock <= i.product.minStockThreshold);
  }
  if (outOfStockOnly === 'true') {
    items = items.filter((i) => i.availableStock <= 0);
  }

  const total = items.length;
  const paginated = items.slice(skip, skip + limit);

  return sendSuccess(res, {
    data: paginated,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const listStockMovements = asyncHandler(async (req, res) => {
  const { warehouse, product, movementType } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.user.role !== ROLES.ADMIN) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
  } else if (warehouse) {
    filter.warehouse = warehouse;
  }
  if (product) filter.product = product;
  if (movementType) filter.movementType = movementType;

  const [movements, total] = await Promise.all([
    StockMovement.find(filter)
      .populate('product', 'name sku unit')
      .populate('warehouse', 'name code')
      .populate('performedBy', 'fullName employeeCode role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    StockMovement.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: movements,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const adjustStock = asyncHandler(async (req, res) => {
  const { productId, warehouseId, quantity, movementType = 'stock_adjustment', reason = '', idempotencyKey } = req.body;
  assertWarehouseAccess(req.user, warehouseId);

  // Employees cannot directly delete/adjust negative large stock or bypass approval — they submit a stock adjustment request unless recording authorized movement
  if (req.user.role === ROLES.EMPLOYEE && movementType === MOVEMENT_TYPES.STOCK_ADJUSTMENT) {
    const request = await ApprovalRequest.create({
      requestNumber: generateCode('APR'),
      requestedBy: req.user._id,
      requestType: APPROVAL_TYPES.STOCK_ADJUSTMENT,
      title: `Stock Adjustment Request (${quantity > 0 ? `+${quantity}` : quantity})`,
      description: reason || 'Employee submitted physical stock discrepancy adjustment request',
      relatedModel: 'Product',
      relatedId: productId,
      warehouse: warehouseId,
      payload: { productId, warehouseId, quantity, reason },
      requiredApproverRole: ROLES.MANAGER,
      history: [{ status: 'pending', by: req.user._id, comment: reason || 'Submitted by Employee' }],
    });

    await notifyRolesAndWarehouse({
      roles: [ROLES.MANAGER],
      warehouseId,
      category: 'approval',
      severity: 'info',
      title: 'Stock Adjustment Request',
      message: `${req.user.fullName} requested a stock adjustment of ${quantity} units.`,
      link: '/manager/approvals',
      relatedModel: 'ApprovalRequest',
      relatedId: request._id,
    });

    return sendSuccess(res, {
      statusCode: 202,
      message: 'Stock adjustment request submitted for Manager approval',
      data: { approvalRequest: request },
    });
  }

  let result;
  await runInTransaction(async (session) => {
    result = await applyStockMovement({
      productId,
      warehouseId,
      movementType,
      quantity,
      performedBy: req.user._id,
      reason,
      idempotencyKey,
      session,
    });
  });

  if (!result.duplicate) {
    await checkStockAlerts(productId, warehouseId);
    await recordAuditLog({
      user: req.user,
      action: `INVENTORY_${movementType.toUpperCase()}`,
      resourceType: 'Inventory',
      resourceId: productId,
      warehouse: warehouseId,
      summary: `${movementType} of ${quantity} units (${reason || 'Manual operation'})`,
      ipAddress: req.ip || '',
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: result.duplicate ? 'Duplicate request ignored (idempotent)' : 'Stock updated successfully',
    data: result.movement,
  });
});

export const reportDamagedStock = asyncHandler(async (req, res) => {
  const { productId, warehouseId, quantity, reason = 'Damaged during handling' } = req.body;
  assertWarehouseAccess(req.user, warehouseId);

  let result;
  await runInTransaction(async (session) => {
    result = await applyStockMovement({
      productId,
      warehouseId,
      movementType: MOVEMENT_TYPES.DAMAGE_REPORT,
      quantity: Math.abs(Number(quantity)),
      performedBy: req.user._id,
      reason,
      session,
    });
  });

  await checkStockAlerts(productId, warehouseId);
  await notifyRolesAndWarehouse({
    roles: [ROLES.ADMIN, ROLES.MANAGER],
    warehouseId,
    category: 'inventory',
    severity: 'warning',
    title: 'Damaged Stock Reported',
    message: `${req.user.fullName} reported ${quantity} damaged units (${reason}).`,
    link: '/manager/inventory',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Damaged stock recorded',
    data: result.movement,
  });
});

export const verifyPhysicalStock = asyncHandler(async (req, res) => {
  const { productId, warehouseId, countedQuantity, notes = '' } = req.body;
  assertWarehouseAccess(req.user, warehouseId);

  const inv = await Inventory.findOne({ product: productId, warehouse: warehouseId }).populate('product', 'name sku');
  if (!inv) throw new AppError('Inventory record not found for this product and warehouse', 404, 'INVENTORY_NOT_FOUND');

  const discrepancy = Number(countedQuantity) - inv.physicalStock;

  await runInTransaction(async (session) => {
    await applyStockMovement({
      productId,
      warehouseId,
      movementType: MOVEMENT_TYPES.PHYSICAL_VERIFICATION,
      quantity: 1,
      performedBy: req.user._id,
      reason: `Physical count: ${countedQuantity}, System: ${inv.physicalStock}, Discrepancy: ${discrepancy}. ${notes}`,
      session,
    });

    if (discrepancy !== 0) {
      await ApprovalRequest.create(
        [
          {
            requestNumber: generateCode('APR'),
            requestedBy: req.user._id,
            requestType: APPROVAL_TYPES.STOCK_ADJUSTMENT,
            title: `Discrepancy Adjustment: ${inv.product?.name || 'Product'} (${discrepancy > 0 ? `+${discrepancy}` : discrepancy})`,
            description: `Physical stock verification found ${countedQuantity} units vs system ${inv.physicalStock} units.`,
            relatedModel: 'Product',
            relatedId: productId,
            warehouse: warehouseId,
            payload: { productId, warehouseId, quantity: discrepancy, reason: `Verification discrepancy (${notes})` },
            requiredApproverRole: ROLES.MANAGER,
            priority: Math.abs(discrepancy) >= 10 ? 'high' : 'medium',
            history: [{ status: 'pending', by: req.user._id, comment: 'Generated from physical verification' }],
          },
        ],
        { session }
      );
    }
  });

  return sendSuccess(res, {
    message:
      discrepancy === 0
        ? 'Physical stock verified — matches system inventory'
        : `Discrepancy of ${discrepancy} units detected. Adjustment request generated.`,
    data: {
      systemStock: inv.physicalStock,
      countedQuantity: Number(countedQuantity),
      discrepancy,
    },
  });
});

export const listExpiringBatches = asyncHandler(async (req, res) => {
  const days = Number(req.query.days) || 45;
  const cutoff = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const filter = {
    quantity: { $gt: 0 },
    expiryDate: { $ne: null, $lte: cutoff },
  };
  if (req.user.role !== ROLES.ADMIN) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
  } else if (req.query.warehouse) {
    filter.warehouse = req.query.warehouse;
  }

  const batches = await InventoryBatch.find(filter)
    .populate('product', 'name sku unit')
    .populate('warehouse', 'name code')
    .sort({ expiryDate: 1 });

  return sendSuccess(res, { data: batches });
});

// Deterministic Smart Inventory Engine (No AI APIs)
export const getSmartInventoryInsights = asyncHandler(async (req, res) => {
  const whFilter = {};
  if (req.user.role !== ROLES.ADMIN) {
    whFilter.warehouse = { $in: getUserWarehouseIds(req.user) };
  } else if (req.query.warehouse) {
    whFilter.warehouse = req.query.warehouse;
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [inventories, salesAgg, expiringBatches] = await Promise.all([
    Inventory.find(whFilter)
      .populate({
        path: 'product',
        select: 'name sku sellingPrice purchasePrice minStockThreshold maxStockThreshold reorderQuantity safetyStock preferredSupplier status',
        populate: { path: 'preferredSupplier', select: 'companyName leadTimeDays _id' },
      })
      .populate('warehouse', 'name code')
      .lean(),
    SalesOrder.aggregate([
      {
        $match: {
          ...whFilter,
          status: { $in: ['confirmed', 'processing', 'fulfilled'] },
          createdAt: { $gte: thirtyDaysAgo },
        },
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: { product: '$items.product', warehouse: '$warehouse' },
          totalSold30d: { $sum: '$items.quantity' },
          revenue30d: { $sum: '$items.lineTotal' },
        },
      },
    ]),
    InventoryBatch.find({
      ...whFilter,
      quantity: { $gt: 0 },
      expiryDate: { $ne: null, $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
    })
      .populate('product', 'name sku')
      .populate('warehouse', 'name code')
      .lean(),
  ]);

  const salesMap = new Map(
    salesAgg.map((s) => [`${s._id.product}_${s._id.warehouse}`, s])
  );

  const reorderSuggestions = [];
  const slowMovingProducts = [];
  const excessiveStockProducts = [];

  for (const inv of inventories) {
    if (!inv.product || inv.product.status === 'archived') continue;
    const key = `${inv.product._id}_${inv.warehouse._id}`;
    const sales = salesMap.get(key) || { totalSold30d: 0, revenue30d: 0 };
    const avgDailySales = sales.totalSold30d / 30;
    const available = Math.max(0, inv.physicalStock - inv.reservedStock);
    const leadTime = inv.product.preferredSupplier?.leadTimeDays || 5;
    const safetyStock = inv.product.safetyStock ?? 5;
    const daysRemaining = avgDailySales > 0 ? Math.round(available / avgDailySales) : available > 0 ? 999 : 0;

    // Deterministic reorder formula: (avgDailySales * leadTime) + safetyStock
    const targetReorderPoint = Math.max(
      inv.product.minStockThreshold,
      Math.ceil(avgDailySales * leadTime + safetyStock)
    );

    if (available <= targetReorderPoint) {
      const suggestedQty = Math.max(
        inv.product.reorderQuantity || 25,
        Math.ceil(avgDailySales * (leadTime + 14) + safetyStock - available)
      );
      reorderSuggestions.push({
        product: inv.product,
        warehouse: inv.warehouse,
        supplier: inv.product.preferredSupplier,
        availableStock: available,
        minStockThreshold: inv.product.minStockThreshold,
        avgDailySales: roundCurrency(avgDailySales),
        daysRemaining,
        suggestedReorderQty: suggestedQty,
        estimatedCost: roundCurrency(suggestedQty * inv.product.purchasePrice),
        urgency: available <= 0 ? 'critical' : daysRemaining <= leadTime ? 'high' : 'medium',
      });
    }

    if (sales.totalSold30d <= 2 && available > 0) {
      slowMovingProducts.push({
        product: inv.product,
        warehouse: inv.warehouse,
        availableStock: available,
        soldLast30Days: sales.totalSold30d,
        tiedUpCapital: roundCurrency(available * (inv.weightedAvgCost || inv.product.purchasePrice)),
      });
    }

    if (available > (inv.product.maxStockThreshold || 500)) {
      excessiveStockProducts.push({
        product: inv.product,
        warehouse: inv.warehouse,
        availableStock: available,
        maxStockThreshold: inv.product.maxStockThreshold,
        excessUnits: available - inv.product.maxStockThreshold,
      });
    }
  }

  reorderSuggestions.sort((a, b) => a.daysRemaining - b.daysRemaining);

  return sendSuccess(res, {
    data: {
      reorderSuggestions,
      slowMovingProducts: slowMovingProducts.slice(0, 15),
      excessiveStockProducts,
      expiringBatches,
    },
  });
});
