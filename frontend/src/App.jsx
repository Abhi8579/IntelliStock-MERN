import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'sonner';
import { hydrateSession, clearAuth } from './store/authSlice';
import { registerLogoutHandler } from './services/api';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { PublicLayout } from './layouts/PublicLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { ManagerLayout } from './layouts/ManagerLayout';
import { EmployeeLayout } from './layouts/EmployeeLayout';

import { LandingPage } from './pages/public/LandingPage';
import {
  AdminLoginPage,
  ManagerLoginPage,
  EmployeeLoginPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  RegisterPage,
} from './pages/public/RoleLoginPages';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminFinancePage } from './pages/admin/AdminFinancePage';
import {
  AdminWarehousesPage,
  AdminTaxonomyPage,
  AdminAuditLogsPage,
  AdminSettingsPage,
} from './pages/admin/AdminGovernancePages';

import { ManagerDashboard } from './pages/manager/ManagerDashboard';
import {
  ManagerWarehousePage,
  ManagerTeamPage,
  ManagerTransfersPage,
  ManagerReportsPage,
  PortalSettingsPage,
} from './pages/manager/ManagerOperationsPages';

import { EmployeeDashboard } from './pages/employee/EmployeeDashboard';
import {
  BarcodeScannerPage,
  EmployeeStockActionPage,
  EmployeePerformanceHistoryPage,
} from './pages/employee/EmployeeWorkstationPages';

import { ProductsPage } from './features/inventory/ProductsPage';
import { ProductDetailPage } from './features/inventory/ProductDetailPage';
import { InventoryManagementPage } from './features/inventory/InventoryManagementPage';
import { StockMovementsPage } from './features/inventory/StockMovementsPage';
import { PurchasesPage } from './features/orders/PurchasesPage';
import { SalesPOSPage } from './features/orders/SalesPOSPage';
import { PartnersPage } from './features/partners/PartnersPage';
import { TasksKanbanPage } from './features/workforce/TasksKanbanPage';
import { AttendanceLeavesPage } from './features/workforce/AttendanceLeavesPage';
import { ApprovalsCenterPage } from './features/approvals/ApprovalsCenterPage';
import { MessagesPage } from './features/comms/MessagesPage';
import { NotificationsAnnouncementsPage } from './features/comms/NotificationsAnnouncementsPage';
import { PersonalWorkspacePage } from './features/profile/PersonalWorkspacePage';

