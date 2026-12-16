import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  getMe,
  getSetupStatus,
  lockAdminSetup,
  login,
  logout,
  refreshSession,
  registerInitialAdmin,
  resetPassword,
  updateProfile,
} from '../controllers/authController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/uploadMiddleware.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerAdminSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators/authValidator.js';

const router = Router();

router.get('/setup-status', getSetupStatus);
router.post('/register-admin', authLimiter, validateRequest(registerAdminSchema), registerInitialAdmin);
router.post('/lock-admin-setup', authenticate, authorizeRoles('admin'), lockAdminSetup);
router.post('/login', authLimiter, validateRequest(loginSchema), login);
router.post('/refresh', refreshSession);
router.post('/logout', logout);
router.post('/forgot-password', authLimiter, validateRequest(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authLimiter, validateRequest(resetPasswordSchema), resetPassword);

router.get('/me', authenticate, getMe);
router.patch('/profile', authenticate, validateRequest(updateProfileSchema), updateProfile);
router.post('/change-password', authenticate, validateRequest(changePasswordSchema), changePassword);

export default router;
