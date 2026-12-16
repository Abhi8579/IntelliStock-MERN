import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { runInTransaction } from '../config/db.js';
import {
  ApprovalRequest,
  Brand,
  Category,
  Inventory,
  Product,
  PurchaseOrder,
  SalesOrder,
  StockMovement,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateBarcode, generateCode, generateSKU } from '../utils/idGenerator.js';
import { APPROVAL_TYPES, MOVEMENT_TYPES, ROLES } from '../utils/constants.js';
import { applyStockMovement } from '../services/inventoryService.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRolesAndWarehouse } from '../services/notificationService.js';
import { getUserWarehouseIds } from '../middleware/authMiddleware.js';

const slugify = (str) =>
  String(str)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 });
  return sendSuccess(res, { data: categories });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, description = '', icon = 'Package' } = req.body;
  const category = await Category.create({ name, slug: slugify(name), description, icon });
  return sendSuccess(res, { statusCode: 201, message: 'Category created', data: category });
});

export const listBrands = asyncHandler(async (_req, res) => {
  const brands = await Brand.find({ isActive: true }).sort({ name: 1 });
  return sendSuccess(res, { data: brands });
});

export const createBrand = asyncHandler(async (req, res) => {
  const { name, description = '', website = '' } = req.body;
  const brand = await Brand.create({ name, slug: slugify(name), description, website });
  return sendSuccess(res, { statusCode: 201, message: 'Brand created', data: brand });
});

