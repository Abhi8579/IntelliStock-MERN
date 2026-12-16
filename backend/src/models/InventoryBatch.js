import mongoose from 'mongoose';

const inventoryBatchSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    batchNumber: { type: String, required: true, trim: true, uppercase: true },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null, index: true },
    quantity: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, required: true, min: 0 },
    purchaseOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', default: null },
    status: {
      type: String,
      enum: ['active', 'near_expiry', 'expired', 'depleted'],
      default: 'active',
    },
  },
  { timestamps: true }
);

inventoryBatchSchema.index({ product: 1, warehouse: 1, batchNumber: 1 }, { unique: true });

export const InventoryBatch = mongoose.model('InventoryBatch', inventoryBatchSchema);
