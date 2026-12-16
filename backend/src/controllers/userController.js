import {
  ApprovalRequest,
  Attendance,
  BusinessObjective,
  LeaveRequest,
  Task,
  User,
  Warehouse,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode, generateEmployeeCode } from '../utils/idGenerator.js';
import { APPROVAL_TYPES, ROLES } from '../utils/constants.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification, notifyRolesAndWarehouse } from '../services/notificationService.js';
import { getUserWarehouseIds } from '../middleware/authMiddleware.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { role, warehouse, isActive, search } = req.query;
  const { page, limit, skip } = getPagination(req.query);

  const filter = { isDeleted: false };
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';

  if (req.user.role === ROLES.MANAGER) {
    const allowedWh = getUserWarehouseIds(req.user);
    filter.role = ROLES.EMPLOYEE;
    filter.$or = [
      { assignedWarehouse: { $in: allowedWh } },
      { reportingManager: req.user._id },
    ];
  } else if (req.user.role === ROLES.EMPLOYEE) {
    // Employees can only see peers/manager in their warehouse for messaging directory
    filter.$or = [
      { assignedWarehouse: req.user.assignedWarehouse?._id || req.user.assignedWarehouse },
      { _id: req.user.reportingManager?._id || req.user.reportingManager },
      { role: ROLES.ADMIN },
    ];
  } else if (warehouse) {
    filter.$or = [{ assignedWarehouse: warehouse }, { assignedWarehouses: warehouse }];
  }

  if (search) {
    const rx = new RegExp(search, 'i');
    filter.$and = [
      ...(filter.$and || []),
      { $or: [{ fullName: rx }, { email: rx }, { employeeCode: rx }, { designation: rx }] },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select(req.user.role === ROLES.EMPLOYEE ? 'fullName email employeeCode role designation assignedWarehouse avatar' : '-password')
      .populate('assignedWarehouse', 'name code')
      .populate('reportingManager', 'fullName employeeCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: users,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getUserProfile = asyncHandler(async (req, res) => {
  const target = await User.findOne({ _id: req.params.id, isDeleted: false })
    .select('-password')
    .populate('assignedWarehouse', 'name code location status')
    .populate('assignedWarehouses', 'name code')
    .populate('reportingManager', 'fullName email employeeCode designation');

  if (!target) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (req.user.role === ROLES.MANAGER) {
    const allowedWh = getUserWarehouseIds(req.user);
    const targetWh = String(target.assignedWarehouse?._id || target.assignedWarehouse || '');
    const isSelf = String(target._id) === String(req.user._id);
    const isTeamMember =
      target.role === ROLES.EMPLOYEE &&
      (allowedWh.includes(targetWh) || String(target.reportingManager?._id || target.reportingManager) === String(req.user._id));
    if (!isSelf && !isTeamMember) {
      throw new AppError('Unauthorized to view this user profile', 403, 'FORBIDDEN');
    }
  } else if (req.user.role === ROLES.EMPLOYEE && String(target._id) !== String(req.user._id)) {
    throw new AppError('Employees can only view their own detailed profile', 403, 'FORBIDDEN');
  }

  const [tasks, attendance, leaves, objectives] = await Promise.all([
    Task.find({ assignedTo: target._id }).sort({ createdAt: -1 }).limit(20),
    Attendance.find({ user: target._id }).sort({ dateKey: -1 }).limit(30),
    LeaveRequest.find({ employee: target._id }).sort({ createdAt: -1 }).limit(15),
    target.role === ROLES.MANAGER
      ? BusinessObjective.find({ assignedManager: target._id }).sort({ createdAt: -1 })
      : Promise.resolve([]),
  ]);

  const completedTasks = tasks.filter((t) => t.status === 'verified_completed').length;
  const totalTasks = tasks.length;

  return sendSuccess(res, {
    data: {
      user: target,
      metrics: {
        totalTasks,
        completedTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        attendanceDays: attendance.length,
      },
      recentTasks: tasks,
      recentAttendance: attendance,
      leaveHistory: leaves,
      objectives,
    },
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const payload = req.body;
  const existing = await User.findOne({ email: payload.email.toLowerCase() });
  if (existing) {
    throw new AppError('A user with this email already exists', 409, 'EMAIL_EXISTS');
  }

  // Managers cannot independently create privileged accounts — they submit an approval request for Admin
  if (req.user.role === ROLES.MANAGER) {
    if (payload.role !== ROLES.EMPLOYEE) {
      throw new AppError('Managers can only request new Employee accounts', 403, 'FORBIDDEN_ROLE_CREATION');
    }

    const request = await ApprovalRequest.create({
      requestNumber: generateCode('APR'),
      requestedBy: req.user._id,
      requestType: APPROVAL_TYPES.NEW_EMPLOYEE_ACCOUNT,
      title: `New Employee Request: ${payload.fullName}`,
      description: `Manager ${req.user.fullName} requested an employee account for ${payload.fullName} (${payload.designation || 'Warehouse Associate'}).`,
      warehouse: payload.assignedWarehouse || req.user.assignedWarehouse?._id || req.user.assignedWarehouse,
      payload: {
        ...payload,
        reportingManager: String(req.user._id),
      },
      requiredApproverRole: ROLES.ADMIN,
      priority: 'medium',
      history: [{ status: 'pending', by: req.user._id, comment: 'Submitted by Manager' }],
    });

    await notifyRolesAndWarehouse({
      roles: [ROLES.ADMIN],
      category: 'approval',
      severity: 'info',
      title: 'New Employee Account Request',
      message: `${req.user.fullName} requested account creation for ${payload.fullName}.`,
      link: '/admin/approvals',
      relatedModel: 'ApprovalRequest',
      relatedId: request._id,
    });

    return sendSuccess(res, {
      statusCode: 202,
      message: 'Employee account request submitted for Admin approval',
      data: { approvalRequest: request },
    });
  }

  // Admin directly creates Manager or Employee
  const employeeCode = generateEmployeeCode(payload.role);
  const tempPassword = payload.password || 'Welcome@123';

  const user = await User.create({
    ...payload,
    employeeCode,
    email: payload.email.toLowerCase(),
    password: tempPassword,
    assignedWarehouses: payload.assignedWarehouse
      ? [...new Set([payload.assignedWarehouse, ...(payload.assignedWarehouses || [])])]
      : payload.assignedWarehouses || [],
  });

  if (payload.role === ROLES.MANAGER && payload.assignedWarehouse) {
    await Warehouse.updateOne({ _id: payload.assignedWarehouse }, { $set: { manager: user._id } });
  }

  await recordAuditLog({
    user: req.user,
    action: 'USER_CREATED',
    resourceType: 'User',
    resourceId: user._id,
    warehouse: user.assignedWarehouse,
    summary: `Admin created ${user.role} account ${user.fullName} (${user.employeeCode})`,
    ipAddress: req.ip || '',
  });

  const populated = await User.findById(user._id)
    .select('-password')
    .populate('assignedWarehouse', 'name code')
    .populate('reportingManager', 'fullName employeeCode');

  return sendSuccess(res, {
    statusCode: 201,
    message: `${payload.role} account created successfully`,
    data: { user: populated },
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findOne({ _id: id, isDeleted: false });
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  // Never allow self-escalation or non-admin role changes
  const updates = { ...req.body };
  delete updates.password;
  if (updates.role && updates.role !== user.role && req.user.role !== ROLES.ADMIN) {
    throw new AppError('Only Admin can change user roles', 403, 'FORBIDDEN_ROLE_CHANGE');
  }

  const prevWarehouse = user.assignedWarehouse ? String(user.assignedWarehouse) : null;
  Object.assign(user, updates);
  if (updates.assignedWarehouse) {
    user.assignedWarehouses = [...new Set([updates.assignedWarehouse, ...(user.assignedWarehouses || []).map(String)])];
  }
  await user.save();

  if (user.role === ROLES.MANAGER && updates.assignedWarehouse && String(updates.assignedWarehouse) !== prevWarehouse) {
    await Warehouse.updateOne({ _id: updates.assignedWarehouse }, { $set: { manager: user._id } });
  }

  await recordAuditLog({
    user: req.user,
    action: 'USER_UPDATED',
    resourceType: 'User',
    resourceId: user._id,
    warehouse: user.assignedWarehouse,
    summary: `Updated account details for ${user.fullName} (${user.employeeCode})`,
    changes: Object.keys(updates),
    ipAddress: req.ip || '',
  });

  const populated = await User.findById(user._id)
    .select('-password')
    .populate('assignedWarehouse', 'name code')
    .populate('reportingManager', 'fullName employeeCode');

  return sendSuccess(res, {
    message: 'User updated successfully',
    data: { user: populated },
  });
});

export const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, isDeleted: false });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  if (String(user._id) === String(req.user._id)) {
    throw new AppError('You cannot deactivate your own account', 400, 'SELF_DEACTIVATION_FORBIDDEN');
  }

  user.isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : !user.isActive;
  await user.save();

  await recordAuditLog({
    user: req.user,
    action: user.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    resourceType: 'User',
    resourceId: user._id,
    summary: `${user.isActive ? 'Activated' : 'Deactivated'} user ${user.fullName}`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
    data: { user: { _id: user._id, isActive: user.isActive } },
  });
});

export const listBusinessObjectives = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === ROLES.MANAGER) {
    filter.assignedManager = req.user._id;
  } else if (req.query.manager) {
    filter.assignedManager = req.query.manager;
  }

  const objectives = await BusinessObjective.find(filter)
    .populate('assignedManager', 'fullName employeeCode designation')
    .populate('warehouse', 'name code')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { data: objectives });
});

