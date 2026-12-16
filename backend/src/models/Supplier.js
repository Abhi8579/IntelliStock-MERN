import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    gstin: { type: String, default: '', uppercase: true, trim: true },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      country: { type: String, default: 'India' },
      postalCode: { type: String, default: '' },
    },
    leadTimeDays: { type: Number, default: 5, min: 1 },
    paymentTerms: { type: String, default: 'Net 30' },
    rating: { type: Number, default: 4.5, min: 1, max: 5 },
    totalPurchasedAmount: { type: Number, default: 0 },
    totalPaidAmount: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'inactive', 'blacklisted'], default: 'active', index: true },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

supplierSchema.virtual('outstandingAmount').get(function () {
  return Math.max(0, (this.totalPurchasedAmount || 0) - (this.totalPaidAmount || 0));
});

supplierSchema.set('toJSON', { virtuals: true });
supplierSchema.set('toObject', { virtuals: true });
supplierSchema.index({ companyName: 'text', contactPerson: 'text', code: 'text' });

export const Supplier = mongoose.model('Supplier', supplierSchema);
