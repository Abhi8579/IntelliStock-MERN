import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null, index: true },
    dateKey: { type: String, required: true, index: true }, // YYYY-MM-DD in server local/UTC
    checkInAt: { type: Date, required: true },
    checkOutAt: { type: Date, default: null },
    workingHours: { type: Number, default: 0, min: 0 },
    isLate: { type: Boolean, default: false },
    lateMinutes: { type: Number, default: 0, min: 0 },
    shiftName: { type: String, default: 'Morning Shift' },
    status: {
      type: String,
      enum: ['checked_in', 'present', 'half_day', 'absent', 'on_leave'],
      default: 'checked_in',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

attendanceSchema.index({ user: 1, dateKey: 1 }, { unique: true });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
