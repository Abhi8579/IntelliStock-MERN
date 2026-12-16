import { z } from 'zod';

export const createWarehouseSchema = z.object({
  code: z.string().min(2).max(20).optional(),
  name: z.string().min(2, 'Warehouse name is required'),
  location: z.object({
    address: z.string().min(3),
    city: z.string().min(2),
    state: z.string().min(2),
    country: z.string().optional().default('India'),
    postalCode: z.string().optional().default(''),
  }),
  manager: z.string().nullable().optional(),
  capacityUnits: z.coerce.number().min(100).optional().default(10000),
  contactPhone: z.string().optional().default(''),
  contactEmail: z.string().email().or(z.literal('')).optional().default(''),
  status: z.enum(['active', 'maintenance', 'inactive']).optional().default('active'),
});

export const createUserSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8).optional(),
  role: z.enum(['manager', 'employee']),
  phone: z.string().optional().default(''),
  designation: z.string().optional().default(''),
  department: z.string().optional().default('Operations'),
  responsibilities: z.array(z.string()).optional().default([]),
  assignedWarehouse: z.string().nullable().optional(),
  assignedWarehouses: z.array(z.string()).optional().default([]),
  reportingManager: z.string().nullable().optional(),
  purchaseApprovalLimit: z.coerce.number().min(0).optional().default(25000),
  workShift: z
    .object({
      name: z.string().default('Morning Shift'),
      startTime: z.string().default('09:00'),
      endTime: z.string().default('18:00'),
    })
    .optional(),
  mustChangePassword: z.boolean().optional().default(true),
});

export const createProductSchema = z.object({
  sku: z.string().optional(),
  barcode: z.string().optional(),
  name: z.string().min(2),
  description: z.string().optional().default(''),
  category: z.string().min(1),
  brand: z.string().min(1),
  unit: z.enum(['pcs', 'box', 'kg', 'litre', 'pack', 'set', 'unit', 'roll']).optional().default('pcs'),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  taxRate: z.coerce.number().min(0).max(100).optional().default(18),
  minStockThreshold: z.coerce.number().min(0).optional().default(10),
  maxStockThreshold: z.coerce.number().min(1).optional().default(500),
  reorderQuantity: z.coerce.number().min(1).optional().default(25),
  safetyStock: z.coerce.number().min(0).optional().default(5),
  preferredSupplier: z.string().nullable().optional(),
  defaultWarehouse: z.string().nullable().optional(),
  trackBatchAndExpiry: z.boolean().optional().default(false),
  initialStock: z.coerce.number().min(0).optional().default(0),
  warehouseId: z.string().optional(),
  images: z
    .array(
      z.object({
        url: z.string(),
        publicId: z.string().optional().default(''),
        isPrimary: z.boolean().optional().default(false),
      })
    )
    .optional()
    .default([]),
});
