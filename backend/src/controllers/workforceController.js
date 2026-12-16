import { Attendance, LeaveRequest, Task, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/idGenerator.js';
import { ROLES, TASK_STATUS, roundCurrency } from '../utils/constants.js';
import { assertWarehouseAccess, getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification, notifyRolesAndWarehouse } from '../services/notificationService.js';

// ================= TASKS =================
export const listTasks = asyncHandler(async (req, res) => {
  const { status, priority, assignedTo, warehouse, overdue } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.user.role === ROLES.EMPLOYEE) {
    filter.assignedTo = req.user._id;
  } else if (req.user.role === ROLES.MANAGER) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
    if (assignedTo) filter.assignedTo = assignedTo;
  } else {
    if (warehouse) filter.warehouse = warehouse;
    if (assignedTo) filter.assignedTo = assignedTo;
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (overdue === 'true') {
    filter.deadline = { $lt: new Date() };
    filter.status = { $ne: TASK_STATUS.VERIFIED_COMPLETED };
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', 'fullName employeeCode designation avatar')
      .populate('assignedBy', 'fullName employeeCode role')
      .populate('warehouse', 'name code')
      .populate('comments.author', 'fullName role employeeCode')
      .sort({ deadline: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: tasks,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const createTask = asyncHandler(async (req, res) => {
  const { assignedTo, warehouse, title, description, taskType, priority, deadline, checklist, relatedModel, relatedId } =
    req.body;

  assertWarehouseAccess(req.user, warehouse);

  const assignee = await User.findById(assignedTo);
  if (!assignee || assignee.isDeleted || !assignee.isActive) {
    throw new AppError('Assigned user is unavailable', 404, 'ASSIGNEE_NOT_FOUND');
  }

  const task = await Task.create({
    taskCode: generateCode('TSK'),
    title,
    description: description || '',
    taskType: taskType || 'general',
    assignedTo,
    assignedBy: req.user._id,
    warehouse,
    relatedModel: relatedModel || '',
    relatedId: relatedId || null,
    priority: priority || 'medium',
    deadline: new Date(deadline),
    checklist: checklist || [],
    timeline: [{ action: 'Task assigned', by: req.user._id, note: title }],
  });

  await createNotification({
    recipient: assignedTo,
    category: 'task',
    severity: priority === 'urgent' ? 'warning' : 'info',
    title: `New Task Assigned: ${title}`,
    message: `${req.user.fullName} assigned you "${title}" (${task.taskCode}).`,
    link: '/employee/tasks',
    relatedModel: 'Task',
    relatedId: task._id,
  });

  await recordAuditLog({
    user: req.user,
    action: 'TASK_ASSIGNED',
    resourceType: 'Task',
    resourceId: task._id,
    warehouse,
    summary: `Assigned task ${task.taskCode} ("${title}") to ${assignee.fullName}`,
    ipAddress: req.ip || '',
  });

  const populated = await Task.findById(task._id)
    .populate('assignedTo', 'fullName employeeCode')
    .populate('warehouse', 'name code');

  return sendSuccess(res, { statusCode: 201, message: 'Task assigned successfully', data: populated });
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const { status, progress, completionNotes, completionEvidence, rejectionFeedback, checklist } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');

  const isAssignee = String(task.assignedTo) === String(req.user._id);
  if (req.user.role === ROLES.EMPLOYEE && !isAssignee) {
    throw new AppError('You can only update your own assigned tasks', 403, 'FORBIDDEN_TASK');
  }
  if (req.user.role === ROLES.MANAGER) {
    assertWarehouseAccess(req.user, task.warehouse);
  }

  if (status) {
    // Employees cannot self-verify completed tasks
    if (status === TASK_STATUS.VERIFIED_COMPLETED && req.user.role === ROLES.EMPLOYEE) {
      throw new AppError('Only a Manager or Admin can verify and complete a task', 403, 'VERIFICATION_REQUIRED');
    }

    if (status === TASK_STATUS.ACCEPTED && task.status === TASK_STATUS.TO_DO) {
      task.status = TASK_STATUS.ACCEPTED;
      task.progress = Math.max(task.progress, 10);
    } else if (status === TASK_STATUS.IN_PROGRESS) {
      task.status = TASK_STATUS.IN_PROGRESS;
      task.progress = Math.max(task.progress, 25);
      if (rejectionFeedback) {
        task.verificationStatus = 'rejected';
        task.rejectionFeedback = rejectionFeedback;
      }
    } else if (status === TASK_STATUS.SUBMITTED_FOR_REVIEW) {
      task.status = TASK_STATUS.SUBMITTED_FOR_REVIEW;
      task.progress = 100;
      task.verificationStatus = 'pending';
      if (completionNotes) task.completionNotes = completionNotes;
      if (completionEvidence) task.completionEvidence = completionEvidence;

      await createNotification({
        recipient: task.assignedBy,
        category: 'task',
        severity: 'info',
        title: `Task Submitted for Review: ${task.taskCode}`,
        message: `${req.user.fullName} submitted "${task.title}" for verification.`,
        link: '/manager/tasks',
        relatedModel: 'Task',
        relatedId: task._id,
      });
    } else if (status === TASK_STATUS.VERIFIED_COMPLETED) {
      task.status = TASK_STATUS.VERIFIED_COMPLETED;
      task.progress = 100;
      task.verificationStatus = 'verified';
      task.verifiedBy = req.user._id;
      task.verifiedAt = new Date();

      await createNotification({
        recipient: task.assignedTo,
        category: 'task',
        severity: 'success',
        title: `Task Verified: ${task.taskCode}`,
        message: `Your task "${task.title}" was verified and marked completed.`,
        link: '/employee/tasks',
        relatedModel: 'Task',
        relatedId: task._id,
      });
    } else {
      task.status = status;
    }

    task.timeline.push({
      action: `Status -> ${task.status}`,
      by: req.user._id,
      note: rejectionFeedback || completionNotes || '',
    });
  }

  if (progress !== undefined) task.progress = Math.min(100, Math.max(0, Number(progress)));
  if (checklist) task.checklist = checklist;
  if (completionNotes !== undefined) task.completionNotes = completionNotes;

  await task.save();

  if (status === TASK_STATUS.VERIFIED_COMPLETED) {
    await recordAuditLog({
      user: req.user,
      action: 'TASK_VERIFIED',
      resourceType: 'Task',
      resourceId: task._id,
      warehouse: task.warehouse,
      summary: `Verified completion of task ${task.taskCode}`,
      ipAddress: req.ip || '',
    });
  }

  return sendSuccess(res, { message: 'Task updated', data: task });
});

export const addTaskComment = asyncHandler(async (req, res) => {
  const { text } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new AppError('Task not found', 404, 'TASK_NOT_FOUND');

  task.comments.push({ author: req.user._id, text });
  await task.save();

  const updated = await Task.findById(task._id).populate('comments.author', 'fullName role employeeCode');
  return sendSuccess(res, { statusCode: 201, message: 'Comment added', data: updated.comments });
});

// ================= ATTENDANCE =================
export const checkIn = asyncHandler(async (req, res) => {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);

  const existing = await Attendance.findOne({ user: req.user._id, dateKey });
  if (existing) {
    throw new AppError('You have already checked in today', 409, 'DUPLICATE_CHECK_IN');
  }

  // Determine late status relative to shift startTime (HH:MM)
  const shiftStart = req.user.workShift?.startTime || '09:00';
  const [sh, sm] = shiftStart.split(':').map(Number);
  const shiftDate = new Date(now);
  shiftDate.setHours(sh, sm + 15, 0, 0); // 15-min grace period
  const isLate = now > shiftDate;
  const lateMinutes = isLate ? Math.round((now - shiftDate) / 60000) : 0;

  const record = await Attendance.create({
    user: req.user._id,
    warehouse: req.user.assignedWarehouse?._id || req.user.assignedWarehouse || null,
    dateKey,
    checkInAt: now,
    isLate,
    lateMinutes,
    shiftName: req.user.workShift?.name || 'Morning Shift',
    status: 'checked_in',
    notes: req.body?.notes || '',
  });

  await recordAuditLog({
    user: req.user,
    action: 'ATTENDANCE_CHECK_IN',
    resourceType: 'Attendance',
    resourceId: record._id,
    warehouse: record.warehouse,
    summary: `${req.user.fullName} checked in for ${dateKey}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Checked in successfully', data: record });
});

export const checkOut = asyncHandler(async (req, res) => {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);

  const record = await Attendance.findOne({ user: req.user._id, dateKey });
  if (!record) {
    throw new AppError('Cannot check out before checking in today', 400, 'NOT_CHECKED_IN');
  }
  if (record.checkOutAt) {
    throw new AppError('You have already checked out today', 409, 'DUPLICATE_CHECK_OUT');
  }

  record.checkOutAt = now;
  const hours = Math.max(0.01, (now - new Date(record.checkInAt)) / (1000 * 60 * 60));
  record.workingHours = roundCurrency(hours);
  record.status = hours >= 4 ? 'present' : 'half_day';
  await record.save();

  await recordAuditLog({
    user: req.user,
    action: 'ATTENDANCE_CHECK_OUT',
    resourceType: 'Attendance',
    resourceId: record._id,
    warehouse: record.warehouse,
    summary: `${req.user.fullName} checked out (${record.workingHours} hrs)`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: 'Checked out successfully', data: record });
});

export const listAttendance = asyncHandler(async (req, res) => {
  const { user, warehouse, month } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.user.role === ROLES.EMPLOYEE) {
    filter.user = req.user._id;
  } else if (req.user.role === ROLES.MANAGER) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
    if (user) filter.user = user;
  } else {
    if (user) filter.user = user;
    if (warehouse) filter.warehouse = warehouse;
  }

  if (month) {
    filter.dateKey = { $regex: `^${month}` };
  }

  const [records, total] = await Promise.all([
    Attendance.find(filter)
      .populate('user', 'fullName employeeCode role designation')
      .populate('warehouse', 'name code')
      .sort({ dateKey: -1, checkInAt: -1 })
      .skip(skip)
      .limit(limit),
    Attendance.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: records,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// ================= LEAVE REQUESTS =================
export const listLeaveRequests = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;

  if (req.user.role === ROLES.EMPLOYEE) {
    filter.employee = req.user._id;
  } else if (req.user.role === ROLES.MANAGER) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
  }

  const leaves = await LeaveRequest.find(filter)
    .populate('employee', 'fullName employeeCode designation role')
    .populate('warehouse', 'name code')
    .populate('approver', 'fullName employeeCode')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { data: leaves });
});

export const applyLeave = asyncHandler(async (req, res) => {
  const { leaveType, startDate, endDate, reason } = req.body;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (end < start) {
    throw new AppError('End date cannot be earlier than start date', 400, 'INVALID_DATES');
  }
  const totalDays = Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1);

  const leave = await LeaveRequest.create({
    requestCode: generateCode('LVE'),
    employee: req.user._id,
    warehouse: req.user.assignedWarehouse?._id || req.user.assignedWarehouse || null,
    leaveType,
    startDate: start,
    endDate: end,
    totalDays,
    reason,
  });

  await notifyRolesAndWarehouse({
    roles: req.user.role === ROLES.MANAGER ? [ROLES.ADMIN] : [ROLES.MANAGER, ROLES.ADMIN],
    warehouseId: leave.warehouse,
    category: 'leave',
    severity: 'info',
    title: `Leave Request: ${req.user.fullName}`,
    message: `${req.user.fullName} applied for ${totalDays} day(s) of ${leaveType} leave.`,
    link: req.user.role === ROLES.MANAGER ? '/admin/approvals' : '/manager/leaves',
    relatedModel: 'LeaveRequest',
    relatedId: leave._id,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Leave request submitted', data: leave });
});

export const reviewLeaveRequest = asyncHandler(async (req, res) => {
  const { decision, reviewComment = '' } = req.body;
  if (!['approved', 'rejected'].includes(decision)) {
    throw new AppError('Decision must be approved or rejected', 400, 'INVALID_DECISION');
  }

  const leave = await LeaveRequest.findById(req.params.id);
  if (!leave) throw new AppError('Leave request not found', 404, 'LEAVE_NOT_FOUND');
  if (leave.status !== 'pending') {
    throw new AppError('Leave request has already been processed', 409, 'ALREADY_PROCESSED');
  }
  if (String(leave.employee) === String(req.user._id)) {
    throw new AppError('You cannot approve or reject your own leave request', 403, 'SELF_APPROVAL_FORBIDDEN');
  }
  if (req.user.role === ROLES.MANAGER) {
    assertWarehouseAccess(req.user, leave.warehouse);
  }

  leave.status = decision;
  leave.approver = req.user._id;
  leave.reviewedAt = new Date();
  leave.reviewComment = reviewComment;
  await leave.save();

  await createNotification({
    recipient: leave.employee,
    category: 'leave',
    severity: decision === 'approved' ? 'success' : 'warning',
    title: `Leave Request ${decision.toUpperCase()}`,
    message: `Your leave request ${leave.requestCode} was ${decision}.${reviewComment ? ` Note: ${reviewComment}` : ''}`,
    link: '/employee/leaves',
    relatedModel: 'LeaveRequest',
    relatedId: leave._id,
  });

  return sendSuccess(res, { message: `Leave request ${decision}`, data: leave });
});
