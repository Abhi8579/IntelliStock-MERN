import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    barcode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    unit: {
      type: String,
      required: true,
      enum: ['pcs', 'box', 'kg', 'litre', 'pack', 'set', 'unit', 'roll'],
      default: 'pcs',
    },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 18, min: 0, max: 100 },
    minStockThreshold: { type: Number, default: 10, min: 0 },
    maxStockThreshold: { type: Number, default: 500, min: 1 },
    reorderQuantity: { type: Number, default: 25, min: 1 },
    safetyStock: { type: Number, default: 5, min: 0 },
    preferredSupplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    defaultWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
        isPrimary: { type: Boolean, default: false },
      },
    ],
    trackBatchAndExpiry: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['active', 'archived', 'draft'],
      default: 'active',
      index: true,
    },
    hasTransactions: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', sku: 'text', barcode: 'text', description: 'text' });

export const Product = mongoose.model('Product', productSchema);
