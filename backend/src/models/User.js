import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const loginHistorySchema = new mongoose.Schema(
  {
    timestamp: { type: Date, default: Date.now },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    portal: { type: String, enum: ['admin', 'manager', 'employee'], required: true },
    status: { type: String, enum: ['success', 'failed'], default: 'success' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    employeeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      required: true,
      enum: ['admin', 'manager', 'employee'],
      index: true,
    },
    roleRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Role' },
    phone: { type: String, default: '', trim: true },
    avatar: { type: String, default: '' },
    designation: { type: String, default: '' },
    department: { type: String, default: 'Operations' },
    responsibilities: [{ type: String }],
    assignedWarehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      default: null,
      index: true,
    },
    assignedWarehouses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse' }],
    reportingManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    purchaseApprovalLimit: { type: Number, default: 25000, min: 0 },
    workShift: {
      name: { type: String, default: 'Morning Shift' },
      startTime: { type: String, default: '09:00' },
      endTime: { type: String, default: '18:00' },
    },
    joiningDate: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true, index: true },
    mustChangePassword: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
    lastLoginAt: { type: Date, default: null },
    loginHistory: { type: [loginHistorySchema], default: [] },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    preferences: {
      theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
      emailNotifications: { type: Boolean, default: true },
      reducedMotion: { type: Boolean, default: false },
    },
    address: { type: String, default: '' },
    emergencyContact: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, assignedWarehouse: 1, isActive: 1 });
userSchema.index({ fullName: 'text', email: 'text', employeeCode: 'text' });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model('User', userSchema);
