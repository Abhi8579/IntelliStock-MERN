import { Inventory, InventoryBatch, Product, StockMovement } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { MOVEMENT_TYPES, roundCurrency } from '../utils/constants.js';
import { notifyRolesAndWarehouse } from './notificationService.js';

export const checkStockAlerts = async (productId, warehouseId) => {
  const [product, inv] = await Promise.all([
    Product.findById(productId).lean(),
    Inventory.findOne({ product: productId, warehouse: warehouseId }).lean(),
  ]);
  if (!product || !inv) return;

  const available = Math.max(0, inv.physicalStock - inv.reservedStock);
  if (available <= 0) {
    await notifyRolesAndWarehouse({
      roles: ['admin', 'manager'],
      warehouseId,
      category: 'inventory',
      severity: 'critical',
      title: `Out of Stock: ${product.name}`,
      message: `${product.name} (${product.sku}) has 0 available units remaining.`,
      link: `/products/${product._id}`,
      relatedModel: 'Product',
      relatedId: product._id,
    });
  } else if (available <= product.minStockThreshold) {
    await notifyRolesAndWarehouse({
      roles: ['admin', 'manager'],
      warehouseId,
      category: 'inventory',
      severity: 'warning',
      title: `Low Stock Alert: ${product.name}`,
      message: `${product.name} (${product.sku}) is down to ${available} available units (threshold: ${product.minStockThreshold}).`,
      link: `/products/${product._id}`,
      relatedModel: 'Product',
      relatedId: product._id,
    });
  }
};

export const ensureInventoryRecord = async (productId, warehouseId, session, initialCost = 0) => {
  let inv = await Inventory.findOne({ product: productId, warehouse: warehouseId }).session(session);
  if (!inv) {
    const product = await Product.findById(productId).session(session);
    const [created] = await Inventory.create(
      [
        {
          product: productId,
          warehouse: warehouseId,
          physicalStock: 0,
          reservedStock: 0,
          damagedStock: 0,
          returnedStock: 0,
          weightedAvgCost: initialCost || product?.purchasePrice || 0,
        },
      ],
      { session }
    );
    inv = created;
  }
  return inv;
};

/**
 * Atomic inventory mutation inside an active Mongoose ClientSession.
 * Prevents negative physical/reserved stock, enforces idempotency, and logs StockMovement.
 */
