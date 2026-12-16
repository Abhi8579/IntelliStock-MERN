import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Users,
  UserCog,
  Warehouse,
  Package,
  Boxes,
  Tags,
  Truck,
  UserCheck,
  ClipboardCheck,
  ShoppingCart,
  IndianRupee,
  Receipt,
  CheckSquare,
  ShieldAlert,
  BarChart3,
  Clock,
  Megaphone,
  MessageSquare,
  History,
  Bell,
  UserCircle,
  Settings,
  LogOut,
  Search,
  ChevronLeft,
  Menu,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/shared/BrandLogo';
import { NotificationBell } from '../components/shared/NotificationBell';
import { CommandPalette } from '../components/shared/CommandPalette';
import { logoutUser } from '../store/authSlice';
import { setCommandPaletteOpen, toggleSidebar } from '../store/uiSlice';

const navGroups = [
  {
    label: 'Executive',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/approvals', label: 'Approval Center', icon: ShieldAlert },
      { to: '/admin/finance', label: 'Financial Management', icon: IndianRupee },
      { to: '/admin/expenses', label: 'Expenses', icon: Receipt },
      { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Operations & Catalog',
    items: [
      { to: '/admin/warehouses', label: 'Warehouses', icon: Warehouse },
      { to: '/admin/products', label: 'Products', icon: Package },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
      { to: '/admin/taxonomy', label: 'Categories & Brands', icon: Tags },
      { to: '/admin/purchases', label: 'Purchase Orders', icon: ClipboardCheck },
      { to: '/admin/sales', label: 'Sales Orders', icon: ShoppingCart },
      { to: '/admin/suppliers', label: 'Suppliers', icon: Truck },
      { to: '/admin/customers', label: 'Customers', icon: UserCheck },
    ],
  },
  {
    label: 'Workforce & Comms',
    items: [
      { to: '/admin/managers', label: 'Managers', icon: UserCog },
      { to: '/admin/employees', label: 'Employees', icon: Users },
      { to: '/admin/tasks', label: 'Task Management', icon: CheckSquare },
      { to: '/admin/attendance', label: 'Attendance', icon: Clock },
      { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/admin/messages', label: 'Messages', icon: MessageSquare },
      { to: '/admin/activity-logs', label: 'Activity Logs', icon: History },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/admin/profile', label: 'My Profile', icon: UserCircle },
      { to: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const AdminLayout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const collapsed = useSelector((s) => s.ui.sidebarCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/admin/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#070B19] text-slate-200 border-r border-purple-500/20">
      <div className="h-16 px-4 flex items-center justify-between border-b border-purple-500/20 shrink-0">
        {!collapsed && <BrandLogo variant="admin" />}
        <button
          onClick={() => dispatch(toggleSidebar())}
          className="hidden lg:flex p-1.5 rounded-lg hover:bg-white/10 text-slate-400"
          aria-label="Toggle sidebar"
        >
          <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-purple-400/80">
                {group.label}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${
                        isActive
                          ? 'bg-gradient-to-r from-purple-600/90 to-indigo-600/90 text-white shadow-lg shadow-purple-500/20'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`
                    }
                    title={item.label}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-purple-500/20">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#0B1120] text-slate-100">
      <CommandPalette />
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? 'w-18' : 'w-64'}`}>
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileOpen(false)}>
            <button className="p-3 text-white">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 px-4 sm:px-6 flex items-center justify-between bg-[#070B19]/85 backdrop-blur-md border-b border-purple-500/20 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-white/10">
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                EXECUTIVE CONTROL CENTER
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => dispatch(setCommandPaletteOpen(true))}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-400 hover:text-white"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Global Search...</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[10px]">Ctrl+K</kbd>
            </button>
            <NotificationBell darkVariant />
            <NavLink to="/admin/profile" className="flex items-center gap-2.5 pl-2 border-l border-white/10">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-xs font-bold">
                {user?.fullName?.[0] || 'A'}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-semibold">{user?.fullName}</p>
                <p className="text-[10px] text-purple-300 font-mono">{user?.employeeCode}</p>
              </div>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
