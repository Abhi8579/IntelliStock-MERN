import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IndianRupee,
  Package,
  Warehouse,
  TrendingUp,
  Users,
  ShieldAlert,
  AlertTriangle,
  ShoppingCart,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { api } from '../../services/api';
import { StatCard } from '../../components/shared/StatCard';
import { formatDateTime, formatINR } from '../../utils/format';

export const AdminDashboard = () => {
  const queryClient = useQueryClient();
  const [warehouse, setWarehouse] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data: setupStatus } = useQuery({
    queryKey: ['setup-status'],
    queryFn: async () => (await api.get('/auth/setup-status')).data.data,
  });

  const lockSetupMutation = useMutation({
    mutationFn: () => api.post('/auth/lock-admin-setup', { locked: true }),
    onSuccess: () => {
      toast.success('Admin registration is now locked. Public signup on /register is disabled.');
      queryClient.invalidateQueries({ queryKey: ['setup-status'] });
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to lock registration'),
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: async () => (await api.get('/warehouses')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard', warehouse, startDate, endDate],
    queryFn: async () =>
      (
        await api.get('/finance/dashboard', {
          params: {
            warehouse: warehouse || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          },
        })
      ).data.data,
  });

  const k = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            Executive Business Control Center
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Live enterprise metrics computed directly from MongoDB inventory, sales, purchases, and workforce records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={warehouse}
            onChange={(e) => setWarehouse(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-purple-500/30 text-slate-200"
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w._id} value={w._id}>
                {w.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-purple-500/30 text-slate-200"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-purple-500/30 text-slate-200"
          />
        </div>
      </div>

      {setupStatus && !setupStatus.isLocked && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-amber-200">Admin Registration is Currently Unlocked</p>
              <p className="text-slate-300 mt-0.5">
                Once you finish setting up your Admin account, lock public registration so nobody else can register as Admin.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={lockSetupMutation.isPending}
            onClick={() => lockSetupMutation.mutate()}
            className="shrink-0 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            {lockSetupMutation.isPending ? 'Locking...' : 'Lock This Account as Admin'}
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl glass-admin animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard variant="admin" accentColor="purple" icon={IndianRupee} title="Total Revenue" value={formatINR(k.totalRevenue)} subtitle={`${k.totalSales || 0} sales orders`} />
            <StatCard variant="admin" accentColor="emerald" icon={TrendingUp} title="Gross / Net Profit" value={formatINR(k.netProfit)} subtitle={`Gross: ${formatINR(k.grossProfit)}`} />
            <StatCard variant="admin" accentColor="blue" icon={Package} title="Inventory Value" value={formatINR(k.inventoryValue)} subtitle={`${k.totalProducts || 0} active SKUs`} />
            <StatCard variant="admin" accentColor="amber" icon={ShieldAlert} title="Pending Approvals" value={k.pendingApprovals || 0} subtitle="Action required" />
            <StatCard variant="admin" accentColor="indigo" icon={Warehouse} title="Warehouses" value={k.totalWarehouses || 0} subtitle={`${k.totalPurchases || 0} purchase orders`} />
            <StatCard variant="admin" accentColor="purple" icon={Users} title="Workforce" value={`${k.totalManagers || 0} Mgrs / ${k.totalEmployees || 0} Emp`} subtitle={`${k.activeTasks || 0} active tasks`} />
            <StatCard variant="admin" accentColor="rose" icon={AlertTriangle} title="Stock Alerts" value={`${k.lowStockCount || 0} Low / ${k.outOfStockCount || 0} Out`} subtitle="Threshold warnings" />
            <StatCard variant="admin" accentColor="amber" icon={ShoppingCart} title="Operating Expenses" value={formatINR(k.totalExpenses)} subtitle="Tracked operating costs" />
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 glass-admin rounded-2xl p-5">
              <h2 className="font-display font-bold text-base mb-4">Revenue & Order Velocity</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.salesTrend || []}>
                    <defs>
                      <linearGradient id="purpleGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#7c3aed', borderRadius: 12 }} />
                    <Area type="monotone" dataKey="sales" stroke="#a855f7" fill="url(#purpleGrad)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 glass-admin rounded-2xl p-5">
              <h2 className="font-display font-bold text-base mb-4">Warehouse Performance (Revenue INR)</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.warehousePerformance || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="code" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#6366f1', borderRadius: 12 }} />
                    <Bar dataKey="revenue" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="glass-admin rounded-2xl p-5 space-y-3">
              <h2 className="font-display font-bold text-base">Top-Selling Products</h2>
              <div className="space-y-2 text-xs">
                {(data?.topSellingProducts || []).map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      <p className="opacity-60 font-mono">{p.sku} • {p.quantitySold} units sold</p>
                    </div>
                    <span className="font-bold text-purple-300">{formatINR(p.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-admin rounded-2xl p-5 space-y-3">
              <h2 className="font-display font-bold text-base">Recent System Movements & Sales</h2>
              <div className="space-y-2 text-xs">
                {(data?.recentTransactions || []).slice(0, 5).map((so) => (
                  <div key={so._id} className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                    <div>
                      <p className="font-mono font-bold text-indigo-300">{so.orderNumber}</p>
                      <p className="opacity-60">{so.customer?.name} • {formatDateTime(so.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatINR(so.totalAmount)}</p>
                      <p className="capitalize opacity-60">{so.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
