import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RefreshToken, Role, Setting, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateEmployeeCode } from '../utils/idGenerator.js';
import { recordAuditLog } from '../services/auditService.js';
import { sendEmail } from '../services/emailService.js';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      employeeCode: user.employeeCode,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );

const signRefreshToken = (user, rememberMe = false) =>
  jwt.sign(
    {
      sub: String(user._id),
      jti: crypto.randomBytes(16).toString('hex'),
    },
    env.jwtRefreshSecret,
    { expiresIn: rememberMe ? '30d' : env.jwtRefreshExpiresIn }
  );

const setAuthCookies = (res, accessToken, refreshToken, rememberMe = false) => {
  const cookieOpts = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  };
  res.cookie('accessToken', accessToken, {
    ...cookieOpts,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('refreshToken', refreshToken, {
    ...cookieOpts,
    maxAge: (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000,
  });
};

const clearAuthCookies = (res) => {
  const opts = { httpOnly: true, secure: env.cookieSecure, sameSite: env.cookieSameSite, path: '/' };
  res.clearCookie('accessToken', opts);
  res.clearCookie('refreshToken', opts);
};

const sanitizeUser = (userDoc) => {
  const obj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  return obj;
};

export const getSetupStatus = asyncHandler(async (_req, res) => {
  const [lockSetting, adminCount] = await Promise.all([
    Setting.findOne({ key: 'adminRegistrationLocked' }),
    User.countDocuments({ role: 'admin', isDeleted: false }),
  ]);
  const isLocked = Boolean(lockSetting?.value);
  return sendSuccess(res, {
    data: {
      needsSetup: !isLocked,
      isLocked,
      adminExists: adminCount > 0,
    },
  });
});

export const lockAdminSetup = asyncHandler(async (req, res) => {
  const locked = req.body?.locked !== undefined ? Boolean(req.body.locked) : true;
  await Setting.findOneAndUpdate(
    { key: 'adminRegistrationLocked' },
    {
      $set: {
        key: 'adminRegistrationLocked',
        value: locked,
        category: 'security',
        description: 'Locks public first-time admin registration on /register',
        updatedBy: req.user._id,
      },
    },
    { upsert: true, new: true }
  );

  await recordAuditLog({
    user: req.user,
    action: locked ? 'ADMIN_SETUP_LOCKED' : 'ADMIN_SETUP_UNLOCKED',
    resourceType: 'Setting',
    resourceId: 'adminRegistrationLocked',
    summary: `${req.user.fullName} ${locked ? 'locked' : 'unlocked'} public Admin registration`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    message: locked
      ? 'Admin registration is now locked. Public /register is disabled.'
      : 'Admin registration unlocked temporarily.',
    data: { isLocked: locked, needsSetup: !locked },
  });
});

export const registerInitialAdmin = asyncHandler(async (req, res) => {
  const lockSetting = await Setting.findOne({ key: 'adminRegistrationLocked' });
  if (lockSetting?.value) {
    throw new AppError(
      'Admin registration has been locked by the Administrator. New Manager or Employee accounts must be created inside the Admin Portal.',
      403,
      'SETUP_ALREADY_COMPLETED'
    );
  }

  const email = req.body.email.trim().toLowerCase();
  const duplicateEmail = await User.exists({ email });
  if (duplicateEmail) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const roleDefs = [
    { name: 'admin', displayName: 'System Administrator', description: 'Full organization authority', permissions: ['*'] },
    { name: 'manager', displayName: 'Warehouse Manager', description: 'Scoped warehouse & team operations', permissions: ['warehouse:*'] },
    { name: 'employee', displayName: 'Warehouse Employee', description: 'Daily tasks & authorized stock actions', permissions: ['tasks:*'] },
  ];
  await Promise.all(
    roleDefs.map((r) =>
      Role.findOneAndUpdate({ name: r.name }, { $setOnInsert: r }, { upsert: true, new: true })
    )
  );
  const adminRole = await Role.findOne({ name: 'admin' });
  const employeeCode = generateEmployeeCode('admin');

  const admin = await User.create({
    employeeCode,
    fullName: req.body.fullName.trim(),
    email,
    password: req.body.password,
    role: 'admin',
    roleRef: adminRole?._id || null,
    designation: req.body.designation?.trim() || 'Chief Operations Officer',
    department: req.body.department?.trim() || 'Executive Management',
    phone: req.body.phone?.trim() || '',
    isActive: true,
    mustChangePassword: false,
    lastLoginAt: new Date(),
    loginHistory: [
      {
        portal: 'admin',
        ipAddress: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
        status: 'success',
      },
    ],
  });

  const accessToken = signAccessToken(admin);
  const refreshToken = signRefreshToken(admin, true);

  await RefreshToken.create({
    user: admin._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  });

  await recordAuditLog({
    user: admin,
    action: 'ADMIN_REGISTERED',
    resourceType: 'User',
    resourceId: admin._id,
    summary: `Initial Administrator ${admin.fullName} (${admin.employeeCode}) registered`,
    ipAddress: req.ip || '',
  });

  setAuthCookies(res, accessToken, refreshToken, true);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Initial Administrator account registered successfully',
    data: {
      user: sanitizeUser(admin),
      accessToken,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { identifier, password, portal, rememberMe } = req.body;
  const cleanId = identifier.trim();

  const user = await User.findOne({
    $or: [{ email: cleanId.toLowerCase() }, { employeeCode: cleanId.toUpperCase() }],
    isDeleted: false,
  })
    .select('+password')
    .populate('assignedWarehouse', 'name code status location')
    .populate('reportingManager', 'fullName email employeeCode');

  if (!user) {
    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  // Enforce strict portal separation
  if (user.role !== portal) {
    await User.updateOne(
      { _id: user._id },
      {
        $push: {
          loginHistory: {
            $each: [
              {
                portal,
                ipAddress: req.ip || '',
                userAgent: req.headers['user-agent'] || '',
                status: 'failed',
              },
            ],
            $slice: -30,
          },
        },
      }
    );
    throw new AppError(
      `This account belongs to the ${user.role.toUpperCase()} portal. Please use /${user.role}/login.`,
      403,
      'PORTAL_MISMATCH'
    );
  }

  if (!user.isActive) {
    throw new AppError('Account is deactivated. Please contact your administrator.', 403, 'ACCOUNT_INACTIVE');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    await User.updateOne(
      { _id: user._id },
      {
        $push: {
          loginHistory: {
            $each: [
              {
                portal,
                ipAddress: req.ip || '',
                userAgent: req.headers['user-agent'] || '',
                status: 'failed',
              },
            ],
            $slice: -30,
          },
        },
      }
    );
    throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, rememberMe);

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000),
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  });

  user.lastLoginAt = new Date();
  user.loginHistory.push({
    portal,
    ipAddress: req.ip || '',
    userAgent: req.headers['user-agent'] || '',
    status: 'success',
  });
  if (user.loginHistory.length > 30) {
    user.loginHistory = user.loginHistory.slice(-30);
  }
  await user.save();

  await recordAuditLog({
    user,
    action: 'USER_LOGIN',
    resourceType: 'User',
    resourceId: user._id,
    warehouse: user.assignedWarehouse?._id || user.assignedWarehouse,
    summary: `${user.fullName} (${user.role}) logged into ${portal} portal`,
    ipAddress: req.ip || '',
  });

  setAuthCookies(res, accessToken, refreshToken, rememberMe);

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      user: sanitizeUser(user),
      accessToken,
    },
  });
});

