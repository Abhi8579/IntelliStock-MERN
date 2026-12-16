import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Role, User } from '../models/index.js';

const main = async () => {
  await connectDB();
  let adminRole = await Role.findOne({ name: 'admin' });
  if (!adminRole) {
    adminRole = await Role.create({
      name: 'admin',
      displayName: 'System Administrator',
      description: 'Full organization authority',
      permissions: ['*'],
    });
  }

  const existing = await User.findOne({ email: env.seedAdminEmail.toLowerCase() });
  if (existing) {
    console.log(`[SeedAdmin] Admin account ${existing.email} already exists.`);
  } else {
    const admin = await User.create({
      employeeCode: 'ADM-00001',
      fullName: env.seedAdminName,
      email: env.seedAdminEmail.toLowerCase(),
      password: env.seedAdminPassword,
      role: 'admin',
      roleRef: adminRole._id,
      designation: 'Chief Operations Officer',
      department: 'Executive Management',
      isActive: true,
      mustChangePassword: false,
    });
    console.log(`[SeedAdmin] Created initial admin: ${admin.email} (${admin.employeeCode})`);
  }

  await disconnectDB();
  process.exit(0);
};

main().catch((err) => {
  console.error('[SeedAdmin Error]', err);
  process.exit(1);
});
