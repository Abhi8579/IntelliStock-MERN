import { Router } from 'express';
import {
  createPurchaseOrder,
  getPurchaseOrderById,
  listPurchaseOrders,
  receivePurchaseOrder,
  recordPurchasePayment,
  updatePurchaseOrderStatus,
} from '../controllers/purchaseController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/', listPurchaseOrders);
router.post('/', authorizeRoles('admin', 'manager'), createPurchaseOrder);
router.get('/:id', getPurchaseOrderById);
router.patch('/:id/status', authorizeRoles('admin', 'manager'), updatePurchaseOrderStatus);
router.post('/:id/receive', receivePurchaseOrder);
router.post('/:id/payments', authorizeRoles('admin', 'manager'), recordPurchasePayment);

export default router;
