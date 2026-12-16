import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Warehouse,
  Package,
  Boxes,
  ArrowLeftRight,
  Truck,
  ClipboardList,
  ShoppingCart,
  UserCheck,
  Users,
  CheckSquare,
  Clock,
  CalendarOff,
  Repeat,
  ShieldCheck,
  BarChart3,
  MessageSquare,
  Bell,
  UserCircle,
  Settings,
  LogOut,
  Search,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { BrandLogo } from '../components/shared/BrandLogo';
import { NotificationBell } from '../components/shared/NotificationBell';
import { CommandPalette } from '../components/shared/CommandPalette';
import { logoutUser } from '../store/authSlice';
import { setCommandPaletteOpen, toggleTheme } from '../store/uiSlice';

const managerNav = [
  { to: '/manager/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/manager/warehouse', label: 'My Warehouse', icon: Warehouse },
  { to: '/manager/products', label: 'Products', icon: Package },
  { to: '/manager/inventory', label: 'Inventory Management', icon: Boxes },
  { to: '/manager/movements', label: 'Stock Movements', icon: ArrowLeftRight },
  { to: '/manager/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/manager/purchases', label: 'Purchase Orders', icon: ClipboardList },
  { to: '/manager/sales', label: 'Sales Orders & POS', icon: ShoppingCart },
  { to: '/manager/customers', label: 'Customers', icon: UserCheck },
  { to: '/manager/team', label: 'My Team', icon: Users },
  { to: '/manager/tasks', label: 'Task Management', icon: CheckSquare },
  { to: '/manager/attendance', label: 'Attendance', icon: Clock },
  { to: '/manager/leaves', label: 'Leave Requests', icon: CalendarOff },
  { to: '/manager/transfers', label: 'Stock Transfers', icon: Repeat },
  { to: '/manager/approvals', label: 'Request Center', icon: ShieldCheck },
  { to: '/manager/reports', label: 'Reports', icon: BarChart3 },
  { to: '/manager/messages', label: 'Messages', icon: MessageSquare },
  { to: '/manager/notifications', label: 'Notifications', icon: Bell },
  { to: '/manager/profile', label: 'My Profile', icon: UserCircle },
  { to: '/manager/settings', label: 'Settings', icon: Settings },
];

export const ManagerLayout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const theme = useSelector((s) => s.ui.theme);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/manager/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-gradient-to-b from-blue-900 via-blue-800 to-indigo-900 text-white">
      <div className="h-16 px-5 flex items-center border-b border-white/15 shrink-0">
        <BrandLogo variant="manager" />
      </div>
      {user?.assignedWarehouse && (
        <div className="mx-3 mt-4 p-3 rounded-xl bg-white/10 border border-white/15 text-xs">
          <p className="text-blue-200 uppercase text-[10px] font-semibold">Assigned Hub</p>
          <p className="font-semibold truncate mt-0.5">{user.assignedWarehouse.name}</p>
          <p className="font-mono text-[11px] text-blue-200">{user.assignedWarehouse.code}</p>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {managerNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-white text-blue-900 shadow-md'
                    : 'text-blue-100 hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
      <div className="p-3 border-t border-white/15">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-rose-200 hover:bg-rose-500/20"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <CommandPalette />
      <aside className="hidden lg:block w-64 shrink-0">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)}>
            <button className="p-3 text-white">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 px-4 sm:px-6 flex items-center justify-between bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <Menu className="w-5 h-5" />
            </button>
            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              OPERATIONS WORKSPACE
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => dispatch(setCommandPaletteOpen(true))}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-500"
            >
              <Search className="w-3.5 h-3.5" /> Search... <kbd className="text-[10px] opacity-70">Ctrl+K</kbd>
            </button>
            <button
              onClick={() => dispatch(toggleTheme())}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <NotificationBell />
            <NavLink to="/manager/profile" className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                {user?.fullName?.[0] || 'M'}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-semibold">{user?.fullName}</p>
                <p className="text-[10px] text-blue-600 dark:text-blue-400 font-mono">{user?.employeeCode}</p>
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
