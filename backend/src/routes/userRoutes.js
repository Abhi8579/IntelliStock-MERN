import { Router } from 'express';
import {
  createBusinessObjective,
  createUser,
  getUserProfile,
  listBusinessObjectives,
  listUsers,
  toggleUserStatus,
  updateBusinessObjective,
  updateUser,
} from '../controllers/userController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/uploadMiddleware.js';
import { createUserSchema } from '../validators/businessValidator.js';

const router = Router();
router.use(authenticate);

router.get('/objectives', listBusinessObjectives);
router.post('/objectives', authorizeRoles('admin'), createBusinessObjective);
router.patch('/objectives/:id', authorizeRoles('admin', 'manager'), updateBusinessObjective);

router.get('/', listUsers);
router.post('/', authorizeRoles('admin', 'manager'), validateRequest(createUserSchema), createUser);
router.get('/:id', getUserProfile);
router.patch('/:id', authorizeRoles('admin'), updateUser);
router.patch('/:id/status', authorizeRoles('admin'), toggleUserStatus);

export default router;
