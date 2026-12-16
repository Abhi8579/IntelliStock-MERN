import { Router } from 'express';
import {
  createAnnouncement,
  getMessages,
  getSettings,
  globalSearch,
  listActivityLogs,
  listAnnouncements,
  listConversations,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  sendMessage,
  startOrGetConversation,
  uploadSingleFile,
  upsertSetting,
} from '../controllers/communicationController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/search', globalSearch);
router.post('/upload', upload.single('file'), uploadSingleFile);

router.get('/conversations', listConversations);
router.post('/conversations', startOrGetConversation);
router.get('/conversations/:id/messages', getMessages);
router.post('/conversations/:id/messages', upload.single('attachment'), sendMessage);

router.get('/announcements', listAnnouncements);
router.post('/announcements', authorizeRoles('admin', 'manager'), createAnnouncement);

router.get('/notifications', listNotifications);
router.patch('/notifications/read-all', markAllNotificationsRead);
router.patch('/notifications/:id/read', markNotificationRead);

router.get('/activity-logs', authorizeRoles('admin'), listActivityLogs);
router.get('/settings', authorizeRoles('admin'), getSettings);
router.put('/settings', authorizeRoles('admin'), upsertSetting);

export default router;
