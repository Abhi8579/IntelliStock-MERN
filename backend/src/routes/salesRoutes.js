import { Router } from 'express';
import {
  cancelSalesOrder,
  createSalesOrder,
  fulfillSalesOrder,
  getSalesOrderById,
  listSalesOrders,
  processSalesReturn,
  recordSalesPayment,
} from '../controllers/salesController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/', listSalesOrders);
router.post('/', authorizeRoles('admin', 'manager'), createSalesOrder);
router.get('/:id', getSalesOrderById);
router.post('/:id/fulfill', fulfillSalesOrder);
router.post('/:id/cancel', authorizeRoles('admin', 'manager'), cancelSalesOrder);
router.post('/:id/payments', authorizeRoles('admin', 'manager'), recordSalesPayment);
router.post('/:id/returns', authorizeRoles('admin', 'manager'), processSalesReturn);

export default router;