export const refreshSession = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!token) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtRefreshSecret);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(token);
  const storedToken = await RefreshToken.findOne({ tokenHash });
  if (!storedToken || storedToken.revokedAt || storedToken.expiresAt < new Date()) {
    throw new AppError('Refresh token has been revoked or expired', 401, 'TOKEN_REVOKED');
  }

  const user = await User.findById(decoded.sub)
    .select('-password')
    .populate('assignedWarehouse', 'name code status location')
    .populate('reportingManager', 'fullName email employeeCode');

  if (!user || !user.isActive || user.isDeleted) {
    throw new AppError('Account unavailable', 401, 'ACCOUNT_UNAVAILABLE');
  }

  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  const newHash = hashToken(newRefreshToken);

  storedToken.revokedAt = new Date();
  storedToken.replacedByTokenHash = newHash;
  await storedToken.save();

  await RefreshToken.create({
    user: user._id,
    tokenHash: newHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  });

  setAuthCookies(res, newAccessToken, newRefreshToken);

  return sendSuccess(res, {
    message: 'Session refreshed',
    data: {
      user: sanitizeUser(user),
      accessToken: newAccessToken,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (token) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(token), revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }
  if (req.user) {
    await recordAuditLog({
      user: req.user,
      action: 'USER_LOGOUT',
      resourceType: 'User',
      resourceId: req.user._id,
      summary: `${req.user.fullName} logged out`,
      ipAddress: req.ip || '',
    });
  }
  clearAuthCookies(res);
  return sendSuccess(res, { message: 'Logged out successfully' });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    data: { user: sanitizeUser(req.user) },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = ['fullName', 'phone', 'address', 'emergencyContact', 'avatar', 'preferences'];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const updated = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true })
    .select('-password')
    .populate('assignedWarehouse', 'name code status location')
    .populate('reportingManager', 'fullName email employeeCode');

  await recordAuditLog({
    user: req.user,
    action: 'PROFILE_UPDATED',
    resourceType: 'User',
    resourceId: req.user._id,
    summary: `${req.user.fullName} updated their profile`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: { user: sanitizeUser(updated) },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  user.password = newPassword;
  user.mustChangePassword = false;
  await user.save();

  // Revoke existing refresh tokens on password change
  await RefreshToken.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditLog({
    user: req.user,
    action: 'PASSWORD_CHANGED',
    resourceType: 'User',
    resourceId: user._id,
    summary: `${user.fullName} changed account password`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: 'Password updated successfully' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase(), isDeleted: false });

  // Generic success response to avoid email enumeration
  if (!user) {
    return sendSuccess(res, {
      message: 'If an account with that email exists, password reset instructions have been sent.',
    });
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'IntelliStock — Password Reset Request',
    text: `Reset your password using this link: ${resetUrl}`,
    html: `<p>Hello ${user.fullName},</p><p>Click <a href="${resetUrl}">here</a> to reset your IntelliStock password. This link expires in 30 minutes.</p>`,
  });

  return sendSuccess(res, {
    message: 'If an account with that email exists, password reset instructions have been sent.',
    ...(env.nodeEnv === 'development' || env.nodeEnv === 'test' ? { data: { devResetToken: rawToken } } : {}),
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const tokenHash = hashToken(token);

  const user = await User.findOne({
    passwordResetToken: tokenHash,
    passwordResetExpires: { $gt: new Date() },
    isDeleted: false,
  }).select('+password');

  if (!user) {
    throw new AppError('Reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
  }

  user.password = newPassword;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.mustChangePassword = false;
  await user.save();

  await RefreshToken.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  return sendSuccess(res, { message: 'Password has been reset successfully. You may now log in.' });
});
