import { Notification, User } from '../models/index.js';
import { getIO } from '../sockets/socketState.js';

export const createNotification = async ({
  recipient,
  category = 'system',
  severity = 'info',
  title,
  message,
  link = '',
  relatedModel = '',
  relatedId = null,
}) => {
  const notif = await Notification.create({
    recipient,
    category,
    severity,
    title,
    message,
    link,
    relatedModel,
    relatedId,
  });

  const io = getIO();
  if (io) {
    io.to(`user:${String(recipient)}`).emit('notification:new', notif);
  }
  return notif;
};

export const notifyRolesAndWarehouse = async ({
  roles = ['admin'],
  warehouseId = null,
  category = 'system',
  severity = 'info',
  title,
  message,
  link = '',
  relatedModel = '',
  relatedId = null,
}) => {
  const query = { isActive: true, isDeleted: false, $or: [] };
  if (roles.includes('admin')) {
    query.$or.push({ role: 'admin' });
  }
  if (roles.includes('manager')) {
    if (warehouseId) {
      query.$or.push({
        role: 'manager',
        $or: [{ assignedWarehouse: warehouseId }, { assignedWarehouses: warehouseId }],
      });
    } else {
      query.$or.push({ role: 'manager' });
    }
  }
  if (roles.includes('employee') && warehouseId) {
    query.$or.push({ role: 'employee', assignedWarehouse: warehouseId });
  }

  if (query.$or.length === 0) return [];
  const users = await User.find(query).select('_id');
  const uniqueIds = [...new Set(users.map((u) => String(u._id)))];

  const notifications = await Notification.insertMany(
    uniqueIds.map((recipient) => ({
      recipient,
      category,
      severity,
      title,
      message,
      link,
      relatedModel,
      relatedId,
    }))
  );

  const io = getIO();
  if (io) {
    for (const notif of notifications) {
      io.to(`user:${String(notif.recipient)}`).emit('notification:new', notif);
    }
  }
  return notifications;
};
