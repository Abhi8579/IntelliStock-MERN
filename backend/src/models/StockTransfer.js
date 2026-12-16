import mongoose from 'mongoose';

const transferItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    batchNumber: { type: String, default: '' },
    unitCost: { type: Number, default: 0 },
  },
  { _id: false }
);

const stockTransferSchema = new mongoose.Schema(
  {
    transferNumber: { type: String, required: true, unique: true, uppercase: true },
    sourceWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    destinationWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    items: { type: [transferItemSchema], required: true, validate: (v) => v.length > 0 },
    status: {
      type: String,
      enum: ['requested', 'approved', 'dispatched', 'in_transit', 'received', 'rejected', 'cancelled'],
      default: 'requested',
      index: true,
    },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    dispatchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
    inTransitAt: { type: Date, default: null },
    receivedAt: { type: Date, default: null },
    notes: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
    timeline: [
      {
        status: { type: String, required: true },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
        note: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

export const StockTransfer = mongoose.model('StockTransfer', stockTransferSchema);
