import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, Shield, Briefcase, UserCheck, ArrowLeft, Sparkles, Lock, UserPlus, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { loginPortal, registerInitialAdmin } from '../../store/authSlice';
import { api } from '../../services/api';
import { BrandLogo } from '../../components/shared/BrandLogo';

const portalConfigs = {
  admin: {
    title: 'Admin Control Center',
    subtitle: 'Executive governance, enterprise financials, multi-warehouse oversight, and approvals.',
    demoEmail: 'admin@intellistock.demo',
    demoPass: 'Admin@12345',
    icon: Shield,
    bgClass: 'bg-[#070B19] text-white',
    cardClass: 'glass-admin text-white shadow-2xl',
    btnClass: 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white shadow-lg shadow-purple-600/30',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    accentText: 'text-purple-400',
  },
  manager: {
    title: 'Manager Operations Portal',
    subtitle: 'Warehouse inventory control, procurement, POS billing, and team task verification.',
    demoEmail: 'manager@intellistock.demo',
    demoPass: 'Manager@12345',
    icon: Briefcase,
    bgClass: 'bg-gradient-to-br from-blue-50 via-white to-indigo-100 dark:from-slate-950 dark:to-blue-950/30',
    cardClass: 'bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 shadow-2xl',
    btnClass: 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/25',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800',
    accentText: 'text-blue-600 dark:text-blue-400',
  },
  employee: {
    title: 'Employee Personal Workstation',
    subtitle: 'Daily shift tasks, barcode scanning, stock verification, and attendance management.',
    demoEmail: 'employee@intellistock.demo',
    demoPass: 'Employee@12345',
    icon: UserCheck,
    bgClass: 'bg-gradient-to-br from-emerald-50 via-teal-50/40 to-white dark:from-slate-950 dark:to-emerald-950/20',
    cardClass: 'bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 shadow-2xl',
    btnClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white shadow-lg shadow-emerald-600/25',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800',
    accentText: 'text-emerald-600 dark:text-emerald-400',
  },
};