export const createBusinessObjective = asyncHandler(async (req, res) => {
  const objective = await BusinessObjective.create({
    ...req.body,
    objectiveCode: generateCode('OBJ'),
    assignedBy: req.user._id,
  });

  await createNotification({
    recipient: objective.assignedManager,
    category: 'task',
    severity: 'info',
    title: 'New Business Objective Assigned',
    message: `You have been assigned objective "${objective.title}".`,
    link: '/manager/profile',
    relatedModel: 'BusinessObjective',
    relatedId: objective._id,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Business objective assigned',
    data: objective,
  });
});

export const updateBusinessObjective = asyncHandler(async (req, res) => {
  const obj = await BusinessObjective.findById(req.params.id);
  if (!obj) throw new AppError('Objective not found', 404, 'OBJECTIVE_NOT_FOUND');

  if (req.user.role === ROLES.MANAGER && String(obj.assignedManager) !== String(req.user._id)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  Object.assign(obj, req.body);
  if (obj.targetValue > 0 && req.body.currentValue !== undefined) {
    obj.progress = Math.min(100, Math.round((obj.currentValue / obj.targetValue) * 100));
    if (obj.progress >= 100) obj.status = 'completed';
  }
  await obj.save();

  return sendSuccess(res, { message: 'Objective updated', data: obj });
});
