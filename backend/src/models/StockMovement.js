import mongoose from 'mongoose';

const stockMovementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    movementType: {
      type: String,
      required: true,
      enum: [
        'purchase_receipt',
        'sale_reservation',
        'sale_reservation_release',
        'sale_fulfillment',
        'sale_return_restock',
        'damage_report',
        'damage_removal',
        'stock_adjustment',
        'transfer_dispatch',
        'transfer_receipt',
        'physical_verification',
      ],
      index: true,
    },
    previousQuantity: { type: Number, required: true },
    changedQuantity: { type: Number, required: true },
    newQuantity: { type: Number, required: true },
    unitCost: { type: Number, default: 0 },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    referenceModel: { type: String, default: '' },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    referenceNumber: { type: String, default: '' },
    batchNumber: { type: String, default: '' },
    reason: { type: String, default: '' },
    idempotencyKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

stockMovementSchema.index({ warehouse: 1, createdAt: -1 });
stockMovementSchema.index({ product: 1, createdAt: -1 });

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
