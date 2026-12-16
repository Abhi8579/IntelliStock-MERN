import mongoose from 'mongoose';

const warehouseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    location: {
      address: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      country: { type: String, default: 'India' },
      postalCode: { type: String, default: '' },
    },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    capacityUnits: { type: Number, required: true, min: 100, default: 10000 },
    contactPhone: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    status: {
      type: String,
      enum: ['active', 'maintenance', 'inactive'],
      default: 'active',
      index: true,
    },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

warehouseSchema.index({ name: 'text', code: 'text', 'location.city': 'text' });

export const Warehouse = mongoose.model('Warehouse', warehouseSchema);
