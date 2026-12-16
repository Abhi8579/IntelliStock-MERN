import { Router } from 'express';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import warehouseRoutes from './warehouseRoutes.js';
import productRoutes from './productRoutes.js';
import inventoryRoutes from './inventoryRoutes.js';
import partnerRoutes from './partnerRoutes.js';
import purchaseRoutes from './purchaseRoutes.js';
import salesRoutes from './salesRoutes.js';
import financeRoutes from './financeRoutes.js';
import workforceRoutes from './workforceRoutes.js';
import approvalRoutes from './approvalRoutes.js';
import communicationRoutes from './communicationRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'IntelliStock API',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/warehouses', warehouseRoutes);
router.use('/products', productRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/partners', partnerRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/sales', salesRoutes);
router.use('/finance', financeRoutes);
router.use('/workforce', workforceRoutes);
router.use('/approvals', approvalRoutes);
router.use('/comm', communicationRoutes);

export default router;
