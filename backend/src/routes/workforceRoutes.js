import { Router } from 'express';
import {
  addTaskComment,
  applyLeave,
  checkIn,
  checkOut,
  createTask,
  listAttendance,
  listLeaveRequests,
  listTasks,
  reviewLeaveRequest,
  updateTaskStatus,
} from '../controllers/workforceController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/tasks', listTasks);
router.post('/tasks', authorizeRoles('admin', 'manager'), createTask);
router.patch('/tasks/:id', updateTaskStatus);
router.post('/tasks/:id/comments', addTaskComment);

router.get('/attendance', listAttendance);
router.post('/attendance/check-in', checkIn);
router.post('/attendance/check-out', checkOut);

router.get('/leaves', listLeaveRequests);
router.post('/leaves', applyLeave);
router.patch('/leaves/:id/review', authorizeRoles('admin', 'manager'), reviewLeaveRequest);

export default router;
