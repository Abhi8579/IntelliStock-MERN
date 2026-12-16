import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Menu, X, Sun, Moon, Shield, Briefcase, UserCheck } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { BrandLogo } from '../components/shared/BrandLogo';
import { toggleTheme } from '../store/uiSlice';

export const PublicLayout = () => {
  const [mobileMenu, setMobileMenu] = useState(false);
  const theme = useSelector((s) => s.ui.theme);
  const dispatch = useDispatch();

  const links = [
    { href: '#features', label: 'Features' },
    { href: '#workflow', label: 'Workflow' },
    { href: '#portals', label: 'Portals' },
    { href: '#faq', label: 'FAQ' },
    { href: '#contact', label: 'Contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#070B19] text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#070B19]/85 backdrop-blur-lg border-b border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/">
            <BrandLogo showTagline />
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-indigo-600 dark:hover:text-purple-400 transition">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <button
              onClick={() => dispatch(toggleTheme())}
              className="p-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/employee/login"
              className="px-3 py-2 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" /> Employee
            </Link>
            <Link
              to="/manager/login"
              className="px-3 py-2 rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 flex items-center gap-1.5"
            >
              <Briefcase className="w-3.5 h-3.5" /> Manager
            </Link>
            <Link
              to="/admin/login"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 shadow-md shadow-indigo-500/20 flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" /> Admin
            </Link>
          </div>

          <button onClick={() => setMobileMenu((m) => !m)} className="lg:hidden p-2 rounded-lg">
            {mobileOpenIcon(mobileMenu)}
          </button>
        </div>

        {mobileMenu && (
          <div className="lg:hidden px-4 pb-4 space-y-3 bg-white dark:bg-[#0B1120] border-b border-slate-200 dark:border-white/10">
            <div className="flex flex-col space-y-2 pt-2 text-sm">
              {links.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setMobileMenu(false)} className="py-1.5">
                  {l.label}
                </a>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2">
              <Link to="/admin/login" className="text-center py-2 rounded-lg bg-purple-600 text-white text-xs font-semibold">
                Admin
              </Link>
              <Link to="/manager/login" className="text-center py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                Manager
              </Link>
              <Link to="/employee/login" className="text-center py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                Employee
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-slate-950 text-slate-400 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="text-white">
              <BrandLogo showTagline />
            </div>
            <p className="text-xs leading-relaxed">
              Centralized enterprise SaaS platform for multi-warehouse inventory, atomic stock control, procurement, billing, and workforce orchestration.
            </p>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Portals</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/admin/login" className="hover:text-purple-400">Admin Control Center</Link></li>
              <li><Link to="/manager/login" className="hover:text-blue-400">Manager Operations</Link></li>
              <li><Link to="/employee/login" className="hover:text-emerald-400">Employee Workstation</Link></li>
              <li><Link to="/register" className="hover:text-purple-300">First-Time Setup (/register)</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Platform</h4>
            <ul className="space-y-2 text-xs">
              <li><a href="#features" className="hover:text-white">Atomic Inventory Engine</a></li>
              <li><a href="#workflow" className="hover:text-white">Approval Workflows</a></li>
              <li><a href="#faq" className="hover:text-white">Security & RBAC</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Headquarters</h4>
            <p className="text-xs">Bhiwandi Logistics Park, Mumbai 421302</p>
            <p className="text-xs mt-1">support@intellistock.app</p>
            <p className="text-xs mt-1">+91 22 4890 1100</p>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} IntelliStock — Manage Inventory. Empower Teams. Grow Business.
        </div>
      </footer>
    </div>
  );
};

function mobileOpenIcon(open) {
  return open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />;
}
