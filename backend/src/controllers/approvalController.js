import { runInTransaction } from '../config/db.js';
import {
  ApprovalRequest,
  Product,
  PurchaseOrder,
  User,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateEmployeeCode } from '../utils/idGenerator.js';
import { APPROVAL_STATUS, APPROVAL_TYPES, MOVEMENT_TYPES, PO_STATUS, ROLES } from '../utils/constants.js';
import { assertWarehouseAccess, getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { applyStockMovement } from '../services/inventoryService.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

export const listApprovals = asyncHandler(async (req, res) => {
  const { status, requestType } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (requestType) filter.requestType = requestType;

  if (req.user.role === ROLES.EMPLOYEE) {
    filter.requestedBy = req.user._id;
  } else if (req.user.role === ROLES.MANAGER) {
    const whIds = getUserWarehouseIds(req.user);
    filter.$or = [
      { requestedBy: req.user._id },
      { requiredApproverRole: ROLES.MANAGER, warehouse: { $in: whIds } },
    ];
  }

  const approvals = await ApprovalRequest.find(filter)
    .populate('requestedBy', 'fullName employeeCode role')
    .populate('decisionBy', 'fullName employeeCode role')
    .populate('warehouse', 'name code')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { data: approvals });
});

export const decideApprovalRequest = asyncHandler(async (req, res) => {
  const { decision, comment = '' } = req.body;
  if (!['approved', 'rejected'].includes(decision)) {
    throw new AppError('Decision must be approved or rejected', 400, 'INVALID_DECISION');
  }

  const request = await ApprovalRequest.findById(req.params.id);
  if (!request) throw new AppError('Approval request not found', 404, 'APPROVAL_NOT_FOUND');

  if (req.user.role === ROLES.EMPLOYEE) {
    throw new AppError('Employees cannot approve or reject requests', 403, 'FORBIDDEN');
  }
  if (req.user.role === ROLES.MANAGER && request.requiredApproverRole === ROLES.ADMIN) {
    throw new AppError('This request requires Admin authorization', 403, 'ADMIN_REQUIRED');
  }
  if (req.user.role === ROLES.MANAGER && request.warehouse) {
    assertWarehouseAccess(req.user, request.warehouse);
  }
  if (String(request.requestedBy) === String(req.user._id) && req.user.role !== ROLES.ADMIN) {
    throw new AppError('You cannot approve your own request', 403, 'SELF_APPROVAL_FORBIDDEN');
  }

  let updatedRequest;
  await runInTransaction(async (session) => {
    // Atomic lock: only transition if currently pending and not yet executed
    const locked = await ApprovalRequest.findOneAndUpdate(
      { _id: request._id, status: APPROVAL_STATUS.PENDING, operationExecuted: false },
      {
        $set: {
          status: decision,
          decisionBy: req.user._id,
          decisionAt: new Date(),
          ...(decision === 'approved' ? { approvalComments: comment } : { rejectionReason: comment }),
        },
        $push: {
          history: { status: decision, by: req.user._id, comment },
        },
      },
      { new: true, session }
    );

    if (!locked) {
      throw new AppError('This approval request has already been decided', 409, 'ALREADY_DECIDED');
    }

    if (decision === APPROVAL_STATUS.APPROVED) {
      switch (locked.requestType) {
        case APPROVAL_TYPES.HIGH_VALUE_PO: {
          await PurchaseOrder.updateOne(
            { _id: locked.relatedId, status: PO_STATUS.PENDING_APPROVAL },
            { $set: { status: PO_STATUS.APPROVED, approvedBy: req.user._id, approvedAt: new Date() } },
            { session }
          );
          break;
        }
        case APPROVAL_TYPES.PRODUCT_ARCHIVAL: {
          await Product.updateOne({ _id: locked.relatedId }, { $set: { status: 'archived' } }, { session });
          break;
        }
        case APPROVAL_TYPES.STOCK_ADJUSTMENT: {
          const { productId, warehouseId, quantity, reason } = locked.payload || {};
          if (productId && warehouseId && quantity) {
            await applyStockMovement({
              productId,
              warehouseId,
              movementType: MOVEMENT_TYPES.STOCK_ADJUSTMENT,
              quantity: Number(quantity),
              performedBy: req.user._id,
              referenceModel: 'ApprovalRequest',
              referenceId: locked._id,
              referenceNumber: locked.requestNumber,
              reason: reason || `Approved adjustment (${locked.requestNumber})`,
              idempotencyKey: `apr-adj-${locked._id}`,
              session,
            });
          }
          break;
        }
        case APPROVAL_TYPES.NEW_EMPLOYEE_ACCOUNT: {
          const empData = locked.payload || {};
          const existing = await User.findOne({ email: empData.email?.toLowerCase() }).session(session);
          if (!existing && empData.email) {
            await User.create(
              [
                {
                  ...empData,
                  employeeCode: generateEmployeeCode('employee'),
                  email: empData.email.toLowerCase(),
                  password: empData.password || 'Welcome@123',
                  role: 'employee',
                  mustChangePassword: true,
                },
              ],
              { session }
            );
          }
          break;
        }
        default:
          break;
      }

      locked.operationExecuted = true;
      await locked.save({ session });
    } else if (locked.requestType === APPROVAL_TYPES.HIGH_VALUE_PO) {
      await PurchaseOrder.updateOne(
        { _id: locked.relatedId, status: PO_STATUS.PENDING_APPROVAL },
        { $set: { status: PO_STATUS.CANCELLED } },
        { session }
      );
    }

    updatedRequest = locked;
  });

  await createNotification({
    recipient: request.requestedBy,
    category: 'approval',
    severity: decision === 'approved' ? 'success' : 'warning',
    title: `Request ${request.requestNumber} ${decision.toUpperCase()}`,
    message: `Your request "${request.title}" was ${decision} by ${req.user.fullName}.`,
    relatedModel: 'ApprovalRequest',
    relatedId: request._id,
  });

  await recordAuditLog({
    user: req.user,
    action: `APPROVAL_${decision.toUpperCase()}`,
    resourceType: 'ApprovalRequest',
    resourceId: request._id,
    warehouse: request.warehouse,
    summary: `${decision.toUpperCase()} approval request ${request.requestNumber} (${request.requestType})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    message: `Approval request ${decision}`,
    data: updatedRequest,
  });
});
