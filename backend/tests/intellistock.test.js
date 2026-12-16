import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { runSeed } from '../src/seeders/seedData.js';
import { Brand, Category, Customer, Inventory, Product, Supplier, Warehouse } from '../src/models/index.js';

let app;
let adminToken;
let managerToken;
let employeeToken;
let mumWarehouseId;
let blrWarehouseId;
let sampleCustomerId;
let sampleSupplierId;
let sampleCategoryId;
let sampleBrandId;

describe('IntelliStock Full-Stack API & Workflow Integration Suite', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB();
    await runSeed({ silent: true });
    app = createApp();

    const [whMum, whBlr, cus, sup, cat, brand] = await Promise.all([
      Warehouse.findOne({ code: 'WH-MUM-01' }),
      Warehouse.findOne({ code: 'WH-BLR-02' }),
      Customer.findOne(),
      Supplier.findOne(),
      Category.findOne(),
      Brand.findOne(),
    ]);
    mumWarehouseId = String(whMum._id);
    blrWarehouseId = String(whBlr._id);
    sampleCustomerId = String(cus._id);
    sampleSupplierId = String(sup._id);
    sampleCategoryId = String(cat._id);
    sampleBrandId = String(brand._id);
  });

  afterAll(async () => {
    await disconnectDB();
  });

  describe('1. Portal Authentication & RBAC', () => {
    it('logs in Admin, Manager, and Employee through their respective portals', async () => {
      const adminRes = await request(app).post('/api/v1/auth/login').send({
        identifier: 'admin@intellistock.demo',
        password: 'Admin@12345',
        portal: 'admin',
      });
      expect(adminRes.status).toBe(200);
      adminToken = adminRes.body.data.accessToken;

      const mgrRes = await request(app).post('/api/v1/auth/login').send({
        identifier: 'manager@intellistock.demo',
        password: 'Manager@12345',
        portal: 'manager',
      });
      expect(mgrRes.status).toBe(200);
      managerToken = mgrRes.body.data.accessToken;

      const empRes = await request(app).post('/api/v1/auth/login').send({
        identifier: 'employee@intellistock.demo',
        password: 'Employee@12345',
        portal: 'employee',
      });
      expect(empRes.status).toBe(200);
      employeeToken = empRes.body.data.accessToken;
    });

    it('rejects portal mismatch (Manager trying to log in via Admin portal)', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({
        identifier: 'manager@intellistock.demo',
        password: 'Manager@12345',
        portal: 'admin',
      });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('PORTAL_MISMATCH');
    });

    it('blocks unauthorized role access to Admin financial & system endpoints', async () => {
      const mgrFin = await request(app)
        .get('/api/v1/finance/summary')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(mgrFin.status).toBe(403);

      const empProdCreate = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ name: 'Hack' });
      expect(empProdCreate.status).toBe(403);

      const mgrOtherWh = await request(app)
        .get(`/api/v1/warehouses/${blrWarehouseId}`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(mgrOtherWh.status).toBe(403);
    });
  });

  describe('2. End-to-End Business Workflow (Admin -> Manager -> Employee -> Finance)', () => {
    let newWarehouseId;
    let newManagerToken;
    let newEmployeeToken;
    let newEmployeeId;
    let newProductId;
    let newPoId;
    let newSoId;
    let newTaskId;

    it('Admin creates warehouse, Manager, and Employee, and assigns hierarchy', async () => {
      const whRes = await request(app)
        .post('/api/v1/warehouses')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'WH-HYD-04',
          name: 'Hyderabad Smart Hub',
          location: { address: 'HITEC City Phase 2', city: 'Hyderabad', state: 'Telangana' },
          capacityUnits: 12000,
        });
      expect(whRes.status).toBe(201);
      newWarehouseId = whRes.body.data._id;

      const mgrCreate = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: 'Vikram Reddy',
          email: 'vikram.hyd@intellistock.demo',
          password: 'Password@123',
          role: 'manager',
          assignedWarehouse: newWarehouseId,
          purchaseApprovalLimit: 20000,
          mustChangePassword: false,
        });
      expect(mgrCreate.status).toBe(201);
      const newMgrId = mgrCreate.body.data.user._id;

      const empCreate = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: 'Karthik Rao',
          email: 'karthik.hyd@intellistock.demo',
          password: 'Password@123',
          role: 'employee',
          assignedWarehouse: newWarehouseId,
          reportingManager: newMgrId,
          mustChangePassword: false,
        });
      expect(empCreate.status).toBe(201);
      newEmployeeId = empCreate.body.data.user._id;

      const mgrLogin = await request(app).post('/api/v1/auth/login').send({
        identifier: 'vikram.hyd@intellistock.demo',
        password: 'Password@123',
        portal: 'manager',
      });
      newManagerToken = mgrLogin.body.data.accessToken;

      const empLogin = await request(app).post('/api/v1/auth/login').send({
        identifier: 'karthik.hyd@intellistock.demo',
        password: 'Password@123',
        portal: 'employee',
      });
      newEmployeeToken = empLogin.body.data.accessToken;
    });

    it('Manager creates product and high-value PO; Admin approves PO; Task & Receiving update stock once', async () => {
      const prodRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({
          name: 'Enterprise RFID Reader Pro',
          category: sampleCategoryId,
          brand: sampleBrandId,
          purchasePrice: 5000,
          sellingPrice: 7500,
          taxRate: 18,
          minStockThreshold: 5,
          preferredSupplier: sampleSupplierId,
          defaultWarehouse: newWarehouseId,
        });
      expect(prodRes.status).toBe(201);
      newProductId = prodRes.body.data._id;

      // PO total = 10 * 5000 * 1.18 = 59,000 > manager limit 20,000 => pending_approval
      const poRes = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({
          supplier: sampleSupplierId,
          warehouse: newWarehouseId,
          items: [{ product: newProductId, orderedQuantity: 10, unitCost: 5000 }],
        });
      expect(poRes.status).toBe(201);
      expect(poRes.body.data.status).toBe('pending_approval');
      newPoId = poRes.body.data._id;

      // Admin approves via Approval Center
      const aprList = await request(app)
        .get('/api/v1/approvals?status=pending')
        .set('Authorization', `Bearer ${adminToken}`);
      const targetApr = aprList.body.data.find((a) => String(a.relatedId) === String(newPoId));
      expect(targetApr).toBeTruthy();

      const aprDecide = await request(app)
        .post(`/api/v1/approvals/${targetApr._id}/decide`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'approved', comment: 'Approved for Q4 stock' });
      expect(aprDecide.status).toBe(200);

      // Re-deciding same approval must fail cleanly (single execution)
      const aprAgain = await request(app)
        .post(`/api/v1/approvals/${targetApr._id}/decide`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'approved' });
      expect(aprAgain.status).toBe(409);

      // Manager assigns receiving task to Employee
      const taskRes = await request(app)
        .post('/api/v1/workforce/tasks')
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({
          title: 'Receive RFID Readers',
          taskType: 'receiving',
          assignedTo: newEmployeeId,
          warehouse: newWarehouseId,
          relatedModel: 'PurchaseOrder',
          relatedId: newPoId,
          priority: 'high',
          deadline: new Date(Date.now() + 86400000).toISOString(),
        });
      expect(taskRes.status).toBe(201);
      newTaskId = taskRes.body.data._id;

      // Employee checks in, accepts, starts, submits task
      const checkin = await request(app)
        .post('/api/v1/workforce/attendance/check-in')
        .set('Authorization', `Bearer ${newEmployeeToken}`);
      expect(checkin.status).toBe(201);

      const dupCheckin = await request(app)
        .post('/api/v1/workforce/attendance/check-in')
        .set('Authorization', `Bearer ${newEmployeeToken}`);
      expect(dupCheckin.status).toBe(409);

      await request(app)
        .patch(`/api/v1/workforce/tasks/${newTaskId}`)
        .set('Authorization', `Bearer ${newEmployeeToken}`)
        .send({ status: 'submitted_for_review', completionNotes: 'All 10 boxes inspected' });

      // Manager verifies task & receives PO with idempotencyKey
      const verifyTask = await request(app)
        .patch(`/api/v1/workforce/tasks/${newTaskId}`)
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({ status: 'verified_completed' });
      expect(verifyTask.status).toBe(200);

      const idemKey = 'po-rcv-test-001';
      const rcv1 = await request(app)
        .post(`/api/v1/purchases/${newPoId}/receive`)
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({ items: [{ product: newProductId, quantity: 10 }], idempotencyKey: idemKey });
      expect(rcv1.status).toBe(200);
      expect(rcv1.body.data.status).toBe('received');

      // Duplicate receipt submission does NOT double-increment stock
      const rcvDup = await request(app)
        .post(`/api/v1/purchases/${newPoId}/receive`)
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({ items: [{ product: newProductId, quantity: 10 }], idempotencyKey: idemKey });
      expect(rcvDup.status).toBe(200);

      const inv = await Inventory.findOne({ product: newProductId, warehouse: newWarehouseId });
      expect(inv.physicalStock).toBe(10);
    });

    it('Prevents overselling and concurrent negative stock; fulfills sales order and updates financials', async () => {
      // Reserve 6 units
      const soRes = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({
          customer: sampleCustomerId,
          warehouse: newWarehouseId,
          items: [{ product: newProductId, quantity: 6 }],
          paymentMethod: 'upi',
          paidAmount: 53100,
          status: 'confirmed',
        });
      expect(soRes.status).toBe(201);
      newSoId = soRes.body.data._id;

      let inv = await Inventory.findOne({ product: newProductId, warehouse: newWarehouseId });
      expect(inv.physicalStock).toBe(10);
      expect(inv.reservedStock).toBe(6);

      // Attempting to sell 5 more units (only 4 available) must fail with 409 INSUFFICIENT_STOCK
      const overSell = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({
          customer: sampleCustomerId,
          warehouse: newWarehouseId,
          items: [{ product: newProductId, quantity: 5 }],
          status: 'confirmed',
        });
      expect(overSell.status).toBe(409);
      expect(overSell.body.code).toBe('INSUFFICIENT_STOCK');

      // Concurrent 3-unit sales race: only ONE can succeed (4 available -> 3 taken -> 1 left)
      const [c1, c2] = await Promise.all([
        request(app)
          .post('/api/v1/sales')
          .set('Authorization', `Bearer ${newManagerToken}`)
          .send({ customer: sampleCustomerId, warehouse: newWarehouseId, items: [{ product: newProductId, quantity: 3 }] }),
        request(app)
          .post('/api/v1/sales')
          .set('Authorization', `Bearer ${newManagerToken}`)
          .send({ customer: sampleCustomerId, warehouse: newWarehouseId, items: [{ product: newProductId, quantity: 3 }] }),
      ]);
      const statuses = [c1.status, c2.status].sort();
      expect(statuses).toEqual([201, 409]);

      // Fulfill first SO
      const fulfillRes = await request(app)
        .post(`/api/v1/sales/${newSoId}/fulfill`)
        .set('Authorization', `Bearer ${newEmployeeToken}`);
      expect(fulfillRes.status).toBe(200);

      inv = await Inventory.findOne({ product: newProductId, warehouse: newWarehouseId });
      expect(inv.physicalStock).toBe(4);
      expect(inv.reservedStock).toBe(3);

      // Sales Return of 1 saleable unit restores physicalStock to 5
      const retRes = await request(app)
        .post(`/api/v1/sales/${newSoId}/returns`)
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({
          items: [{ product: newProductId, quantity: 1, condition: 'saleable' }],
          reason: 'Customer ordered extra',
        });
      expect(retRes.status).toBe(201);

      inv = await Inventory.findOne({ product: newProductId, warehouse: newWarehouseId });
      expect(inv.physicalStock).toBe(5);
    });

    it('Enforces Stock Transfer lifecycle without premature destination availability', async () => {
      const trfCreate = await request(app)
        .post('/api/v1/warehouses/transfers')
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({
          sourceWarehouse: newWarehouseId,
          destinationWarehouse: mumWarehouseId,
          items: [{ product: newProductId, quantity: 2 }],
        });
      expect(trfCreate.status).toBe(201);
      const trfId = trfCreate.body.data._id;

      // Admin approves
      await request(app)
        .patch(`/api/v1/warehouses/transfers/${trfId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ nextStatus: 'approved' });

      // Source Manager dispatches -> source stock drops from 5 to 3, destination still 0
      const disp = await request(app)
        .patch(`/api/v1/warehouses/transfers/${trfId}/status`)
        .set('Authorization', `Bearer ${newManagerToken}`)
        .send({ nextStatus: 'dispatched' });
      expect(disp.status).toBe(200);

      const srcInvAfterDisp = await Inventory.findOne({ product: newProductId, warehouse: newWarehouseId });
      const dstInvBeforeRcv = await Inventory.findOne({ product: newProductId, warehouse: mumWarehouseId });
      expect(srcInvAfterDisp.physicalStock).toBe(3);
      expect(dstInvBeforeRcv).toBeNull();

      // Destination Manager receives -> destination stock becomes 2
      const rcv = await request(app)
        .patch(`/api/v1/warehouses/transfers/${trfId}/status`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ nextStatus: 'received' });
      expect(rcv.status).toBe(200);

      const dstInvAfterRcv = await Inventory.findOne({ product: newProductId, warehouse: mumWarehouseId });
      expect(dstInvAfterRcv.physicalStock).toBe(2);
    });
  });

  describe('3. Financial Summary, Smart Insights & Audit Logs', () => {
    it('calculates consistent financial P&L and smart reorder insights', async () => {
      const finRes = await request(app)
        .get('/api/v1/finance/summary')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(finRes.status).toBe(200);
      expect(finRes.body.data.currency).toBe('INR');
      expect(finRes.body.data.netSalesRevenue).toBeGreaterThan(0);
      expect(finRes.body.data.grossProfit).toBe(
        Math.round((finRes.body.data.netSalesRevenue - finRes.body.data.costOfGoodsSold + Number.EPSILON) * 100) / 100
      );

      const insightsRes = await request(app)
        .get('/api/v1/inventory/insights')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(insightsRes.status).toBe(200);
      expect(Array.isArray(insightsRes.body.data.reorderSuggestions)).toBe(true);

      const logsRes = await request(app)
        .get('/api/v1/comm/activity-logs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(logsRes.status).toBe(200);
      expect(logsRes.body.data.length).toBeGreaterThan(0);

      // Explicit Admin setup lock verification (unlocked until Admin clicks Lock)
      const statusRes = await request(app).get('/api/v1/auth/setup-status');
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.needsSetup).toBe(true);
      expect(statusRes.body.data.isLocked).toBe(false);

      // Registering another Admin works even when DB already has records, until locked
      const regRes = await request(app)
        .post('/api/v1/auth/register-admin')
        .send({
          fullName: 'New DB Owner',
          email: 'owner.admin@company.com',
          password: 'Password@123',
          designation: 'Founder',
        });
      expect(regRes.status).toBe(201);
      expect(regRes.body.data.user.role).toBe('admin');
      expect(regRes.body.data.user.employeeCode).toMatch(/^ADM-/);

      // Non-admin cannot lock Admin setup
      const mgrLock = await request(app)
        .post('/api/v1/auth/lock-admin-setup')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ locked: true });
      expect(mgrLock.status).toBe(403);

      // Newly registered Admin locks registration explicitly
      const lockSetup = await request(app)
        .post('/api/v1/auth/lock-admin-setup')
        .set('Authorization', `Bearer ${regRes.body.data.accessToken}`)
        .send({ locked: true });
      expect(lockSetup.status).toBe(200);
      expect(lockSetup.body.data.isLocked).toBe(true);

      const lockedStatus = await request(app).get('/api/v1/auth/setup-status');
      expect(lockedStatus.body.data.needsSetup).toBe(false);
      expect(lockedStatus.body.data.isLocked).toBe(true);

      // Subsequent public Admin registration is blocked with 403
      const lockRes = await request(app)
        .post('/api/v1/auth/register-admin')
        .send({ fullName: 'Intruder', email: 'intruder@test.com', password: 'Password@123' });
      expect(lockRes.status).toBe(403);
      expect(lockRes.body.code).toBe('SETUP_ALREADY_COMPLETED');
    });
  });
});
