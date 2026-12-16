import { Router } from 'express';
import {
  createExpense,
  getDashboardStats,
  getFinancialSummary,
  listExpenses,
  listPayments,
} from '../controllers/financeController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/dashboard', getDashboardStats);
router.get('/summary', authorizeRoles('admin'), getFinancialSummary);
router.get('/expenses', authorizeRoles('admin'), listExpenses);
router.post('/expenses', authorizeRoles('admin'), createExpense);
router.get('/payments', authorizeRoles('admin', 'manager'), listPayments);

export default router;
