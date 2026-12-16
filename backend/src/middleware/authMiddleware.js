import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  let token = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const decoded = jwt.verify(token, env.jwtAccessSecret);
  const user = await User.findById(decoded.sub)
    .select('-password')
    .populate('assignedWarehouse', 'name code status location')
    .populate('reportingManager', 'fullName email employeeCode');

  if (!user || user.isDeleted) {
    throw new AppError('User account not found', 401, 'USER_NOT_FOUND');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact administrator.', 403, 'ACCOUNT_INACTIVE');
  }

  req.user = user;
  next();
});

export const authorizeRoles = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied: role '${req.user.role}' is not authorized for this resource`,
          403,
          'FORBIDDEN_ROLE'
        )
      );
    }
    next();
  };
};

export const getUserWarehouseIds = (user) => {
  const ids = new Set();
  if (user.assignedWarehouse) {
    ids.add(String(user.assignedWarehouse._id || user.assignedWarehouse));
  }
  if (Array.isArray(user.assignedWarehouses)) {
    for (const w of user.assignedWarehouses) {
      ids.add(String(w._id || w));
    }
  }
  return Array.from(ids);
};

export const assertWarehouseAccess = (user, warehouseId) => {
  if (user.role === 'admin') return true;
  if (!warehouseId) {
    throw new AppError('Warehouse context is required', 400, 'WAREHOUSE_REQUIRED');
  }
  const allowedIds = getUserWarehouseIds(user);
  if (!allowedIds.includes(String(warehouseId))) {
    throw new AppError('Access denied for this warehouse', 403, 'FORBIDDEN_WAREHOUSE');
  }
  return true;
};

export const requireWarehouseAccess = (field = 'warehouse', source = 'body') => {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    if (req.user.role === 'admin') return next();
    const warehouseId =
      source === 'params'
        ? req.params[field]
        : source === 'query'
        ? req.query[field]
        : req.body?.[field] || req.query?.[field] || req.params?.[field];

    if (!warehouseId) return next();
    try {
      assertWarehouseAccess(req.user, warehouseId);
      next();
    } catch (err) {
      next(err);
    }
  };
};
