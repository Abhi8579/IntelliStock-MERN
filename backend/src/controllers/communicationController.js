import {
  ActivityLog,
  Announcement,
  Conversation,
  Customer,
  Message,
  Notification,
  Product,
  PurchaseOrder,
  SalesOrder,
  Setting,
  Supplier,
  Task,
  User,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ROLES } from '../utils/constants.js';
import { getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { getIO, getOnlineUserIds } from '../sockets/socketState.js';
import { createNotification, notifyRolesAndWarehouse } from '../services/notificationService.js';
import { storeUploadedFile } from '../services/uploadService.js';
import { recordAuditLog } from '../services/auditService.js';

// ================= CONVERSATIONS & MESSAGES =================
export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ participants: req.user._id })
    .populate('participants', 'fullName employeeCode role designation avatar assignedWarehouse')
    .populate('warehouse', 'name code')
    .sort({ updatedAt: -1 })
    .lean();

  const onlineIds = new Set(getOnlineUserIds());
  const enriched = await Promise.all(
    conversations.map(async (conv) => {
      const unreadCount = await Message.countDocuments({
        conversation: conv._id,
        sender: { $ne: req.user._id },
        readBy: { $ne: req.user._id },
      });
      return {
        ...conv,
        unreadCount,
        participants: conv.participants.map((p) => ({
          ...p,
          isOnline: onlineIds.has(String(p._id)),
        })),
      };
    })
  );

  return sendSuccess(res, { data: enriched });
});

export const startOrGetConversation = asyncHandler(async (req, res) => {
  const { type = 'direct', recipientId, warehouseId, name } = req.body;

  if (type === 'direct') {
    if (!recipientId) throw new AppError('Recipient is required', 400, 'RECIPIENT_REQUIRED');
    const recipient = await User.findById(recipientId);
    if (!recipient || !recipient.isActive) throw new AppError('Recipient not found', 404, 'USER_NOT_FOUND');

    // Enforce authorization for direct messages
    if (req.user.role === ROLES.EMPLOYEE) {
      const sameWh =
        recipient.assignedWarehouse &&
        String(recipient.assignedWarehouse) === String(req.user.assignedWarehouse?._id || req.user.assignedWarehouse);
      const isMyManager = String(recipient._id) === String(req.user.reportingManager?._id || req.user.reportingManager);
      if (!sameWh && !isMyManager && recipient.role !== ROLES.ADMIN) {
        throw new AppError('You are not authorized to message users outside your warehouse/management chain', 403, 'FORBIDDEN_CHAT');
      }
    }

    let conv = await Conversation.findOne({
      type: 'direct',
      participants: { $all: [req.user._id, recipient._id], $size: 2 },
    }).populate('participants', 'fullName employeeCode role designation avatar');

    if (!conv) {
      conv = await Conversation.create({
        type: 'direct',
        participants: [req.user._id, recipient._id],
        createdBy: req.user._id,
      });
      conv = await conv.populate('participants', 'fullName employeeCode role designation avatar');
    }

    return sendSuccess(res, { data: conv });
  }

  // Warehouse group chat
  const whId = warehouseId || req.user.assignedWarehouse?._id || req.user.assignedWarehouse;
  if (!whId) throw new AppError('Warehouse is required for group chat', 400, 'WAREHOUSE_REQUIRED');

  const members = await User.find({
    $or: [{ assignedWarehouse: whId }, { assignedWarehouses: whId }, { role: ROLES.ADMIN }],
    isActive: true,
    isDeleted: false,
  }).select('_id');

  let conv = await Conversation.findOne({ type: 'warehouse_group', warehouse: whId }).populate(
    'participants',
    'fullName employeeCode role designation avatar'
  );
  if (!conv) {
    conv = await Conversation.create({
      type: 'warehouse_group',
      name: name || 'Warehouse Operations Team',
      warehouse: whId,
      participants: members.map((m) => m._id),
      createdBy: req.user._id,
    });
    conv = await conv.populate('participants', 'fullName employeeCode role designation avatar');
  }

  return sendSuccess(res, { data: conv });
});

export const getMessages = asyncHandler(async (req, res) => {
  const conv = await Conversation.findOne({
    _id: req.params.id,
    participants: req.user._id,
  });
  if (!conv) throw new AppError('Conversation not found or unauthorized', 404, 'CONVERSATION_NOT_FOUND');

  const messages = await Message.find({ conversation: conv._id })
    .populate('sender', 'fullName employeeCode role avatar')
    .sort({ createdAt: 1 })
    .limit(200);

  await Message.updateMany(
    { conversation: conv._id, readBy: { $ne: req.user._id } },
    { $addToSet: { readBy: req.user._id } }
  );

  return sendSuccess(res, { data: messages });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const conv = await Conversation.findOne({
    _id: req.params.id,
    participants: req.user._id,
  });
  if (!conv) throw new AppError('Conversation not found or unauthorized', 404, 'CONVERSATION_NOT_FOUND');

  const text = (req.body.text || '').trim();
  const attachments = [];
  if (req.file) {
    const stored = await storeUploadedFile(req.file, 'intellistock-chat');
    if (stored) attachments.push(stored);
  }
  if (!text && attachments.length === 0) {
    throw new AppError('Message text or attachment is required', 400, 'EMPTY_MESSAGE');
  }

  const message = await Message.create({
    conversation: conv._id,
    sender: req.user._id,
    text,
    attachments,
    readBy: [req.user._id],
  });

  conv.lastMessage = {
    text: text || `[Attachment: ${attachments[0]?.name}]`,
    sender: req.user._id,
    sentAt: message.createdAt,
  };
  await conv.save();

  const populated = await Message.findById(message._id).populate('sender', 'fullName employeeCode role avatar');

  const io = getIO();
  if (io) {
    io.to(`conv:${String(conv._id)}`).emit('message:new', populated);
  }

  for (const participantId of conv.participants) {
    if (String(participantId) !== String(req.user._id)) {
      await createNotification({
        recipient: participantId,
        category: 'message',
        severity: 'info',
        title: `New message from ${req.user.fullName}`,
        message: text ? text.slice(0, 80) : 'Sent an attachment',
        link: `/${req.user.role}/messages`,
        relatedModel: 'Conversation',
        relatedId: conv._id,
      });
    }
  }

  return sendSuccess(res, { statusCode: 201, message: 'Message sent', data: populated });
});

