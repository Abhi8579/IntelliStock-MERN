import { Router } from 'express';
import {
  adjustStock,
  getSmartInventoryInsights,
  listExpiringBatches,
  listInventory,
  listStockMovements,
  reportDamagedStock,
  verifyPhysicalStock,
} from '../controllers/inventoryController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/', listInventory);
router.get('/movements', listStockMovements);
router.get('/expiring', listExpiringBatches);
router.get('/insights', authorizeRoles('admin', 'manager'), getSmartInventoryInsights);
router.post('/adjust', adjustStock);
router.post('/damage', reportDamagedStock);
router.post('/verify', verifyPhysicalStock);

export default router;
