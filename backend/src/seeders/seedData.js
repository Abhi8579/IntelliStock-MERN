import { env } from '../config/env.js';
import {
  ActivityLog,
  Announcement,
  ApprovalRequest,
  Attendance,
  Brand,
  BusinessObjective,
  Category,
  Conversation,
  Customer,
  Expense,
  Inventory,
  InventoryBatch,
  LeaveRequest,
  Message,
  Notification,
  Payment,
  Product,
  PurchaseOrder,
  Role,
  SalesOrder,
  Setting,
  StockMovement,
  StockTransfer,
  Supplier,
  Task,
  User,
  Warehouse,
} from '../models/index.js';
import { generateBarcode } from '../utils/idGenerator.js';
import { roundCurrency } from '../utils/constants.js';

export const runSeed = async ({ silent = false } = {}) => {
  if (!env.enableDemoSeed && env.nodeEnv === 'production') {
    throw new Error('Demo seed is disabled in production. Use seed:admin instead.');
  }

  const log = (...args) => {
    if (!silent) console.log(...args);
  };

  // Clear collections cleanly
  await Promise.all([
    Role.deleteMany({}),
    User.deleteMany({}),
    Warehouse.deleteMany({}),
    Category.deleteMany({}),
    Brand.deleteMany({}),
    Product.deleteMany({}),
    Inventory.deleteMany({}),
    InventoryBatch.deleteMany({}),
    StockMovement.deleteMany({}),
    StockTransfer.deleteMany({}),
    Supplier.deleteMany({}),
    Customer.deleteMany({}),
    PurchaseOrder.deleteMany({}),
    SalesOrder.deleteMany({}),
    Payment.deleteMany({}),
    Expense.deleteMany({}),
    Task.deleteMany({}),
    BusinessObjective.deleteMany({}),
    ApprovalRequest.deleteMany({}),
    Attendance.deleteMany({}),
    LeaveRequest.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
    Notification.deleteMany({}),
    Announcement.deleteMany({}),
    ActivityLog.deleteMany({}),
    Setting.deleteMany({}),
  ]);

  // 1. Roles
  const [adminRole, managerRole, employeeRole] = await Role.create([
    { name: 'admin', displayName: 'System Administrator', description: 'Full organization authority', permissions: ['*'] },
    { name: 'manager', displayName: 'Warehouse Manager', description: 'Warehouse operations and team lead', permissions: ['warehouse:*', 'team:*'] },
    { name: 'employee', displayName: 'Operations Associate', description: 'Task execution and stock handling', permissions: ['tasks:own', 'stock:operate'] },
  ]);

  // 2. Settings
  await Setting.create([
    { key: 'companyName', value: 'IntelliStock Enterprise Pvt. Ltd.', category: 'general', description: 'Organization legal name' },
    { key: 'currency', value: 'INR', category: 'finance', description: 'Default reporting currency' },
    { key: 'highValuePoThreshold', value: env.highValuePoThreshold, category: 'procurement', description: 'PO value above which Admin approval is required' },
    { key: 'maxDiscountPercentManager', value: env.maxDiscountPercentManager, category: 'sales', description: 'Maximum discount % allowed for managers' },
    { key: 'costingMethod', value: 'weighted_average', category: 'finance', description: 'Inventory valuation method' },
  ]);

  // 3. Warehouses (3)
  const warehouses = await Warehouse.create([
    {
      code: 'WH-MUM-01',
      name: 'Mumbai Central Hub',
      location: { address: 'Plot 42, Bhiwandi Logistics Park', city: 'Mumbai', state: 'Maharashtra', country: 'India', postalCode: '421302' },
      capacityUnits: 25000,
      contactPhone: '+91 22 4890 1100',
      contactEmail: 'mumbai.hub@intellistock.demo',
      status: 'active',
    },
    {
      code: 'WH-BLR-02',
      name: 'Bengaluru Tech Fulfillment Center',
      location: { address: '18 Whitefield Industrial Area', city: 'Bengaluru', state: 'Karnataka', country: 'India', postalCode: '560066' },
      capacityUnits: 20000,
      contactPhone: '+91 80 4120 2200',
      contactEmail: 'blr.hub@intellistock.demo',
      status: 'active',
    },
    {
      code: 'WH-DEL-03',
      name: 'Delhi NCR Distribution Center',
      location: { address: 'Sector 68, IMT Manesar', city: 'Gurugram', state: 'Haryana', country: 'India', postalCode: '122051' },
      capacityUnits: 18000,
      contactPhone: '+91 124 456 3300',
      contactEmail: 'delhi.hub@intellistock.demo',
      status: 'active',
    },
  ]);

  // 4. Users: 1 Admin, 3 Managers, 12 Employees
  const adminUser = await User.create({
    employeeCode: 'ADM-00001',
    fullName: env.seedAdminName,
    email: env.seedAdminEmail,
    password: env.seedAdminPassword,
    role: 'admin',
    roleRef: adminRole._id,
    phone: '+91 98200 10001',
    designation: 'Chief Operations Officer',
    department: 'Executive Management',
    responsibilities: ['Enterprise Financial Governance', 'Multi-Warehouse Strategy', 'High-Value Approval Authority', 'System Security & Audit'],
    isActive: true,
    mustChangePassword: false,
  });

  const managerSpecs = [
    {
      employeeCode: 'MGR-10001',
      fullName: 'Ananya Deshmukh',
      email: 'manager@intellistock.demo',
      wh: warehouses[0],
      designation: 'Senior Warehouse Operations Manager',
      limit: 50000,
    },
    {
      employeeCode: 'MGR-10002',
      fullName: 'Rohan Kulkarni',
      email: 'rohan.manager@intellistock.demo',
      wh: warehouses[1],
      designation: 'Regional Fulfillment Manager',
      limit: 40000,
    },
    {
      employeeCode: 'MGR-10003',
      fullName: 'Priya Nair',
      email: 'priya.manager@intellistock.demo',
      wh: warehouses[2],
      designation: 'North Zone Inventory Manager',
      limit: 45000,
    },
  ];

  const managers = [];
  for (const m of managerSpecs) {
    const doc = await User.create({
      employeeCode: m.employeeCode,
      fullName: m.fullName,
      email: m.email,
      password: 'Manager@12345',
      role: 'manager',
      roleRef: managerRole._id,
      phone: '+91 98201 2000' + (managers.length + 1),
      designation: m.designation,
      department: 'Warehouse Operations',
      assignedWarehouse: m.wh._id,
      assignedWarehouses: [m.wh._id],
      reportingManager: adminUser._id,
      purchaseApprovalLimit: m.limit,
      responsibilities: ['Daily Inventory Reconciliation', 'Purchase & Sales Execution', 'Team Shift Supervision', 'Task Verification'],
      isActive: true,
      mustChangePassword: false,
    });
    await Warehouse.updateOne({ _id: m.wh._id }, { $set: { manager: doc._id } });
    managers.push(doc);
  }

  const employeeNames = [
    { name: 'Arjun Sharma', email: 'employee@intellistock.demo', desig: 'Senior Inventory Specialist', whIdx: 0 },
    { name: 'Sneha Patel', email: 'sneha.emp@intellistock.demo', desig: 'Receiving & QA Associate', whIdx: 0 },
    { name: 'Kabir Verma', email: 'kabir.emp@intellistock.demo', desig: 'Dispatch Coordinator', whIdx: 0 },
    { name: 'Meera Iyer', email: 'meera.emp@intellistock.demo', desig: 'Stock Audit Associate', whIdx: 0 },
    { name: 'Siddharth Rao', email: 'siddharth.emp@intellistock.demo', desig: 'Fulfillment Associate', whIdx: 1 },
    { name: 'Divya Krishnan', email: 'divya.emp@intellistock.demo', desig: 'Barcode & Packing Lead', whIdx: 1 },
    { name: 'Nikhil Joshi', email: 'nikhil.emp@intellistock.demo', desig: 'Inbound Receiving Clerk', whIdx: 1 },
    { name: 'Pooja Menon', email: 'pooja.emp@intellistock.demo', desig: 'Inventory Verification Specialist', whIdx: 1 },
    { name: 'Aditya Singh', email: 'aditya.emp@intellistock.demo', desig: 'Outbound Dispatch Lead', whIdx: 2 },
    { name: 'Ritika Gupta', email: 'ritika.emp@intellistock.demo', desig: 'Stock Control Associate', whIdx: 2 },
    { name: 'Karan Malhotra', email: 'karan.emp@intellistock.demo', desig: 'Warehouse Operations Executive', whIdx: 2 },
    { name: 'Neha Bansal', email: 'neha.emp@intellistock.demo', desig: 'Quality & Damage Inspector', whIdx: 2 },
  ];

  const employees = [];
  for (let i = 0; i < employeeNames.length; i += 1) {
    const spec = employeeNames[i];
    const wh = warehouses[spec.whIdx];
    const mgr = managers[spec.whIdx];
    const emp = await User.create({
      employeeCode: `EMP-${String(20001 + i)}`,
      fullName: spec.name,
      email: spec.email,
      password: 'Employee@12345',
      role: 'employee',
      roleRef: employeeRole._id,
      phone: `+91 98300 ${String(10000 + i)}`,
      designation: spec.desig,
      department: 'Logistics & Fulfillment',
      assignedWarehouse: wh._id,
      assignedWarehouses: [wh._id],
      reportingManager: mgr._id,
      workShift: {
        name: i % 3 === 2 ? 'Afternoon Shift' : 'Morning Shift',
        startTime: i % 3 === 2 ? '13:00' : '09:00',
        endTime: i % 3 === 2 ? '21:30' : '18:00',
      },
      responsibilities: ['Execute Receiving & Dispatch Tasks', 'Physical Stock Verification', 'Barcode Scanning & Labeling', 'Damage & Discrepancy Reporting'],
      isActive: true,
      mustChangePassword: false,
    });
    employees.push(emp);
  }

  // 5. Categories (8) & Brands (8)
  const categoryList = await Category.create([
    { name: 'Electronics & Peripherals', slug: 'electronics-peripherals', description: 'Enterprise computing and POS peripherals' },
    { name: 'Networking Hardware', slug: 'networking-hardware', description: 'Routers, switches, and structured cabling' },
    { name: 'Packaging Supplies', slug: 'packaging-supplies', description: 'Corrugated boxes, tapes, and thermal labels' },
    { name: 'Warehouse Equipment', slug: 'warehouse-equipment', description: 'Scanners, pallet jacks, and safety gear' },
    { name: 'Office Furniture', slug: 'office-furniture', description: 'Ergonomic chairs, standing desks, and racks' },
    { name: 'Power & Backup', slug: 'power-backup', description: 'UPS units, surge protectors, and batteries' },
    { name: 'Safety & PPE', slug: 'safety-ppe', description: 'Helmets, high-vis vests, and industrial gloves' },
    { name: 'Consumables & Stationery', slug: 'consumables-stationery', description: 'Thermal rolls, markers, and printer toners' },
  ]);

  const brandList = await Brand.create([
    { name: 'LogiTech Pro', slug: 'logitech-pro' },
    { name: 'Cisco Edge', slug: 'cisco-edge' },
    { name: 'Zebra Dynamics', slug: 'zebra-dynamics' },
    { name: 'Honeywell Industrial', slug: 'honeywell-industrial' },
    { name: 'APC Power', slug: 'apc-power' },
    { name: 'Godrej Interio', slug: 'godrej-interio' },
    { name: 'Uline Pack', slug: 'uline-pack' },
    { name: '3M Safety', slug: '3m-safety' },
  ]);

  // 6. Suppliers (10)
  const supplierNames = [
    ['SUP-001', 'Apex Tech Distributors', 'Rajesh Agarwal', 'apex@suppliers.demo', '27AABCA1234C1Z5', 'Mumbai', 'Maharashtra', 3],
    ['SUP-002', 'Bharati Packaging Co.', 'Sunita Rao', 'bharati@suppliers.demo', '29AABCB2345D1Z2', 'Bengaluru', 'Karnataka', 4],
    ['SUP-003', 'Indus NetCom Solutions', 'Vikram Sethi', 'indus@suppliers.demo', '07AABCI3456E1Z8', 'Gurugram', 'Haryana', 5],
    ['SUP-004', 'Kaveri Industrial Gear', 'Manoj Pillai', 'kaveri@suppliers.demo', '29AABCK4567F1Z1', 'Bengaluru', 'Karnataka', 6],
    ['SUP-005', 'Mahalaxmi Power Systems', 'Deepak Shah', 'mahalaxmi@suppliers.demo', '27AABCM5678G1Z9', 'Pune', 'Maharashtra', 4],
    ['SUP-006', 'Navrang Office Interiors', 'Kavita Jain', 'navrang@suppliers.demo', '07AABCN6789H1Z3', 'New Delhi', 'Delhi', 7],
    ['SUP-007', 'Omega Barcode & POS', 'Suresh Menon', 'omega@suppliers.demo', '33AABCO7890I1Z6', 'Chennai', 'Tamil Nadu', 5],
    ['SUP-008', 'Pragati Safety Works', 'Harish Chauhan', 'pragati@suppliers.demo', '24AABCP8901J1Z4', 'Ahmedabad', 'Gujarat', 5],
    ['SUP-009', 'Shree Logistics Consumables', 'Anil Tiwari', 'shree@suppliers.demo', '27AABCS9012K1Z7', 'Mumbai', 'Maharashtra', 2],
    ['SUP-010', 'Zenith Hardware Imports', 'Nitin Kapur', 'zenith@suppliers.demo', '07AABCZ0123L1Z1', 'Noida', 'Uttar Pradesh', 6],
  ];

  const suppliers = await Supplier.create(
    supplierNames.map(([code, companyName, contactPerson, email, gstin, city, state, leadTimeDays], idx) => ({
      code,
      companyName,
      contactPerson,
      email,
      phone: `+91 98110 ${10000 + idx}`,
      gstin,
      address: { street: 'Industrial Estate Phase II', city, state, country: 'India', postalCode: '400001' },
      leadTimeDays,
      rating: 4.2 + (idx % 4) * 0.2,
      createdBy: adminUser._id,
    }))
  );

  // 7. Customers (20)
  const customers = await Customer.create(
    Array.from({ length: 20 }, (_, i) => ({
      code: `CUS-${String(1001 + i)}`,
      name: [
        'Aarav Enterprises', 'BlueStar Retail', 'Crestline Mart', 'Deccan Traders', 'Evolve Tech Hub',
        'Fusion Mart India', 'GlobalTech Pvt Ltd', 'Horizon Superstore', 'Infinity Solutions', 'Jupiter Stores',
        'Kiran Electronics', 'Lotus Distributors', 'Metro Wholesale', 'Nectar Retail', 'Orbit Logistics',
        'Pinnacle Systems', 'Quantum Commerce', 'Reliant Supplies', 'Spark Retail Co', 'Vanguard Trade',
      ][i],
      companyName: `Partner Client ${i + 1} Pvt Ltd`,
      email: `client${i + 1}@customers.demo`,
      phone: `+91 97100 ${String(20000 + i)}`,
      customerType: i % 3 === 0 ? 'enterprise' : i % 2 === 0 ? 'wholesale' : 'retail',
      billingAddress: { street: `Commercial Complex #${i + 10}`, city: warehouses[i % 3].location.city, state: warehouses[i % 3].location.state, country: 'India' },
      createdBy: managers[i % 3]._id,
    }))
  );

  // 8. Products (50) + Inventory across Warehouses
  const productTemplates = [
    ['Wireless Barcode Scanner 2D', 2400, 3499],
    ['Thermal Shipping Label Printer', 7800, 10999],
    ['Enterprise Gigabit 24-Port Switch', 11500, 15999],
    ['Dual-Band Wi-Fi 6 Access Point', 5400, 7999],
    ['Heavy Duty Corrugated Box (Pack of 50)', 950, 1450],
    ['Tamper-Proof Packing Tape (72 Rolls)', 1800, 2650],
    ['APC 1100VA Line-Interactive UPS', 4600, 6499],
    ['Ergonomic Mesh Warehouse Chair', 5800, 8499],
    ['Industrial Steel Shelving Rack (5-Tier)', 6200, 9200],
    ['3M High-Visibility Safety Vest (10 Pack)', 1400, 2150],
  ];

  const products = [];
  for (let i = 0; i < 50; i += 1) {
    const tpl = productTemplates[i % productTemplates.length];
    const variant = Math.floor(i / productTemplates.length) + 1;
    const cat = categoryList[i % categoryList.length];
    const brand = brandList[i % brandList.length];
    const sup = suppliers[i % suppliers.length];
    const wh = warehouses[i % warehouses.length];
    const purchasePrice = roundCurrency(tpl[1] * (0.9 + (i % 5) * 0.08));
    const sellingPrice = roundCurrency(tpl[2] * (0.9 + (i % 5) * 0.08));

    const prod = await Product.create({
      sku: `IS-${cat.name.slice(0, 3).toUpperCase()}-${String(1001 + i)}`,
      barcode: generateBarcode(),
      name: `${tpl[0]} Series-${variant}${i > 9 ? ` #${i + 1}` : ''}`,
      description: `Commercial-grade ${tpl[0].toLowerCase()} engineered for high-throughput enterprise warehouse and retail operations.`,
      category: cat._id,
      brand: brand._id,
      unit: i % 8 === 4 ? 'pack' : i % 8 === 5 ? 'box' : 'pcs',
      purchasePrice,
      sellingPrice,
      taxRate: 18,
      minStockThreshold: 12,
      maxStockThreshold: 300,
      reorderQuantity: 30,
      safetyStock: 8,
      preferredSupplier: sup._id,
      defaultWarehouse: wh._id,
      trackBatchAndExpiry: i % 5 === 0,
      status: 'active',
      hasTransactions: true,
      createdBy: adminUser._id,
    });
    products.push(prod);

    // Seed inventory in primary + secondary warehouse so multi-warehouse analytics are rich
    for (let wIdx = 0; wIdx < warehouses.length; wIdx += 1) {
      if (wIdx !== i % 3 && i % 2 === 0) continue; // ~half stocked in 1 warehouse, ~half in all 3
      let qty = 45 + ((i * 7 + wIdx * 13) % 85);
      // Create deterministic low-stock & out-of-stock scenarios for smart reorder insights
      if (i < 4 && wIdx === i % 3) qty = 6;
      if (i === 4 && wIdx === 1) qty = 0;

      await Inventory.create({
        product: prod._id,
        warehouse: warehouses[wIdx]._id,
        physicalStock: qty,
        reservedStock: qty > 10 ? (i % 4 === 0 ? 3 : 0) : 0,
        damagedStock: i % 7 === 0 ? 2 : 0,
        weightedAvgCost: purchasePrice,
        binLocation: `AISLE-${String.fromCharCode(65 + (i % 6))}-${10 + (i % 9)}`,
      });

      if (prod.trackBatchAndExpiry && qty > 0) {
        await InventoryBatch.create({
          product: prod._id,
          warehouse: warehouses[wIdx]._id,
          batchNumber: `BCH-${2026}-${100 + i}`,
          manufacturingDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
          expiryDate: new Date(Date.now() + (i < 10 ? 12 : 90) * 24 * 60 * 60 * 1000),
          quantity: qty,
          unitCost: purchasePrice,
        });
      }
    }
  }

  // 9. Purchase Orders (30)
  const purchaseOrders = [];
  for (let i = 0; i < 30; i += 1) {
    const wh = warehouses[i % 3];
    const sup = suppliers[i % suppliers.length];
    const prodA = products[i % products.length];
    const prodB = products[(i + 5) % products.length];
    const qtyA = 15 + (i % 10) * 2;
    const qtyB = 10 + (i % 6) * 2;
    const lineA = roundCurrency(qtyA * prodA.purchasePrice * 1.18);
    const lineB = roundCurrency(qtyB * prodB.purchasePrice * 1.18);
    const subtotal = roundCurrency(qtyA * prodA.purchasePrice + qtyB * prodB.purchasePrice);
    const totalAmount = roundCurrency(lineA + lineB);
    const taxAmount = roundCurrency(totalAmount - subtotal);

    const status = i < 20 ? 'received' : i < 25 ? 'ordered' : i < 28 ? 'approved' : 'pending_approval';
    const createdAt = new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000);

    const po = await PurchaseOrder.create({
      poNumber: `PO-2026-${String(1001 + i)}`,
      supplier: sup._id,
      warehouse: wh._id,
      items: [
        {
          product: prodA._id,
          orderedQuantity: qtyA,
          receivedQuantity: status === 'received' ? qtyA : 0,
          unitCost: prodA.purchasePrice,
          taxRate: 18,
          lineTotal: lineA,
        },
        {
          product: prodB._id,
          orderedQuantity: qtyB,
          receivedQuantity: status === 'received' ? qtyB : 0,
          unitCost: prodB.purchasePrice,
          taxRate: 18,
          lineTotal: lineB,
        },
      ],
      subtotal,
      taxAmount,
      totalAmount,
      paidAmount: status === 'received' ? (i % 4 === 0 ? roundCurrency(totalAmount * 0.5) : totalAmount) : 0,
      paymentStatus: status === 'received' ? (i % 4 === 0 ? 'partial' : 'paid') : 'unpaid',
      status,
      requiresAdminApproval: totalAmount > env.highValuePoThreshold,
      createdBy: managers[i % 3]._id,
      approvedBy: status !== 'pending_approval' ? adminUser._id : null,
      approvedAt: status !== 'pending_approval' ? createdAt : null,
      receivedAt: status === 'received' ? createdAt : null,
      createdAt,
      updatedAt: createdAt,
    });
    purchaseOrders.push(po);

    if (status === 'received') {
      await Supplier.updateOne(
        { _id: sup._id },
        { $inc: { totalPurchasedAmount: totalAmount, totalPaidAmount: po.paidAmount } }
      );
      if (po.paidAmount > 0) {
        await Payment.create({
          paymentNumber: `PAY-PO-${1001 + i}`,
          direction: 'outbound',
          paymentType: 'purchase_payment',
          referenceModel: 'PurchaseOrder',
          referenceId: po._id,
          partyModel: 'Supplier',
          partyId: sup._id,
          warehouse: wh._id,
          amount: po.paidAmount,
          method: 'bank_transfer',
          paidAt: createdAt,
          recordedBy: adminUser._id,
        });
      }
    }

    if (status === 'pending_approval') {
      await ApprovalRequest.create({
        requestNumber: `APR-PO-${1001 + i}`,
        requestedBy: managers[i % 3]._id,
        requestType: 'high_value_po',
        title: `High-Value PO Approval: ${po.poNumber} (INR ${totalAmount.toLocaleString('en-IN')})`,
        description: `Purchase order requires executive sign-off.`,
        relatedModel: 'PurchaseOrder',
        relatedId: po._id,
        warehouse: wh._id,
        requiredApproverRole: 'admin',
        priority: 'high',
        status: 'pending',
        history: [{ status: 'pending', by: managers[i % 3]._id, comment: 'Submitted for approval' }],
      });
    }
  }

  // 10. Sales Orders (50) across last 30 days
  for (let i = 0; i < 50; i += 1) {
    const wh = warehouses[i % 3];
    const cus = customers[i % customers.length];
    const prod = products[(i * 3) % products.length];
    const qty = 2 + (i % 6);
    const subtotal = roundCurrency(qty * prod.sellingPrice);
    const taxAmount = roundCurrency(subtotal * 0.18);
    const totalAmount = roundCurrency(subtotal + taxAmount);
    const totalCogs = roundCurrency(qty * prod.purchasePrice);
    const status = i < 42 ? 'fulfilled' : i < 47 ? 'confirmed' : 'processing';
    const createdAt = new Date(Date.now() - (i % 28) * 24 * 60 * 60 * 1000);
    const paidAmount = status === 'fulfilled' ? (i % 6 === 0 ? roundCurrency(totalAmount * 0.5) : totalAmount) : 0;

    const so = await SalesOrder.create({
      orderNumber: `SO-2026-${String(2001 + i)}`,
      invoiceNumber: `INV-2026-${String(5001 + i)}`,
      customer: cus._id,
      warehouse: wh._id,
      items: [
        {
          product: prod._id,
          quantity: qty,
          unitPrice: prod.sellingPrice,
          unitCostSnapshot: prod.purchasePrice,
          taxRate: 18,
          lineTotal: totalAmount,
        },
      ],
      subtotal,
      taxAmount,
      totalAmount,
      totalCogs,
      paidAmount,
      paymentMethod: ['upi', 'card', 'bank_transfer', 'cash'][i % 4],
      paymentStatus: paidAmount >= totalAmount ? 'paid' : paidAmount > 0 ? 'partial' : 'pending',
      status,
      stockReserved: status !== 'fulfilled',
      stockDeducted: status === 'fulfilled',
      createdBy: managers[i % 3]._id,
      fulfilledBy: status === 'fulfilled' ? employees[(i % 4) + (i % 3) * 4]._id : null,
      fulfilledAt: status === 'fulfilled' ? createdAt : null,
      createdAt,
      updatedAt: createdAt,
    });

    await Customer.updateOne(
      { _id: cus._id },
      { $inc: { totalOrders: 1, totalSpending: totalAmount, totalPaid: paidAmount } }
    );

    if (paidAmount > 0) {
      await Payment.create({
        paymentNumber: `PAY-SO-${2001 + i}`,
        direction: 'inbound',
        paymentType: 'sales_payment',
        referenceModel: 'SalesOrder',
        referenceId: so._id,
        partyModel: 'Customer',
        partyId: cus._id,
        warehouse: wh._id,
        amount: paidAmount,
        method: so.paymentMethod === 'credit' ? 'bank_transfer' : so.paymentMethod,
        paidAt: createdAt,
        recordedBy: managers[i % 3]._id,
      });
    }

    if (i < 20) {
      await StockMovement.create({
        product: prod._id,
        warehouse: wh._id,
        movementType: 'sale_fulfillment',
        previousQuantity: 60 + qty,
        changedQuantity: -qty,
        newQuantity: 60,
        unitCost: prod.purchasePrice,
        performedBy: employees[(i % 4) + (i % 3) * 4]._id,
        referenceModel: 'SalesOrder',
        referenceId: so._id,
        referenceNumber: so.orderNumber,
        reason: `Dispatched ${so.orderNumber}`,
        createdAt,
      });
    }
  }

  // 11. Operating Expenses
  const expenseCategories = ['rent', 'utilities', 'salaries', 'logistics', 'maintenance', 'software'];
  await Expense.create(
    Array.from({ length: 12 }, (_, i) => ({
      expenseNumber: `EXP-2026-${301 + i}`,
      title: `${expenseCategories[i % expenseCategories.length].toUpperCase()} - Monthly Settlement #${i + 1}`,
      category: expenseCategories[i % expenseCategories.length],
      warehouse: warehouses[i % 3]._id,
      amount: 12500 + (i % 5) * 4500,
      expenseDate: new Date(Date.now() - (i * 2) * 24 * 60 * 60 * 1000),
      paymentMethod: 'bank_transfer',
      vendorName: `Facility Vendor ${i + 1}`,
      recordedBy: adminUser._id,
    }))
  );

  // 12. Business Objectives (for Managers)
  await BusinessObjective.create([
    {
      objectiveCode: 'OBJ-2026-01',
      title: 'Achieve 99.2% Stock Accuracy in Q4 Audit',
      description: 'Complete cycle count across all high-value electronics aisles.',
      assignedManager: managers[0]._id,
      assignedBy: adminUser._id,
      warehouse: warehouses[0]._id,
      targetMetric: 'Accuracy %',
      targetValue: 100,
      currentValue: 86,
      progress: 86,
      priority: 'high',
      dueDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      status: 'in_progress',
    },
    {
      objectiveCode: 'OBJ-2026-02',
      title: 'Reduce Order Dispatch Turnaround Under 4 Hours',
      description: 'Optimize pick-pack workflow for Bengaluru fulfillment center.',
      assignedManager: managers[1]._id,
      assignedBy: adminUser._id,
      warehouse: warehouses[1]._id,
      targetMetric: 'SLA Compliance',
      targetValue: 100,
      currentValue: 74,
      progress: 74,
      priority: 'critical',
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      status: 'in_progress',
    },
  ]);

  // 13. Tasks (30) across 12 Employees
  const taskStatuses = ['todo', 'accepted', 'in_progress', 'submitted_for_review', 'verified_completed'];
  const taskTypes = ['receiving', 'dispatch', 'verification', 'stock_count', 'general'];
  for (let i = 0; i < 30; i += 1) {
    const emp = employees[i % employees.length];
    const whIdx = Math.floor((i % employees.length) / 4);
    const mgr = managers[whIdx];
    const wh = warehouses[whIdx];
    const st = taskStatuses[i % taskStatuses.length];

    await Task.create({
      taskCode: `TSK-2026-${401 + i}`,
      title: [
        'Receive & Label Inbound Shipment',
        'Verify Bin A-12 Physical Stock Count',
        'Pack & Dispatch Priority Enterprise Order',
        'Inspect Returned Packaging & Log Condition',
        'Scan Barcode Batch & Update Shelf Tags',
      ][i % 5] + ` (#${i + 1})`,
      description: 'Follow SOP checklist, verify SKU barcodes, and attach completion notes.',
      taskType: taskTypes[i % taskTypes.length],
      assignedTo: emp._id,
      assignedBy: mgr._id,
      warehouse: wh._id,
      priority: ['low', 'medium', 'high', 'urgent'][i % 4],
      status: st,
      deadline: new Date(Date.now() + ((i % 7) - 1) * 24 * 60 * 60 * 1000),
      progress: st === 'verified_completed' || st === 'submitted_for_review' ? 100 : st === 'in_progress' ? 60 : st === 'accepted' ? 20 : 0,
      checklist: [
        { text: 'Verify SKU & Barcode match', completed: st !== 'todo' },
        { text: 'Confirm quantity & shelf placement', completed: st === 'submitted_for_review' || st === 'verified_completed' },
      ],
      verificationStatus: st === 'verified_completed' ? 'verified' : 'pending',
      verifiedBy: st === 'verified_completed' ? mgr._id : null,
      verifiedAt: st === 'verified_completed' ? new Date() : null,
    });
  }

  // 14. Attendance & Leave Requests
  for (let d = 1; d <= 5; d += 1) {
    const date = new Date(Date.now() - d * 24 * 60 * 60 * 1000);
    const dateKey = date.toISOString().slice(0, 10);
    for (const emp of employees.slice(0, 6)) {
      const checkInAt = new Date(`${dateKey}T09:0${d}:00.000Z`);
      const checkOutAt = new Date(`${dateKey}T18:0${d}:00.000Z`);
      await Attendance.create({
        user: emp._id,
        warehouse: emp.assignedWarehouse,
        dateKey,
        checkInAt,
        checkOutAt,
        workingHours: 9,
        isLate: false,
        status: 'present',
      });
    }
  }

  await LeaveRequest.create([
    {
      requestCode: 'LVE-2026-01',
      employee: employees[1]._id,
      warehouse: warehouses[0]._id,
      leaveType: 'casual',
      startDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      totalDays: 2,
      reason: 'Family function out of town',
      status: 'pending',
    },
    {
      requestCode: 'LVE-2026-02',
      employee: employees[0]._id,
      warehouse: warehouses[0]._id,
      leaveType: 'earned',
      startDate: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000),
      totalDays: 2,
      reason: 'Personal travel',
      status: 'approved',
      approver: managers[0]._id,
      reviewedAt: new Date(Date.now() - 13 * 24 * 60 * 60 * 1000),
      reviewComment: 'Approved with shift coverage arranged.',
    },
  ]);

  // 15. Stock Transfer sample
  await StockTransfer.create({
    transferNumber: 'TRF-2026-01',
    sourceWarehouse: warehouses[0]._id,
    destinationWarehouse: warehouses[1]._id,
    items: [{ product: products[0]._id, quantity: 5, unitCost: products[0].purchasePrice }],
    status: 'requested',
    requestedBy: managers[0]._id,
    notes: 'Rebalancing barcode scanners for Bengaluru fulfillment surge',
    timeline: [{ status: 'requested', by: managers[0]._id, note: 'Initial request' }],
  });

  // 16. Conversations & Messages
  const groupConv = await Conversation.create({
    type: 'warehouse_group',
    name: 'Mumbai Central Hub — Operations Channel',
    warehouse: warehouses[0]._id,
    participants: [adminUser._id, managers[0]._id, employees[0]._id, employees[1]._id, employees[2]._id],
    createdBy: managers[0]._id,
  });

  const directConv = await Conversation.create({
    type: 'direct',
    participants: [managers[0]._id, employees[0]._id],
    createdBy: managers[0]._id,
  });

  const msg1 = await Message.create({
    conversation: groupConv._id,
    sender: managers[0]._id,
    text: 'Good morning team! Inbound shipment from Apex Tech arrives at Bay 2 at 10:30 AM. Please prioritize verification.',
    readBy: [managers[0]._id],
  });
  groupConv.lastMessage = { text: msg1.text, sender: managers[0]._id, sentAt: msg1.createdAt };
  await groupConv.save();

  const msg2 = await Message.create({
    conversation: directConv._id,
    sender: employees[0]._id,
    text: 'Completed aisle B-10 barcode audit. Ready for review.',
    readBy: [employees[0]._id],
  });
  directConv.lastMessage = { text: msg2.text, sender: employees[0]._id, sentAt: msg2.createdAt };
  await directConv.save();

  // 17. Announcements & Notifications & Activity Logs
  await Announcement.create([
    {
      title: 'Q4 Annual Inventory Audit Schedule',
      content: 'All regional warehouses will conduct mandatory cycle counts this Friday between 2:00 PM and 5:00 PM IST.',
      priority: 'important',
      targetRoles: ['manager', 'employee'],
      publishedBy: adminUser._id,
    },
    {
      title: 'Updated Safety Gear Protocol in Loading Bays',
      content: 'High-visibility vests and safety shoes are mandatory in all dispatch zones.',
      priority: 'normal',
      targetRoles: ['employee'],
      publishedBy: managers[0]._id,
    },
  ]);

  await Notification.create([
    {
      recipient: adminUser._id,
      category: 'approval',
      severity: 'warning',
      title: 'Pending High-Value PO Approvals',
      message: '2 Purchase Orders exceed the regional threshold and await your review.',
      link: '/admin/approvals',
    },
    {
      recipient: managers[0]._id,
      category: 'inventory',
      severity: 'warning',
      title: 'Low Stock Detected in Mumbai Central Hub',
      message: 'Multiple fast-moving items are below minimum stock threshold.',
      link: '/manager/inventory',
    },
    {
      recipient: employees[0]._id,
      category: 'task',
      severity: 'info',
      title: 'Daily Shift Tasks Ready',
      message: 'You have assigned receiving and verification tasks scheduled for today.',
      link: '/employee/tasks',
    },
  ]);

  await ActivityLog.create([
    {
      user: adminUser._id,
      userName: adminUser.fullName,
      role: 'admin',
      action: 'SYSTEM_SEEDED',
      resourceType: 'System',
      summary: 'Initialized IntelliStock multi-warehouse environment with baseline enterprise records',
    },
    {
      user: managers[0]._id,
      userName: managers[0]._id ? managers[0].fullName : 'Manager',
      role: 'manager',
      action: 'PO_CREATED',
      resourceType: 'PurchaseOrder',
      warehouse: warehouses[0]._id,
      summary: 'Submitted high-value purchase order for Mumbai Central Hub',
    },
  ]);

  log('[Seed] Successfully seeded IntelliStock database!');
};