export const applyStockMovement = async ({
  productId,
  warehouseId,
  movementType,
  quantity,
  unitCost = null,
  performedBy,
  referenceModel = '',
  referenceId = null,
  referenceNumber = '',
  batchNumber = '',
  expiryDate = null,
  manufacturingDate = null,
  reason = '',
  idempotencyKey = null,
  session,
}) => {
  if (!session) {
    throw new AppError('Inventory mutation requires an active database transaction', 500, 'TX_REQUIRED');
  }

  if (idempotencyKey) {
    const existing = await StockMovement.findOne({ idempotencyKey }).session(session);
    if (existing) {
      return { duplicate: true, movement: existing };
    }
  }

  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty === 0) {
    throw new AppError('Quantity must be a non-zero number', 400, 'INVALID_QUANTITY');
  }

  const product = await Product.findById(productId).session(session);
  if (!product) {
    throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }

  const inv = await ensureInventoryRecord(productId, warehouseId, session, unitCost ?? product.purchasePrice);
  const previousPhysical = inv.physicalStock;
  const previousReserved = inv.reservedStock;
  let changedQty = qty;
  let newQuantityForLog = previousPhysical;
  let effectiveUnitCost = unitCost ?? inv.weightedAvgCost ?? product.purchasePrice;

  switch (movementType) {
    case MOVEMENT_TYPES.PURCHASE_RECEIPT:
    case MOVEMENT_TYPES.TRANSFER_RECEIPT: {
      if (qty <= 0) throw new AppError('Receipt quantity must be positive', 400, 'INVALID_QUANTITY');
      const incomingCost = Number(unitCost ?? product.purchasePrice);
      const totalOldValue = previousPhysical * (inv.weightedAvgCost || product.purchasePrice);
      const totalNewValue = qty * incomingCost;
      const newTotalQty = previousPhysical + qty;
      const newWeightedAvgCost =
        newTotalQty > 0 ? roundCurrency((totalOldValue + totalNewValue) / newTotalQty) : incomingCost;

      await Inventory.updateOne(
        { _id: inv._id },
        {
          $inc: { physicalStock: qty },
          $set: { weightedAvgCost: newWeightedAvgCost },
        },
        { session }
      );
      newQuantityForLog = previousPhysical + qty;
      effectiveUnitCost = incomingCost;

      if (batchNumber) {
        await InventoryBatch.findOneAndUpdate(
          { product: productId, warehouse: warehouseId, batchNumber: batchNumber.toUpperCase() },
          {
            $inc: { quantity: qty },
            $setOnInsert: {
              manufacturingDate,
              expiryDate,
              unitCost: incomingCost,
              purchaseOrder: referenceModel === 'PurchaseOrder' ? referenceId : null,
            },
          },
          { upsert: true, new: true, session }
        );
      }
      break;
    }

    case MOVEMENT_TYPES.SALE_RESERVATION: {
      if (qty <= 0) throw new AppError('Reservation quantity must be positive', 400, 'INVALID_QUANTITY');
      // Atomic check: availableStock (physicalStock - reservedStock) >= qty
      const updated = await Inventory.findOneAndUpdate(
        {
          _id: inv._id,
          $expr: { $gte: [{ $subtract: ['$physicalStock', '$reservedStock'] }, qty] },
        },
        { $inc: { reservedStock: qty } },
        { new: true, session }
      );
      if (!updated) {
        const available = Math.max(0, previousPhysical - previousReserved);
        throw new AppError(
          `Insufficient available stock for ${product.name}. Available: ${available}, Requested: ${qty}`,
          409,
          'INSUFFICIENT_STOCK'
        );
      }
      newQuantityForLog = updated.physicalStock - updated.reservedStock;
      break;
    }

    case MOVEMENT_TYPES.SALE_RESERVATION_RELEASE: {
      if (qty <= 0) throw new AppError('Release quantity must be positive', 400, 'INVALID_QUANTITY');
      const releaseQty = Math.min(qty, previousReserved);
      const updated = await Inventory.findOneAndUpdate(
        { _id: inv._id, reservedStock: { $gte: releaseQty } },
        { $inc: { reservedStock: -releaseQty } },
        { new: true, session }
      );
      changedQty = -releaseQty;
      newQuantityForLog = updated ? updated.physicalStock - updated.reservedStock : previousPhysical;
      break;
    }

    case MOVEMENT_TYPES.SALE_FULFILLMENT: {
      if (qty <= 0) throw new AppError('Fulfillment quantity must be positive', 400, 'INVALID_QUANTITY');
      // If reserved, deduct from both physicalStock and reservedStock atomically
      const useReserved = previousReserved >= qty;
      const filter = useReserved
        ? { _id: inv._id, physicalStock: { $gte: qty }, reservedStock: { $gte: qty } }
        : {
            _id: inv._id,
            $expr: { $gte: [{ $subtract: ['$physicalStock', '$reservedStock'] }, qty] },
          };
      const update = useReserved
        ? { $inc: { physicalStock: -qty, reservedStock: -qty } }
        : { $inc: { physicalStock: -qty } };

      const updated = await Inventory.findOneAndUpdate(filter, update, { new: true, session });
      if (!updated) {
        throw new AppError(`Insufficient stock to fulfill ${product.name}`, 409, 'INSUFFICIENT_STOCK');
      }
      changedQty = -qty;
      newQuantityForLog = updated.physicalStock;
      effectiveUnitCost = inv.weightedAvgCost || product.purchasePrice;
      break;
    }

    case MOVEMENT_TYPES.SALE_RETURN_RESTOCK: {
      if (qty <= 0) throw new AppError('Return quantity must be positive', 400, 'INVALID_QUANTITY');
      const updated = await Inventory.findOneAndUpdate(
        { _id: inv._id },
        { $inc: { physicalStock: qty, returnedStock: qty } },
        { new: true, session }
      );
      newQuantityForLog = updated.physicalStock;
      break;
    }

    case MOVEMENT_TYPES.DAMAGE_REPORT: {
      if (qty <= 0) throw new AppError('Damage quantity must be positive', 400, 'INVALID_QUANTITY');
      const updated = await Inventory.findOneAndUpdate(
        {
          _id: inv._id,
          $expr: { $gte: [{ $subtract: ['$physicalStock', '$reservedStock'] }, qty] },
        },
        { $inc: { physicalStock: -qty, damagedStock: qty } },
        { new: true, session }
      );
      if (!updated) {
        throw new AppError(`Insufficient available stock to mark damaged for ${product.name}`, 409, 'INSUFFICIENT_STOCK');
      }
      changedQty = -qty;
      newQuantityForLog = updated.physicalStock;
      break;
    }

    case MOVEMENT_TYPES.DAMAGE_REMOVAL: {
      if (qty <= 0) throw new AppError('Removal quantity must be positive', 400, 'INVALID_QUANTITY');
      const updated = await Inventory.findOneAndUpdate(
        { _id: inv._id, damagedStock: { $gte: qty } },
        { $inc: { damagedStock: -qty } },
        { new: true, session }
      );
      if (!updated) {
        throw new AppError(`Insufficient damaged stock to remove for ${product.name}`, 409, 'INSUFFICIENT_DAMAGED_STOCK');
      }
      changedQty = -qty;
      newQuantityForLog = updated.damagedStock;
      break;
    }

    case MOVEMENT_TYPES.TRANSFER_DISPATCH: {
      if (qty <= 0) throw new AppError('Dispatch quantity must be positive', 400, 'INVALID_QUANTITY');
      const updated = await Inventory.findOneAndUpdate(
        {
          _id: inv._id,
          $expr: { $gte: [{ $subtract: ['$physicalStock', '$reservedStock'] }, qty] },
        },
        { $inc: { physicalStock: -qty } },
        { new: true, session }
      );
      if (!updated) {
        throw new AppError(`Insufficient available stock in source warehouse for ${product.name}`, 409, 'INSUFFICIENT_STOCK');
      }
      changedQty = -qty;
      newQuantityForLog = updated.physicalStock;
      break;
    }

    case MOVEMENT_TYPES.STOCK_ADJUSTMENT: {
      if (qty < 0) {
        const absQty = Math.abs(qty);
        const updated = await Inventory.findOneAndUpdate(
          {
            _id: inv._id,
            $expr: { $gte: [{ $subtract: ['$physicalStock', '$reservedStock'] }, absQty] },
          },
          { $inc: { physicalStock: -absQty } },
          { new: true, session }
        );
        if (!updated) {
          throw new AppError(
            `Adjustment would cause negative available stock for ${product.name}`,
            409,
            'NEGATIVE_STOCK_FORBIDDEN'
          );
        }
        newQuantityForLog = updated.physicalStock;
      } else {
        const updated = await Inventory.findOneAndUpdate(
          { _id: inv._id },
          { $inc: { physicalStock: qty } },
          { new: true, session }
        );
        newQuantityForLog = updated.physicalStock;
      }
      break;
    }

    case MOVEMENT_TYPES.PHYSICAL_VERIFICATION: {
      await Inventory.updateOne(
        { _id: inv._id },
        { $set: { lastVerifiedAt: new Date(), lastVerifiedBy: performedBy } },
        { session }
      );
      changedQty = 0;
      newQuantityForLog = previousPhysical;
      break;
    }

    default:
      throw new AppError(`Unsupported movement type: ${movementType}`, 400, 'INVALID_MOVEMENT_TYPE');
  }

  if (!product.hasTransactions) {
    await Product.updateOne({ _id: product._id }, { $set: { hasTransactions: true } }, { session });
  }

  const movementDoc = {
    product: productId,
    warehouse: warehouseId,
    movementType,
    previousQuantity: previousPhysical,
    changedQuantity: changedQty,
    newQuantity: newQuantityForLog,
    unitCost: effectiveUnitCost,
    performedBy,
    referenceModel,
    referenceId,
    referenceNumber,
    batchNumber,
    reason,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  };

  const [movement] = await StockMovement.create([movementDoc], { session });

  return { duplicate: false, movement, weightedAvgCost: effectiveUnitCost };
};
