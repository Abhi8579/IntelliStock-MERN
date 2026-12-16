import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  ArrowDownToLine,
  ArrowUpFromLine,
  ScanBarcode,
  Boxes,
  ClipboardCheck,
  AlertTriangle,
  Clock,
  CalendarOff,
  Award,
  History,
  MessageSquare,
  Bell,
  UserCircle,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { BrandLogo } from '../components/shared/BrandLogo';
import { NotificationBell } from '../components/shared/NotificationBell';
import { CommandPalette } from '../components/shared/CommandPalette';
import { logoutUser } from '../store/authSlice';
import { toggleTheme } from '../store/uiSlice';

const employeeNav = [
  { to: '/employee/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
  { to: '/employee/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/employee/calendar', label: 'Work Calendar', icon: CalendarDays },
  { to: '/employee/stock-entry', label: 'Stock Entry', icon: ArrowDownToLine },
  { to: '/employee/stock-dispatch', label: 'Stock Dispatch', icon: ArrowUpFromLine },
  { to: '/employee/scanner', label: 'Barcode Scanner', icon: ScanBarcode },
  { to: '/employee/inventory', label: 'Check Inventory', icon: Boxes },
  { to: '/employee/verify', label: 'Product Verification', icon: ClipboardCheck },
  { to: '/employee/damage', label: 'Damage Reporting', icon: AlertTriangle },
  { to: '/employee/attendance', label: 'My Attendance', icon: Clock },
  { to: '/employee/leaves', label: 'Leave Requests', icon: CalendarOff },
  { to: '/employee/performance', label: 'My Performance', icon: Award },
  { to: '/employee/history', label: 'Work History', icon: History },
  { to: '/employee/messages', label: 'Messages', icon: MessageSquare },
  { to: '/employee/notifications', label: 'Notifications', icon: Bell },
  { to: '/employee/profile', label: 'My Profile', icon: UserCircle },
  { to: '/employee/settings', label: 'Settings', icon: Settings },
];

export const EmployeeLayout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const theme = useSelector((s) => s.ui.theme);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/employee/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-emerald-100 dark:border-slate-800">
      <div className="h-16 px-5 flex items-center border-b border-emerald-100 dark:border-slate-800 shrink-0">
        <BrandLogo variant="employee" />
      </div>

      <div className="mx-3 mt-4 p-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-teal-950/50 border border-emerald-200/70 dark:border-emerald-800/50 text-xs">
        <p className="font-semibold text-emerald-800 dark:text-emerald-300">{user?.designation || 'Operations Associate'}</p>
        <p className="text-slate-600 dark:text-slate-400 mt-0.5 truncate">{user?.assignedWarehouse?.name || 'Central Hub'}</p>
        <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-1">
          Shift: {user?.workShift?.startTime || '09:00'} – {user?.workShift?.endTime || '18:00'}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {employeeNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-emerald-50/30 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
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
        <header className="no-print h-16 px-4 sm:px-6 flex items-center justify-between bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-emerald-100 dark:border-slate-800 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-emerald-50">
              <Menu className="w-5 h-5" />
            </button>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
              PERSONAL WORKSTATION
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => dispatch(toggleTheme())}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <NotificationBell />
            <NavLink to="/employee/profile" className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center text-xs font-bold">
                {user?.fullName?.[0] || 'E'}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-semibold">{user?.fullName}</p>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">{user?.employeeCode}</p>
              </div>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto pb-20 lg:pb-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