function PortalLogin({ portal }) {
  const cfg = portalConfigs[portal];
  const Icon = cfg.icon;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading } = useSelector((s) => s.auth);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    if (portal !== 'admin') return;
    let active = true;
    api
      .get('/auth/setup-status')
      .then((res) => {
        if (active) setNeedsSetup(Boolean(res.data?.data?.needsSetup));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [portal]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(loginPortal({ identifier, password, portal, rememberMe }));
    if (loginPortal.fulfilled.match(res)) {
      toast.success(`Welcome back, ${res.payload.user.fullName}`);
      navigate(`/${portal}/dashboard`, { replace: true });
    } else {
      toast.error(res.payload || 'Invalid credentials');
    }
  };

  const fillDemo = () => {
    setIdentifier(cfg.demoEmail);
    setPassword(cfg.demoPass);
  };

  return (
    <div className={`min-h-screen flex flex-col justify-center items-center p-4 sm:p-6 ${cfg.bgClass}`}>
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-xs font-medium opacity-75 hover:opacity-100 flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
          <BrandLogo variant={portal} />
        </div>

        <div className={`rounded-3xl p-7 sm:p-8 ${cfg.cardClass}`}>
          <div className="flex items-center gap-3 mb-5">
            <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${cfg.badgeClass}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <span className={`text-[10px] font-mono uppercase tracking-widest font-bold ${cfg.accentText}`}>
                {portal} portal
              </span>
              <h1 className="font-display font-bold text-xl">{cfg.title}</h1>
            </div>
          </div>

          <p className="text-xs opacity-75 leading-relaxed mb-6">{cfg.subtitle}</p>

          {portal === 'admin' && needsSetup && (
            <div className="mb-5 p-3.5 rounded-2xl bg-purple-500/15 border border-purple-400/40 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-purple-200">Admin setup is unlocked</p>
                <p className="text-purple-200/80">Register your Admin account before locking setup.</p>
              </div>
              <Link
                to="/register"
                className="shrink-0 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold"
              >
                Register Admin
              </Link>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Email or User ID</label>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={cfg.demoEmail}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Password</label>
              <div className="relative">
                <input
                  required
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-2.5 opacity-60 hover:opacity-100"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded"
                />
                <span>Remember me (30 days)</span>
              </label>
              <Link to="/forgot-password" className={`font-semibold hover:underline ${cfg.accentText}`}>
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 rounded-xl font-semibold text-sm transition disabled:opacity-60 ${cfg.btnClass}`}
            >
              {loading ? 'Authenticating...' : `Sign in to ${portal.charAt(0).toUpperCase() + portal.slice(1)} Portal`}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200/20 flex items-center justify-between text-xs">
            <span className="opacity-70 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Local Demo Account
            </span>
            <button type="button" onClick={fillDemo} className={`font-semibold hover:underline ${cfg.accentText}`}>
              Auto-fill Demo Credentials
            </button>
          </div>

          {portal === 'admin' && (
            <div className="mt-3 text-center text-xs opacity-80">
              Connecting a brand-new database?{' '}
              <Link to="/register" className={`font-semibold hover:underline ${cfg.accentText}`}>
                First-time Admin registration
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-4 text-xs opacity-75">
          {['admin', 'manager', 'employee']
            .filter((p) => p !== portal)
            .map((p) => (
              <Link key={p} to={`/${p}/login`} className="hover:underline capitalize">
                Switch to {p} login
              </Link>
            ))}
        </div>
      </div>
    </div>
  );
}

export const AdminLoginPage = () => <PortalLogin portal="admin" />;
export const ManagerLoginPage = () => <PortalLogin portal="manager" />;
export const EmployeeLoginPage = () => <PortalLogin portal="employee" />;

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      toast.success(res.data.message);
      if (res.data.data?.devResetToken) {
        setDevToken(res.data.data.devResetToken);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-5">
        <div className="flex items-center gap-2 text-indigo-600">
          <Lock className="w-5 h-5" />
          <h1 className="font-display font-bold text-xl">Reset Your Password</h1>
        </div>
        <p className="text-xs text-slate-500">Enter your registered work email to receive a secure password reset link.</p>
        <form onSubmit={submit} className="space-y-4">
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          />
          <button disabled={loading} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm">
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
        {devToken && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs">
            <p className="font-semibold">Development Reset Link:</p>
            <Link to={`/reset-password?token=${devToken}`} className="text-indigo-600 underline break-all">
              Proceed to Reset Password
            </Link>
          </div>
        )}
        <Link to="/" className="block text-center text-xs text-slate-500 hover:underline">
          Back to IntelliStock Home
        </Link>
      </div>
    </div>
  );
};

export const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast.success('Password reset successfully! Please sign in.');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reset failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-5">
        <h1 className="font-display font-bold text-xl">Set New Password</h1>
        <form onSubmit={submit} className="space-y-4">
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Reset Token"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          />
          <input
            required
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New strong password (min 8 chars, upper, lower, digit, symbol)"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          />
          <button className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-sm">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
};

export const RegisterPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading } = useSelector((s) => s.auth);

  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    designation: 'Chief Operations Officer',
    phone: '',
  });

  useEffect(() => {
    let active = true;
    api
      .get('/auth/setup-status')
      .then((res) => {
        if (active) setNeedsSetup(Boolean(res.data?.data?.needsSetup));
      })
      .catch(() => {
        if (active) setNeedsSetup(true);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const res = await dispatch(registerInitialAdmin(form));
    if (registerInitialAdmin.fulfilled.match(res)) {
      toast.success(`Organization initialized! Welcome, ${res.payload.user.fullName}`);
      navigate('/admin/dashboard', { replace: true });
    } else {
      toast.error(res.payload || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 sm:p-6 bg-[#070B19] text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-xs font-medium opacity-75 hover:opacity-100 flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
          <BrandLogo variant="admin" />
        </div>

        <div className="rounded-3xl p-7 sm:p-8 glass-admin text-white shadow-2xl">
          {checking ? (
            <div className="py-10 text-center text-sm text-slate-300">Checking database setup status...</div>
          ) : needsSetup ? (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-11 h-11 rounded-2xl border bg-purple-500/20 text-purple-300 border-purple-500/30 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest font-bold text-purple-400">
                    Initial Organization Setup
                  </span>
                  <h1 className="font-display font-bold text-xl">Register First Admin</h1>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed mb-5">
                Create your Administrator account for the connected MongoDB database (works even if connecting an
                existing database). Once inside the Admin Dashboard, click &ldquo;Lock This Account as Admin&rdquo; to
                disable public registration.
              </p>

              <form onSubmit={submit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Full Name</label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Vikramaditya Mehta"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900/60 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Work Email</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="admin@company.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900/60 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      required
                      type={showPass ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="Min 8 chars, upper, lower, number, symbol"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-700 bg-slate-900/60 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-3 top-2.5 opacity-60 hover:opacity-100"
                      aria-label="Toggle password visibility"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Designation</label>
                    <input
                      value={form.designation}
                      onChange={(e) => setForm({ ...form, designation: e.target.value })}
                      placeholder="Chief Operations Officer"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900/60 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Phone (Optional)</label>
                    <input
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900/60 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white shadow-lg shadow-purple-600/30 disabled:opacity-60"
                >
                  {loading ? 'Creating Admin Account...' : 'Complete Registration & Open Admin Portal'}
                </button>
              </form>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl border bg-emerald-500/20 text-emerald-300 border-emerald-500/30 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest font-bold text-purple-400">
                    Setup Locked
                  </span>
                  <h1 className="font-display font-bold text-xl">Organization Already Active</h1>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                An Administrator account already exists in MongoDB. Public Admin registration is disabled for security.
                Sign in to the Admin Portal to create Manager and Employee accounts.
              </p>
              <div className="grid grid-cols-1 gap-2.5 pt-2">
                <Link
                  to="/admin/login"
                  className="w-full py-2.5 rounded-xl text-center text-sm font-semibold bg-gradient-to-r from-purple-600 to-indigo-600 text-white"
                >
                  Sign In to Admin Portal
                </Link>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/manager/login"
                    className="py-2 rounded-xl text-center text-xs font-semibold bg-blue-600/20 border border-blue-500/30 text-blue-200 hover:bg-blue-600/30"
                  >
                    Manager Login
                  </Link>
                  <Link
                    to="/employee/login"
                    className="py-2 rounded-xl text-center text-xs font-semibold bg-emerald-600/20 border border-emerald-500/30 text-emerald-200 hover:bg-emerald-600/30"
                  >
                    Employee Login
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
