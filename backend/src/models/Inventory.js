import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    physicalStock: { type: Number, required: true, default: 0, min: 0 },
    reservedStock: { type: Number, required: true, default: 0, min: 0 },
    damagedStock: { type: Number, required: true, default: 0, min: 0 },
    returnedStock: { type: Number, required: true, default: 0, min: 0 },
    weightedAvgCost: { type: Number, required: true, default: 0, min: 0 },
    lastVerifiedAt: { type: Date, default: null },
    lastVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    binLocation: { type: String, default: '' },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Mandatory unique compound index for product + warehouse
inventorySchema.index({ product: 1, warehouse: 1 }, { unique: true });
inventorySchema.index({ warehouse: 1, physicalStock: 1 });

inventorySchema.virtual('availableStock').get(function () {
  return Math.max(0, (this.physicalStock || 0) - (this.reservedStock || 0));
});

export const Inventory = mongoose.model('Inventory', inventorySchema);
