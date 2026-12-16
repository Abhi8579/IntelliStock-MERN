import { ActivityLog } from '../models/index.js';

export const recordAuditLog = async (
  {
    user,
    action,
    resourceType,
    resourceId = '',
    warehouse = null,
    summary,
    changes = null,
    ipAddress = '',
  },
  session = null
) => {
  if (!user) return null;
  const doc = {
    user: user._id || user.id,
    userName: user.fullName || 'System',
    role: user.role || 'admin',
    action,
    resourceType,
    resourceId: resourceId ? String(resourceId) : '',
    warehouse: warehouse?._id || warehouse || null,
    summary,
    changes,
    ipAddress,
  };
  if (session) {
    const [created] = await ActivityLog.create([doc], { session });
    return created;
  }
  return ActivityLog.create(doc);
};
