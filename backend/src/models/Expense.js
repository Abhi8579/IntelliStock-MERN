import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    expenseNumber: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['rent', 'utilities', 'salaries', 'logistics', 'maintenance', 'marketing', 'software', 'other'],
      index: true,
    },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    expenseDate: { type: Date, required: true, default: Date.now, index: true },
    paymentMethod: { type: String, enum: ['cash', 'upi', 'card', 'bank_transfer'], default: 'bank_transfer' },
    vendorName: { type: String, default: '' },
    receiptUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Expense = mongoose.model('Expense', expenseSchema);
