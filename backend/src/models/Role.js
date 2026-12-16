import mongoose from 'mongoose';

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: ['admin', 'manager', 'employee'],
      lowercase: true,
      trim: true,
    },
    displayName: { type: String, required: true },
    description: { type: String, default: '' },
    permissions: [{ type: String }],
  },
  { timestamps: true }
);

export const Role = mongoose.model('Role', roleSchema);
