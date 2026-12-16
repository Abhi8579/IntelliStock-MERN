import mongoose from 'mongoose';

const checklistItemSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const taskCommentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    taskCode: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    taskType: {
      type: String,
      enum: ['general', 'receiving', 'dispatch', 'verification', 'stock_count', 'maintenance'],
      default: 'general',
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    relatedModel: { type: String, enum: ['', 'Product', 'PurchaseOrder', 'SalesOrder', 'StockTransfer'], default: '' },
    relatedId: { type: mongoose.Schema.Types.ObjectId, default: null },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium', index: true },
    status: {
      type: String,
      enum: ['todo', 'accepted', 'in_progress', 'submitted_for_review', 'verified_completed'],
      default: 'todo',
      index: true,
    },
    startDate: { type: Date, default: Date.now },
    deadline: { type: Date, required: true, index: true },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    checklist: { type: [checklistItemSchema], default: [] },
    attachments: [{ url: String, name: String }],
    completionEvidence: [{ url: String, name: String, note: String }],
    completionNotes: { type: String, default: '' },
    comments: { type: [taskCommentSchema], default: [] },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    rejectionFeedback: { type: String, default: '' },
    timeline: [
      {
        action: { type: String, required: true },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
        note: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

taskSchema.index({ assignedTo: 1, status: 1 });
taskSchema.index({ warehouse: 1, status: 1, deadline: 1 });

export const Task = mongoose.model('Task', taskSchema);