export const listProducts = asyncHandler(async (req, res) => {
  const { search, category, brand, status = 'active', warehouse, stockFilter, sortBy = 'createdAt', order = 'desc' } =
    req.query;
  const { page, limit, skip } = getPagination(req.query);

  const filter = {};
  if (status !== 'all') filter.status = status;
  if (category) filter.category = category;
  if (brand) filter.brand = brand;
  if (search) {
    const rx = new RegExp(search, 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { barcode: rx }, { description: rx }];
  }

  const sortMap = {
    createdAt: { createdAt: order === 'asc' ? 1 : -1 },
    name: { name: order === 'asc' ? 1 : -1 },
    sellingPrice: { sellingPrice: order === 'asc' ? 1 : -1 },
  };

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .populate('brand', 'name slug')
      .populate('preferredSupplier', 'companyName code')
      .populate('defaultWarehouse', 'name code')
      .sort(sortMap[sortBy] || { createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  const invFilter = { product: { $in: products.map((p) => p._id) } };
  if (req.user.role !== ROLES.ADMIN) {
    invFilter.warehouse = { $in: getUserWarehouseIds(req.user) };
  } else if (warehouse) {
    invFilter.warehouse = warehouse;
  }

  const inventories = await Inventory.find(invFilter).populate('warehouse', 'name code').lean();
  const invByProduct = new Map();
  for (const inv of inventories) {
    const key = String(inv.product);
    if (!invByProduct.has(key)) invByProduct.set(key, []);
    invByProduct.get(key).push({
      ...inv,
      availableStock: Math.max(0, inv.physicalStock - inv.reservedStock),
    });
  }

  let enriched = products.map((p) => {
    const whInv = invByProduct.get(String(p._id)) || [];
    const totalPhysical = whInv.reduce((acc, i) => acc + i.physicalStock, 0);
    const totalReserved = whInv.reduce((acc, i) => acc + i.reservedStock, 0);
    const totalAvailable = whInv.reduce((acc, i) => acc + i.availableStock, 0);
    return {
      ...p,
      warehouseInventory: whInv,
      totalPhysical,
      totalReserved,
      totalAvailable,
    };
  });

  if (stockFilter === 'low') {
    enriched = enriched.filter((p) => p.totalAvailable > 0 && p.totalAvailable <= p.minStockThreshold);
  } else if (stockFilter === 'out') {
    enriched = enriched.filter((p) => p.totalAvailable <= 0);
  }

  return sendSuccess(res, {
    data: enriched,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const lookupByBarcode = asyncHandler(async (req, res) => {
  const { code } = req.params;
  const product = await Product.findOne({
    $or: [{ barcode: code.trim() }, { sku: code.trim().toUpperCase() }],
    status: { $ne: 'archived' },
  })
    .populate('category', 'name')
    .populate('brand', 'name');

  if (!product) throw new AppError(`No active product found for barcode/SKU '${code}'`, 404, 'PRODUCT_NOT_FOUND');

  const invFilter = { product: product._id };
  if (req.user.role !== ROLES.ADMIN) {
    invFilter.warehouse = { $in: getUserWarehouseIds(req.user) };
  }
  const inventory = await Inventory.find(invFilter).populate('warehouse', 'name code').lean();

  return sendSuccess(res, {
    data: {
      product,
      inventory: inventory.map((i) => ({
        ...i,
        availableStock: Math.max(0, i.physicalStock - i.reservedStock),
      })),
    },
  });
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('category', 'name slug')
    .populate('brand', 'name slug')
    .populate('preferredSupplier', 'companyName code email phone')
    .populate('defaultWarehouse', 'name code');

  if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

  const whFilter = req.user.role !== ROLES.ADMIN ? { warehouse: { $in: getUserWarehouseIds(req.user) } } : {};

  const [inventory, movements, recentSales, recentPurchases] = await Promise.all([
    Inventory.find({ product: product._id, ...whFilter }).populate('warehouse', 'name code location'),
    StockMovement.find({ product: product._id, ...whFilter })
      .populate('warehouse', 'name code')
      .populate('performedBy', 'fullName employeeCode')
      .sort({ createdAt: -1 })
      .limit(30),
    SalesOrder.find({ 'items.product': product._id, ...whFilter })
      .select('orderNumber status totalAmount createdAt customer')
      .populate('customer', 'name')
      .sort({ createdAt: -1 })
      .limit(10),
    PurchaseOrder.find({ 'items.product': product._id, ...whFilter })
      .select('poNumber status totalAmount createdAt supplier')
      .populate('supplier', 'companyName')
      .sort({ createdAt: -1 })
      .limit(10),
  ]);

  return sendSuccess(res, {
    data: {
      product,
      inventory: inventory.map((i) => ({
        ...i.toObject(),
        availableStock: Math.max(0, i.physicalStock - i.reservedStock),
      })),
      movements,
      recentSales,
      recentPurchases,
    },
  });
});

export const createProduct = asyncHandler(async (req, res) => {
  const data = req.body;
  const cat = await Category.findById(data.category);
  const sku = (data.sku || generateSKU(cat?.name || 'PRD')).toUpperCase();
  const barcode = data.barcode || generateBarcode();

  let createdProduct;
  await runInTransaction(async (session) => {
    const [prod] = await Product.create(
      [
        {
          ...data,
          sku,
          barcode,
          createdBy: req.user._id,
          hasTransactions: Number(data.initialStock) > 0,
        },
      ],
      { session }
    );
    createdProduct = prod;

    const targetWh = data.warehouseId || data.defaultWarehouse || req.user.assignedWarehouse?._id || req.user.assignedWarehouse;
    if (Number(data.initialStock) > 0 && targetWh) {
      await applyStockMovement({
        productId: prod._id,
        warehouseId: targetWh,
        movementType: MOVEMENT_TYPES.STOCK_ADJUSTMENT,
        quantity: Number(data.initialStock),
        unitCost: prod.purchasePrice,
        performedBy: req.user._id,
        reason: 'Opening stock on product creation',
        session,
      });
    }
  });

  await recordAuditLog({
    user: req.user,
    action: 'PRODUCT_CREATED',
    resourceType: 'Product',
    resourceId: createdProduct._id,
    summary: `Created product ${createdProduct.name} (${createdProduct.sku})`,
    ipAddress: req.ip || '',
  });

  const populated = await Product.findById(createdProduct._id)
    .populate('category', 'name')
    .populate('brand', 'name');

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Product created successfully',
    data: populated,
  });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

  Object.assign(product, req.body);
  await product.save();

  await recordAuditLog({
    user: req.user,
    action: 'PRODUCT_UPDATED',
    resourceType: 'Product',
    resourceId: product._id,
    summary: `Updated product ${product.name} (${product.sku})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { message: 'Product updated', data: product });
});

export const archiveOrDeleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

  // Manager must request product archival approval
  if (req.user.role === ROLES.MANAGER) {
    const request = await ApprovalRequest.create({
      requestNumber: generateCode('APR'),
      requestedBy: req.user._id,
      requestType: APPROVAL_TYPES.PRODUCT_ARCHIVAL,
      title: `Archive Product: ${product.name}`,
      description: req.body.reason || `Manager requested archival of ${product.name} (${product.sku}).`,
      relatedModel: 'Product',
      relatedId: product._id,
      warehouse: req.user.assignedWarehouse?._id || req.user.assignedWarehouse,
      requiredApproverRole: ROLES.ADMIN,
      history: [{ status: 'pending', by: req.user._id, comment: 'Requested archival' }],
    });

    await notifyRolesAndWarehouse({
      roles: [ROLES.ADMIN],
      category: 'approval',
      severity: 'info',
      title: 'Product Archival Request',
      message: `${req.user.fullName} requested archiving ${product.name}.`,
      link: '/admin/approvals',
      relatedModel: 'ApprovalRequest',
      relatedId: request._id,
    });

    return sendSuccess(res, {
      statusCode: 202,
      message: 'Product archival request sent to Admin for approval',
      data: { approvalRequest: request },
    });
  }

  // Admin: archive if historical transactions exist, else archive safely
  product.status = 'archived';
  await product.save();

  await recordAuditLog({
    user: req.user,
    action: 'PRODUCT_ARCHIVED',
    resourceType: 'Product',
    resourceId: product._id,
    summary: `Archived product ${product.name} (${product.sku})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    message: product.hasTransactions
      ? 'Product archived (historical transactions preserved)'
      : 'Product archived successfully',
    data: product,
  });
});

export const exportProductsCSV = asyncHandler(async (_req, res) => {
  const products = await Product.find({ status: { $ne: 'archived' } })
    .populate('category', 'name')
    .populate('brand', 'name')
    .lean();

  const rows = products.map((p) => ({
    SKU: p.sku,
    Barcode: p.barcode,
    Name: p.name,
    Category: p.category?.name || '',
    Brand: p.brand?.name || '',
    Unit: p.unit,
    PurchasePrice: p.purchasePrice,
    SellingPrice: p.sellingPrice,
    TaxRate: p.taxRate,
    MinStockThreshold: p.minStockThreshold,
    ReorderQuantity: p.reorderQuantity,
    Status: p.status,
  }));

  const csv = stringify(rows, { header: true });
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="intellistock-products.csv"');
  return res.status(200).send(csv);
});

export const importProductsCSV = asyncHandler(async (req, res) => {
  const csvText = req.file ? req.file.buffer?.toString('utf-8') : req.body.csvText;
  if (!csvText) {
    throw new AppError('CSV content is required', 400, 'CSV_REQUIRED');
  }

  const records = parse(csvText, { columns: true, skip_empty_lines: true, trim: true });
  const defaultCat = await Category.findOne();
  const defaultBrand = await Brand.findOne();
  if (!defaultCat || !defaultBrand) {
    throw new AppError('At least one Category and Brand must exist before CSV import', 400, 'MISSING_TAXONOMY');
  }

  let importedCount = 0;
  for (const row of records) {
    const name = row.Name || row.name;
    if (!name) continue;
    let cat = defaultCat;
    if (row.Category) {
      cat = (await Category.findOne({ name: new RegExp(`^${row.Category}$`, 'i') })) || defaultCat;
    }
    let brand = defaultBrand;
    if (row.Brand) {
      brand = (await Brand.findOne({ name: new RegExp(`^${row.Brand}$`, 'i') })) || defaultBrand;
    }

    await Product.create({
      sku: (row.SKU || generateSKU(cat.name)).toUpperCase(),
      barcode: row.Barcode || generateBarcode(),
      name,
      category: cat._id,
      brand: brand._id,
      unit: row.Unit || 'pcs',
      purchasePrice: Number(row.PurchasePrice) || 100,
      sellingPrice: Number(row.SellingPrice) || 150,
      taxRate: Number(row.TaxRate) || 18,
      minStockThreshold: Number(row.MinStockThreshold) || 10,
      reorderQuantity: Number(row.ReorderQuantity) || 25,
      createdBy: req.user._id,
    });
    importedCount += 1;
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: `Imported ${importedCount} products from CSV`,
    data: { importedCount },
  });
});
