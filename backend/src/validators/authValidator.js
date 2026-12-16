import { z } from 'zod';

export const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const registerAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required'),
  password: z
    .string()
    .regex(
      passwordRegex,
      'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol'
    ),
  designation: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(25).optional(),
});

export const loginSchema = z.object({
  identifier: z.string().min(2, 'Email or User ID is required'),
  password: z.string().min(1, 'Password is required'),
  portal: z.enum(['admin', 'manager', 'employee']),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  newPassword: z
    .string()
    .regex(
      passwordRegex,
      'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol'
    ),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .regex(
      passwordRegex,
      'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol'
    ),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(25).optional(),
  address: z.string().max(300).optional(),
  emergencyContact: z.string().max(120).optional(),
  avatar: z.string().optional(),
  preferences: z
    .object({
      theme: z.enum(['light', 'dark', 'system']).optional(),
      emailNotifications: z.boolean().optional(),
      reducedMotion: z.boolean().optional(),
    })
    .optional(),
});
