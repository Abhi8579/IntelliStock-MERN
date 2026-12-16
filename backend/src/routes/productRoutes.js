import { Router } from 'express';
import multer from 'multer';
import {
  archiveOrDeleteProduct,
  createBrand,
  createCategory,
  createProduct,
  exportProductsCSV,
  getProductById,
  importProductsCSV,
  listBrands,
  listCategories,
  listProducts,
  lookupByBarcode,
  updateProduct,
} from '../controllers/productController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/uploadMiddleware.js';
import { createProductSchema } from '../validators/businessValidator.js';

const router = Router();
const memoryUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

router.use(authenticate);

router.get('/categories', listCategories);
router.post('/categories', authorizeRoles('admin', 'manager'), createCategory);
router.get('/brands', listBrands);
router.post('/brands', authorizeRoles('admin', 'manager'), createBrand);

router.get('/export/csv', authorizeRoles('admin', 'manager'), exportProductsCSV);
router.post('/import/csv', authorizeRoles('admin', 'manager'), memoryUpload.single('file'), importProductsCSV);
router.get('/barcode/:code', lookupByBarcode);

router.get('/', listProducts);
router.post('/', authorizeRoles('admin', 'manager'), validateRequest(createProductSchema), createProduct);
router.get('/:id', getProductById);
router.patch('/:id', authorizeRoles('admin', 'manager'), updateProduct);
router.delete('/:id', authorizeRoles('admin', 'manager'), archiveOrDeleteProduct);

export default router;
