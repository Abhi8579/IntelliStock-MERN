import { Router } from 'express';
import { decideApprovalRequest, listApprovals } from '../controllers/approvalController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/', listApprovals);
router.post('/:id/decide', authorizeRoles('admin', 'manager'), decideApprovalRequest);

export default router;