export function App() {
  const dispatch = useDispatch();
  const theme = useSelector((s) => s.ui.theme);

  useEffect(() => {
    registerLogoutHandler(() => dispatch(clearAuth()));
    dispatch(hydrateSession());
  }, [dispatch]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return (
    <ErrorBoundary>
      <Toaster richColors position="top-right" />
      <BrowserRouter>
        <Routes>
          {/* Public Landing & Portals */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
          </Route>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/manager/login" element={<ManagerLoginPage />} />
          <Route path="/employee/login" element={<EmployeeLoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/setup" element={<Navigate to="/register" replace />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Admin Portal */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="managers" element={<AdminUsersPage roleType="manager" />} />
              <Route path="employees" element={<AdminUsersPage roleType="employee" />} />
              <Route path="warehouses" element={<AdminWarehousesPage />} />
              <Route path="products" element={<ProductsPage portal="admin" />} />
              <Route path="products/:id" element={<ProductDetailPage portal="admin" />} />
              <Route path="inventory" element={<InventoryManagementPage portal="admin" />} />
              <Route path="taxonomy" element={<AdminTaxonomyPage />} />
              <Route path="suppliers" element={<PartnersPage type="suppliers" portal="admin" />} />
              <Route path="customers" element={<PartnersPage type="customers" portal="admin" />} />
              <Route path="purchases" element={<PurchasesPage portal="admin" />} />
              <Route path="sales" element={<SalesPOSPage portal="admin" />} />
              <Route path="finance" element={<AdminFinancePage mode="finance" />} />
              <Route path="expenses" element={<AdminFinancePage mode="expenses" />} />
              <Route path="reports" element={<AdminFinancePage mode="reports" />} />
              <Route path="tasks" element={<TasksKanbanPage portal="admin" />} />
              <Route path="approvals" element={<ApprovalsCenterPage portal="admin" />} />
              <Route path="attendance" element={<AttendanceLeavesPage mode="attendance" portal="admin" />} />
              <Route path="announcements" element={<NotificationsAnnouncementsPage mode="announcements" portal="admin" />} />
              <Route path="messages" element={<MessagesPage portal="admin" />} />
              <Route path="activity-logs" element={<AdminAuditLogsPage />} />
              <Route path="notifications" element={<NotificationsAnnouncementsPage mode="notifications" portal="admin" />} />
              <Route path="profile" element={<PersonalWorkspacePage portal="admin" />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>

          {/* Manager Portal */}
          <Route element={<ProtectedRoute allowedRoles={['manager']} />}>
            <Route path="/manager" element={<ManagerLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<ManagerDashboard />} />
              <Route path="warehouse" element={<ManagerWarehousePage />} />
              <Route path="products" element={<ProductsPage portal="manager" />} />
              <Route path="products/:id" element={<ProductDetailPage portal="manager" />} />
              <Route path="inventory" element={<InventoryManagementPage portal="manager" />} />
              <Route path="movements" element={<StockMovementsPage portal="manager" />} />
              <Route path="suppliers" element={<PartnersPage type="suppliers" portal="manager" />} />
              <Route path="customers" element={<PartnersPage type="customers" portal="manager" />} />
              <Route path="purchases" element={<PurchasesPage portal="manager" />} />
              <Route path="sales" element={<SalesPOSPage portal="manager" />} />
              <Route path="team" element={<ManagerTeamPage />} />
              <Route path="tasks" element={<TasksKanbanPage portal="manager" />} />
              <Route path="attendance" element={<AttendanceLeavesPage mode="attendance" portal="manager" />} />
              <Route path="leaves" element={<AttendanceLeavesPage mode="leaves" portal="manager" />} />
              <Route path="transfers" element={<ManagerTransfersPage />} />
              <Route path="approvals" element={<ApprovalsCenterPage portal="manager" />} />
              <Route path="reports" element={<ManagerReportsPage />} />
              <Route path="messages" element={<MessagesPage portal="manager" />} />
              <Route path="notifications" element={<NotificationsAnnouncementsPage mode="notifications" portal="manager" />} />
              <Route path="profile" element={<PersonalWorkspacePage portal="manager" />} />
              <Route path="settings" element={<PortalSettingsPage portal="manager" />} />
            </Route>
          </Route>

          {/* Employee Portal */}
          <Route element={<ProtectedRoute allowedRoles={['employee']} />}>
            <Route path="/employee" element={<EmployeeLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<EmployeeDashboard />} />
              <Route path="tasks" element={<TasksKanbanPage portal="employee" />} />
              <Route path="calendar" element={<EmployeePerformanceHistoryPage mode="calendar" />} />
              <Route path="stock-entry" element={<EmployeeStockActionPage mode="entry" />} />
              <Route path="stock-dispatch" element={<EmployeeStockActionPage mode="dispatch" />} />
              <Route path="scanner" element={<BarcodeScannerPage />} />
              <Route path="inventory" element={<InventoryManagementPage portal="employee" />} />
              <Route path="verify" element={<EmployeeStockActionPage mode="verify" />} />
              <Route path="damage" element={<EmployeeStockActionPage mode="damage" />} />
              <Route path="attendance" element={<AttendanceLeavesPage mode="attendance" portal="employee" />} />
              <Route path="leaves" element={<AttendanceLeavesPage mode="leaves" portal="employee" />} />
              <Route path="performance" element={<EmployeePerformanceHistoryPage mode="performance" />} />
              <Route path="history" element={<EmployeePerformanceHistoryPage mode="history" />} />
              <Route path="messages" element={<MessagesPage portal="employee" />} />
              <Route path="notifications" element={<NotificationsAnnouncementsPage mode="notifications" portal="employee" />} />
              <Route path="profile" element={<PersonalWorkspacePage portal="employee" />} />
              <Route path="settings" element={<PortalSettingsPage portal="employee" />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
