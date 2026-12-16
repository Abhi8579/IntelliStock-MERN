import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, required: true, unique: true, uppercase: true },
    direction: { type: String, enum: ['inbound', 'outbound'], required: true, index: true },
    paymentType: {
      type: String,
      enum: ['sales_payment', 'purchase_payment', 'sales_refund', 'purchase_refund'],
      required: true,
    },
    referenceModel: { type: String, enum: ['SalesOrder', 'PurchaseOrder', 'Return'], required: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    partyModel: { type: String, enum: ['Customer', 'Supplier'], required: true },
    partyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: ['cash', 'upi', 'card', 'bank_transfer'], required: true },
    transactionRef: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
