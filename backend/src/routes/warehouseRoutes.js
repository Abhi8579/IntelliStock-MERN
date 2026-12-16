import { Router } from 'express';
import {
  advanceStockTransferStatus,
  createStockTransfer,
  createWarehouse,
  getWarehouseById,
  listStockTransfers,
  listWarehouses,
  updateWarehouse,
} from '../controllers/warehouseController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/uploadMiddleware.js';
import { createWarehouseSchema } from '../validators/businessValidator.js';

const router = Router();
router.use(authenticate);

router.get('/transfers/list', authorizeRoles('admin', 'manager'), listStockTransfers);
router.post('/transfers', authorizeRoles('admin', 'manager'), createStockTransfer);
router.patch('/transfers/:id/status', authorizeRoles('admin', 'manager'), advanceStockTransferStatus);

router.get('/', listWarehouses);
router.post('/', authorizeRoles('admin'), validateRequest(createWarehouseSchema), createWarehouse);
router.get('/:id', getWarehouseById);
router.patch('/:id', authorizeRoles('admin', 'manager'), updateWarehouse);

export default router;