// ================= ANNOUNCEMENTS =================
export const listAnnouncements = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.user.role !== ROLES.ADMIN) {
    filter.$and = [
      { $or: [{ targetRoles: { $size: 0 } }, { targetRoles: req.user.role }] },
      {
        $or: [
          { targetWarehouse: null },
          { targetWarehouse: { $in: getUserWarehouseIds(req.user) } },
        ],
      },
    ];
  }

  const announcements = await Announcement.find(filter)
    .populate('publishedBy', 'fullName role')
    .populate('targetWarehouse', 'name code')
    .sort({ createdAt: -1 })
    .limit(30);

  return sendSuccess(res, { data: announcements });
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.create({
    ...req.body,
    publishedBy: req.user._id,
  });

  await notifyRolesAndWarehouse({
    roles: req.body.targetRoles?.length ? req.body.targetRoles : [ROLES.MANAGER, ROLES.EMPLOYEE],
    warehouseId: req.body.targetWarehouse || null,
    category: 'announcement',
    severity: req.body.priority === 'urgent' ? 'warning' : 'info',
    title: `Announcement: ${announcement.title}`,
    message: announcement.content.slice(0, 120),
    relatedModel: 'Announcement',
    relatedId: announcement._id,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Announcement published', data: announcement });
});

// ================= NOTIFICATIONS =================
export const listNotifications = asyncHandler(async (req, res) => {
  const { category, unreadOnly } = req.query;
  const filter = { recipient: req.user._id };
  if (category) filter.category = category;
  if (unreadOnly === 'true') filter.isRead = false;

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  return sendSuccess(res, { data: { notifications, unreadCount } });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  await Notification.updateOne(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return sendSuccess(res, { message: 'Notification marked as read' });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return sendSuccess(res, { message: 'All notifications marked as read' });
});

// ================= ACTIVITY LOGS & SETTINGS =================
export const listActivityLogs = asyncHandler(async (req, res) => {
  const { role, action, resourceType, search } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (role) filter.role = role;
  if (action) filter.action = new RegExp(action, 'i');
  if (resourceType) filter.resourceType = resourceType;
  if (search) filter.summary = new RegExp(search, 'i');

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('warehouse', 'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ActivityLog.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: logs,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await Setting.find().sort({ category: 1, key: 1 });
  return sendSuccess(res, { data: settings });
});

export const upsertSetting = asyncHandler(async (req, res) => {
  const { key, value, category = 'general', description = '' } = req.body;
  const setting = await Setting.findOneAndUpdate(
    { key },
    { $set: { value, category, description, updatedBy: req.user._id } },
    { upsert: true, new: true }
  );

  await recordAuditLog({
    user: req.user,
    action: 'SETTING_UPDATED',
    resourceType: 'Setting',
    resourceId: setting._id,
    summary: `Updated system setting '${key}'`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: 'Setting saved', data: setting });
});

export const globalSearch = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return sendSuccess(res, { data: { products: [], orders: [], purchases: [], tasks: [], users: [] } });

  const rx = new RegExp(q, 'i');
  const whScope = req.user.role !== ROLES.ADMIN ? { warehouse: { $in: getUserWarehouseIds(req.user) } } : {};

  const [products, orders, purchases, tasks, customers, suppliers] = await Promise.all([
    Product.find({ $or: [{ name: rx }, { sku: rx }, { barcode: rx }], status: 'active' }).limit(5).select('name sku barcode sellingPrice'),
    req.user.role !== ROLES.EMPLOYEE
      ? SalesOrder.find({ orderNumber: rx, ...whScope }).limit(5).select('orderNumber totalAmount status')
      : Promise.resolve([]),
    req.user.role !== ROLES.EMPLOYEE
      ? PurchaseOrder.find({ poNumber: rx, ...whScope }).limit(5).select('poNumber totalAmount status')
      : Promise.resolve([]),
    Task.find({
      $or: [{ title: rx }, { taskCode: rx }],
      ...(req.user.role === ROLES.EMPLOYEE ? { assignedTo: req.user._id } : whScope),
    })
      .limit(5)
      .select('taskCode title status priority'),
    req.user.role !== ROLES.EMPLOYEE
      ? Customer.find({ $or: [{ name: rx }, { code: rx }] }).limit(5).select('name code phone')
      : Promise.resolve([]),
    req.user.role !== ROLES.EMPLOYEE
      ? Supplier.find({ $or: [{ companyName: rx }, { code: rx }] }).limit(5).select('companyName code')
      : Promise.resolve([]),
  ]);

  return sendSuccess(res, { data: { products, orders, purchases, tasks, customers, suppliers } });
});

export const uploadSingleFile = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('No file provided', 400, 'FILE_REQUIRED');
  const stored = await storeUploadedFile(req.file);
  return sendSuccess(res, { statusCode: 201, message: 'File uploaded', data: stored });
});
