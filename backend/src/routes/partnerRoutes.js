import { Router } from 'express';
import {
  createCustomer,
  createSupplier,
  getCustomerById,
  getSupplierById,
  listCustomers,
  listSuppliers,
  updateCustomer,
  updateSupplier,
} from '../controllers/partnerController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate, authorizeRoles('admin', 'manager'));

router.get('/suppliers', listSuppliers);
router.post('/suppliers', createSupplier);
router.get('/suppliers/:id', getSupplierById);
router.patch('/suppliers/:id', updateSupplier);

router.get('/customers', listCustomers);
router.post('/customers', createCustomer);
router.get('/customers/:id', getCustomerById);
router.patch('/customers/:id', updateCustomer);

export default router;
