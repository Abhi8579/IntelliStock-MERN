import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  appName: process.env.APP_NAME || 'IntelliStock',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/intellistock?replicaSet=rs0',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true' || process.env.MONGODB_URI === 'memory',
  autoSeedOnMemory: process.env.AUTO_SEED_ON_MEMORY !== 'false',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  seedAdminName: process.env.SEED_ADMIN_NAME || 'Vikramaditya Mehta',
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@intellistock.demo',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  enableDemoSeed: process.env.ENABLE_DEMO_SEED === 'true',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'IntelliStock <noreply@intellistock.app>',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  defaultCurrency: process.env.DEFAULT_CURRENCY || 'INR',
  highValuePoThreshold: Number(process.env.HIGH_VALUE_PO_THRESHOLD) || 50000,
  maxDiscountPercentManager: Number(process.env.MAX_DISCOUNT_PERCENT_MANAGER) || 15,
};
