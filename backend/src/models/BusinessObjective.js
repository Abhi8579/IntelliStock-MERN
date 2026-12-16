import mongoose from 'mongoose';

const businessObjectiveSchema = new mongoose.Schema(
  {
    objectiveCode: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    assignedManager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null },
    targetMetric: { type: String, default: '' },
    targetValue: { type: Number, default: 100 },
    currentValue: { type: Number, default: 0 },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['active', 'in_progress', 'completed', 'overdue'], default: 'active' },
  },
  { timestamps: true }
);

export const BusinessObjective = mongoose.model('BusinessObjective', businessObjectiveSchema);
