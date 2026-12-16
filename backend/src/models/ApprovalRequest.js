import mongoose from 'mongoose';

const approvalRequestSchema = new mongoose.Schema(
  {
    requestNumber: { type: String, required: true, unique: true, uppercase: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestType: {
      type: String,
      required: true,
      enum: [
        'high_value_po',
        'new_employee_account',
        'product_archival',
        'warehouse_transfer',
        'stock_adjustment',
        'damaged_removal',
        'employee_leave',
        'exceptional_discount',
        'task_verification',
      ],
      index: true,
    },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    relatedModel: { type: String, default: '' },
    relatedId: { type: mongoose.Schema.Types.ObjectId, default: null },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null, index: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    requiredApproverRole: { type: String, enum: ['admin', 'manager'], required: true, index: true },
    assignedApprover: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    operationExecuted: { type: Boolean, default: false },
    decisionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decisionAt: { type: Date, default: null },
    approvalComments: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
    history: [
      {
        status: { type: String, required: true },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
        comment: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

export const ApprovalRequest = mongoose.model('ApprovalRequest', approvalRequestSchema);
