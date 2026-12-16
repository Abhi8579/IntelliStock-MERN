import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    companyName: { type: String, default: '', trim: true },
    email: { type: String, lowercase: true, trim: true, default: '' },
    phone: { type: String, required: true, trim: true },
    gstin: { type: String, default: '', uppercase: true, trim: true },
    billingAddress: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      country: { type: String, default: 'India' },
      postalCode: { type: String, default: '' },
    },
    customerType: { type: String, enum: ['retail', 'wholesale', 'enterprise'], default: 'retail' },
    totalOrders: { type: Number, default: 0 },
    totalSpending: { type: Number, default: 0 },
    totalPaid: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

customerSchema.virtual('pendingAmount').get(function () {
  return Math.max(0, (this.totalSpending || 0) - (this.totalPaid || 0));
});

customerSchema.set('toJSON', { virtuals: true });
customerSchema.set('toObject', { virtuals: true });
customerSchema.index({ name: 'text', companyName: 'text', phone: 'text', code: 'text' });

export const Customer = mongoose.model('Customer', customerSchema);
