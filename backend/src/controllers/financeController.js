import {
  ApprovalRequest,
  Attendance,
  Customer,
  Expense,
  Inventory,
  LeaveRequest,
  Payment,
  Product,
  PurchaseOrder,
  SalesOrder,
  StockMovement,
  Supplier,
  Task,
  User,
  Warehouse,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getPagination, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/idGenerator.js';
import { ROLES, roundCurrency } from '../utils/constants.js';
import { getUserWarehouseIds } from '../middleware/authMiddleware.js';
import { recordAuditLog } from '../services/auditService.js';

export const listExpenses = asyncHandler(async (req, res) => {
  const { category, warehouse, startDate, endDate } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (category) filter.category = category;
  if (warehouse) filter.warehouse = warehouse;
  if (startDate || endDate) {
    filter.expenseDate = {};
    if (startDate) filter.expenseDate.$gte = new Date(startDate);
    if (endDate) filter.expenseDate.$lte = new Date(endDate);
  }

  const [expenses, total] = await Promise.all([
    Expense.find(filter)
      .populate('warehouse', 'name code')
      .populate('recordedBy', 'fullName employeeCode')
      .sort({ expenseDate: -1 })
      .skip(skip)
      .limit(limit),
    Expense.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: expenses,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const createExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.create({
    ...req.body,
    expenseNumber: generateCode('EXP'),
    recordedBy: req.user._id,
  });

  await recordAuditLog({
    user: req.user,
    action: 'EXPENSE_RECORDED',
    resourceType: 'Expense',
    resourceId: expense._id,
    warehouse: expense.warehouse,
    summary: `Recorded expense ${expense.title} (INR ${expense.amount})`,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, { statusCode: 201, message: 'Expense recorded', data: expense });
});

export const listPayments = asyncHandler(async (req, res) => {
  const { direction, paymentType } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (direction) filter.direction = direction;
  if (paymentType) filter.paymentType = paymentType;
  if (req.user.role !== ROLES.ADMIN) {
    filter.warehouse = { $in: getUserWarehouseIds(req.user) };
  }

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('warehouse', 'name code')
      .populate('recordedBy', 'fullName employeeCode')
      .sort({ paidAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    data: payments,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getFinancialSummary = asyncHandler(async (req, res) => {
  const { startDate, endDate, warehouse } = req.query;
  const dateFilter = {};
  if (startDate || endDate) {
    dateFilter.$gte = startDate ? new Date(startDate) : new Date(0);
    dateFilter.$lte = endDate ? new Date(endDate) : new Date();
  }

  const soMatch = { status: { $in: ['confirmed', 'processing', 'fulfilled'] } };
  const poMatch = { status: { $in: ['approved', 'ordered', 'partially_received', 'received'] } };
  const expMatch = {};
  const invMatch = {};

  if (warehouse) {
    soMatch.warehouse = warehouse;
    poMatch.warehouse = warehouse;
    expMatch.warehouse = warehouse;
    invMatch.warehouse = warehouse;
  }
  if (startDate || endDate) {
    soMatch.createdAt = dateFilter;
    poMatch.createdAt = dateFilter;
    expMatch.expenseDate = dateFilter;
  }

  const [salesOrders, purchaseOrders, expenses, inventories, customers, suppliers] = await Promise.all([
    SalesOrder.find(soMatch).lean(),
    PurchaseOrder.find(poMatch).lean(),
    Expense.find(expMatch).lean(),
    Inventory.find(invMatch).populate('product', 'purchasePrice status').lean(),
    Customer.find().lean(),
    Supplier.find().lean(),
  ]);

  // Net Sales Revenue = sum(subtotal - discountAmount) or totalAmount excluding tax; using totalAmount for gross revenue and net sales
  const totalRevenue = roundCurrency(salesOrders.reduce((s, o) => s + (o.totalAmount || 0), 0));
  const netSalesRevenue = roundCurrency(
    salesOrders.reduce((s, o) => s + ((o.subtotal || 0) - (o.discountAmount || 0)), 0)
  );
  const costOfGoodsSold = roundCurrency(
    salesOrders.reduce((s, o) => {
      if (o.totalCogs > 0) return s + o.totalCogs;
      const est = (o.items || []).reduce((acc, it) => acc + (it.unitCostSnapshot || 0) * (it.quantity || 0), 0);
      return s + est;
    }, 0)
  );
  const grossProfit = roundCurrency(netSalesRevenue - costOfGoodsSold);
  const operatingExpenses = roundCurrency(expenses.reduce((s, e) => s + (e.amount || 0), 0));
  const netProfit = roundCurrency(grossProfit - operatingExpenses);
  const purchaseExpenditure = roundCurrency(purchaseOrders.reduce((s, p) => s + (p.totalAmount || 0), 0));

  const inventoryValue = roundCurrency(
    inventories
      .filter((i) => i.product && i.product.status !== 'archived')
      .reduce((s, i) => s + i.physicalStock * (i.weightedAvgCost || i.product.purchasePrice || 0), 0)
  );

  const customerReceivables = roundCurrency(
    customers.reduce((s, c) => s + Math.max(0, (c.totalSpending || 0) - (c.totalPaid || 0)), 0)
  );
  const supplierPayables = roundCurrency(
    suppliers.reduce((s, sup) => s + Math.max(0, (sup.totalPurchasedAmount || 0) - (sup.totalPaidAmount || 0)), 0)
  );

  // Monthly breakdown
  const monthlyMap = new Map();
  for (const so of salesOrders) {
    const key = new Date(so.createdAt).toISOString().slice(0, 7);
    if (!monthlyMap.has(key)) monthlyMap.set(key, { month: key, revenue: 0, cogs: 0, expenses: 0, purchases: 0 });
    const row = monthlyMap.get(key);
    row.revenue = roundCurrency(row.revenue + (so.subtotal - so.discountAmount));
    row.cogs = roundCurrency(row.cogs + (so.totalCogs || 0));
  }
  for (const exp of expenses) {
    const key = new Date(exp.expenseDate).toISOString().slice(0, 7);
    if (!monthlyMap.has(key)) monthlyMap.set(key, { month: key, revenue: 0, cogs: 0, expenses: 0, purchases: 0 });
    monthlyMap.get(key).expenses = roundCurrency(monthlyMap.get(key).expenses + exp.amount);
  }
  for (const po of purchaseOrders) {
    const key = new Date(po.createdAt).toISOString().slice(0, 7);
    if (!monthlyMap.has(key)) monthlyMap.set(key, { month: key, revenue: 0, cogs: 0, expenses: 0, purchases: 0 });
    monthlyMap.get(key).purchases = roundCurrency(monthlyMap.get(key).purchases + po.totalAmount);
  }

  const expenseByCategory = {};
  for (const e of expenses) {
    expenseByCategory[e.category] = roundCurrency((expenseByCategory[e.category] || 0) + e.amount);
  }

  return sendSuccess(res, {
    data: {
      currency: 'INR',
      totalRevenue,
      netSalesRevenue,
      costOfGoodsSold,
      grossProfit,
      operatingExpenses,
      netProfit,
      purchaseExpenditure,
      inventoryValue,
      customerReceivables,
      supplierPayables,
      monthlySeries: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
      expenseByCategory: Object.entries(expenseByCategory).map(([category, amount]) => ({ category, amount })),
    },
  });
});

export const getDashboardStats = asyncHandler(async (req, res) => {
  const { warehouse, startDate, endDate } = req.query;
  const role = req.user.role;
  const allowedWarehouses = role === ROLES.ADMIN ? null : getUserWarehouseIds(req.user);

  const dateFilter = {};
  if (startDate || endDate) {
    dateFilter.$gte = startDate ? new Date(startDate) : new Date(0);
    dateFilter.$lte = endDate ? new Date(endDate) : new Date();
  }

  if (role === ROLES.EMPLOYEE) {
    const todayKey = new Date().toISOString().slice(0, 10);
    const [tasks, attendanceToday, leaves, recentMovements] = await Promise.all([
      Task.find({ assignedTo: req.user._id })
        .populate('warehouse', 'name code')
        .populate('assignedBy', 'fullName employeeCode')
        .sort({ deadline: 1 }),
      Attendance.findOne({ user: req.user._id, dateKey: todayKey }),
      LeaveRequest.find({ employee: req.user._id }).sort({ createdAt: -1 }).limit(5),
      StockMovement.find({ performedBy: req.user._id })
        .populate('product', 'name sku')
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    const pendingTasks = tasks.filter((t) => ['todo', 'accepted'].includes(t.status)).length;
    const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
    const completedTasks = tasks.filter((t) => t.status === 'verified_completed').length;
    const submittedTasks = tasks.filter((t) => t.status === 'submitted_for_review').length;

    return sendSuccess(res, {
      data: {
        role: ROLES.EMPLOYEE,
        summary: {
          totalTasks: tasks.length,
          pendingTasks,
          inProgressTasks,
          submittedTasks,
          completedTasks,
          completionRate: tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0,
        },
        attendanceToday,
        tasks: tasks.slice(0, 12),
        leaves,
        recentActivities: recentMovements,
      },
    });
  }

  // Admin or Manager Scope
  const whScope =
    role === ROLES.ADMIN
      ? warehouse
        ? [warehouse]
        : null
      : allowedWarehouses;

  const whMatch = whScope ? { warehouse: { $in: whScope } } : {};
  const soMatch = { ...whMatch, status: { $in: ['confirmed', 'processing', 'fulfilled'] } };
  const poMatch = { ...whMatch };
  if (startDate || endDate) {
    soMatch.createdAt = dateFilter;
    poMatch.createdAt = dateFilter;
  }

  const [
    totalProducts,
    warehouses,
    inventories,
    salesOrders,
    purchaseOrders,
    expenses,
    managersCount,
    employeesCount,
    pendingApprovals,
    tasks,
    recentMovements,
  ] = await Promise.all([
    Product.countDocuments({ status: 'active' }),
    Warehouse.find({ isDeleted: false, ...(whScope ? { _id: { $in: whScope } } : {}) }).lean(),
    Inventory.find(whMatch).populate('product', 'name sku purchasePrice sellingPrice minStockThreshold status').populate('warehouse', 'name code').lean(),
    SalesOrder.find(soMatch).populate('customer', 'name').populate('items.product', 'name sku').sort({ createdAt: -1 }).lean(),
    PurchaseOrder.find(poMatch).populate('supplier', 'companyName').sort({ createdAt: -1 }).lean(),
    role === ROLES.ADMIN ? Expense.find(startDate || endDate ? { expenseDate: dateFilter } : {}).lean() : Promise.resolve([]),
    role === ROLES.ADMIN ? User.countDocuments({ role: ROLES.MANAGER, isDeleted: false }) : Promise.resolve(0),
    User.countDocuments({
      role: ROLES.EMPLOYEE,
      isDeleted: false,
      ...(whScope ? { assignedWarehouse: { $in: whScope } } : {}),
    }),
    ApprovalRequest.countDocuments({
      status: 'pending',
      ...(role === ROLES.MANAGER ? { requiredApproverRole: ROLES.MANAGER, warehouse: { $in: whScope } } : {}),
    }),
    Task.find(whMatch).populate('assignedTo', 'fullName employeeCode').lean(),
    StockMovement.find(whMatch).populate('product', 'name sku').populate('performedBy', 'fullName').sort({ createdAt: -1 }).limit(12).lean(),
  ]);

  const activeInv = inventories.filter((i) => i.product && i.product.status !== 'archived');
  const inventoryValue = roundCurrency(
    activeInv.reduce((s, i) => s + i.physicalStock * (i.weightedAvgCost || i.product.purchasePrice || 0), 0)
  );
  const lowStockCount = activeInv.filter((i) => {
    const avail = Math.max(0, i.physicalStock - i.reservedStock);
    return avail > 0 && avail <= i.product.minStockThreshold;
  }).length;
  const outOfStockCount = activeInv.filter((i) => i.physicalStock - i.reservedStock <= 0).length;

  const totalRevenue = roundCurrency(salesOrders.reduce((s, o) => s + (o.totalAmount || 0), 0));
  const netSalesRevenue = roundCurrency(salesOrders.reduce((s, o) => s + ((o.subtotal || 0) - (o.discountAmount || 0)), 0));
  const totalCogs = roundCurrency(salesOrders.reduce((s, o) => s + (o.totalCogs || 0), 0));
  const grossProfit = roundCurrency(netSalesRevenue - totalCogs);
  const totalExpenses = roundCurrency(expenses.reduce((s, e) => s + (e.amount || 0), 0));
  const netProfit = roundCurrency(grossProfit - totalExpenses);

  // Top selling products
  const prodSalesMap = new Map();
  for (const so of salesOrders) {
    for (const item of so.items || []) {
      const pid = String(item.product?._id || item.product);
      if (!prodSalesMap.has(pid)) {
        prodSalesMap.set(pid, {
          name: item.product?.name || 'Product',
          sku: item.product?.sku || '',
          quantitySold: 0,
          revenue: 0,
        });
      }
      const entry = prodSalesMap.get(pid);
      entry.quantitySold += item.quantity;
      entry.revenue = roundCurrency(entry.revenue + item.lineTotal);
    }
  }
  const topSellingProducts = Array.from(prodSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // Warehouse performance breakdown
  const warehousePerformance = warehouses.map((wh) => {
    const whSales = salesOrders.filter((s) => String(s.warehouse) === String(wh._id));
    const whInv = activeInv.filter((i) => String(i.warehouse?._id || i.warehouse) === String(wh._id));
    return {
      warehouseId: wh._id,
      name: wh.name,
      code: wh.code,
      revenue: roundCurrency(whSales.reduce((s, o) => s + o.totalAmount, 0)),
      ordersCount: whSales.length,
      stockValue: roundCurrency(whInv.reduce((s, i) => s + i.physicalStock * (i.weightedAvgCost || 0), 0)),
      unitsCount: whInv.reduce((s, i) => s + i.physicalStock, 0),
    };
  });

  // Sales chart by day (last 14 days or grouped)
  const dailyMap = new Map();
  for (const so of salesOrders) {
    const day = new Date(so.createdAt).toISOString().slice(0, 10);
    if (!dailyMap.has(day)) dailyMap.set(day, { date: day, sales: 0, orders: 0 });
    const row = dailyMap.get(day);
    row.sales = roundCurrency(row.sales + so.totalAmount);
    row.orders += 1;
  }

  return sendSuccess(res, {
    data: {
      role,
      kpis: {
        totalProducts,
        totalWarehouses: warehouses.length,
        inventoryValue,
        lowStockCount,
        outOfStockCount,
        totalPurchases: purchaseOrders.length,
        pendingPurchases: purchaseOrders.filter((p) => ['pending_approval', 'approved', 'ordered'].includes(p.status)).length,
        totalSales: salesOrders.length,
        pendingSales: salesOrders.filter((s) => ['confirmed', 'processing'].includes(s.status)).length,
        totalManagers: managersCount,
        totalEmployees: employeesCount,
        pendingApprovals,
        activeTasks: tasks.filter((t) => t.status !== 'verified_completed').length,
        completedTasks: tasks.filter((t) => t.status === 'verified_completed').length,
        ...(role === ROLES.ADMIN
          ? {
              totalRevenue,
              grossProfit,
              netProfit,
              totalExpenses,
            }
          : {
              todaySales: roundCurrency(
                salesOrders
                  .filter((s) => new Date(s.createdAt).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10))
                  .reduce((sum, s) => sum + s.totalAmount, 0)
              ),
            }),
      },
      topSellingProducts,
      warehousePerformance,
      salesTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-14),
      recentTransactions: salesOrders.slice(0, 8),
      recentMovements,
    },
  });
});
