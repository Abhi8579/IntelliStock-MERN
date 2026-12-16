import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Package,
  AlertTriangle,
  ClipboardList,
  ShoppingCart,
  Users,
  CheckSquare,
  ShieldAlert,
  IndianRupee,
  Plus,
  Repeat,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { StatCard } from '../../components/shared/StatCard';
import { formatDateTime, formatINR } from '../../utils/format';

export const ManagerDashboard = () => {
  const user = useSelector((s) => s.auth.user);
  const { data, isLoading } = useQuery({
    queryKey: ['manager-dashboard'],
    queryFn: async () => (await api.get('/finance/dashboard')).data.data,
  });

  const k = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="rounded-3xl p-6 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-blue-200">
            {user?.assignedWarehouse?.code || 'HUB'} • Warehouse Operations
          </span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl mt-1">
            {user?.assignedWarehouse?.name || 'Operations Dashboard'}
          </h1>
          <p className="text-xs text-blue-100 mt-1">
            Managed by {user?.fullName} • PO Approval Limit: {formatINR(user?.purchaseApprovalLimit)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/manager/sales" className="px-4 py-2 rounded-xl bg-white text-blue-800 text-xs font-bold flex items-center gap-1.5 shadow">
            <Plus className="w-4 h-4" /> New Sale / POS
          </Link>
          <Link to="/manager/purchases" className="px-4 py-2 rounded-xl bg-blue-900/60 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4" /> Create PO
          </Link>
          <Link to="/manager/transfers" className="px-4 py-2 rounded-xl bg-blue-900/60 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5">
            <Repeat className="w-4 h-4" /> Transfers
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard accentColor="blue" icon={Package} title="Warehouse Stock Value" value={formatINR(k.inventoryValue)} subtitle={`${k.totalProducts || 0} catalog SKUs`} />
            <StatCard accentColor="emerald" icon={IndianRupee} title="Today's Sales" value={formatINR(k.todaySales)} subtitle={`${k.pendingSales || 0} pending orders`} />
            <StatCard accentColor="amber" icon={AlertTriangle} title="Low / Out of Stock" value={`${k.lowStockCount || 0} / ${k.outOfStockCount || 0}`} subtitle="Immediate reorder attention" />
            <StatCard accentColor="indigo" icon={ClipboardList} title="Pending Purchases" value={k.pendingPurchases || 0} subtitle={`${k.totalPurchases || 0} total POs`} />
            <StatCard accentColor="blue" icon={Users} title="Assigned Team" value={k.totalEmployees || 0} subtitle="Active warehouse staff" />
            <StatCard accentColor="emerald" icon={CheckSquare} title="Tasks Progress" value={`${k.completedTasks || 0} / ${(k.activeTasks || 0) + (k.completedTasks || 0)}`} subtitle={`${k.activeTasks || 0} active tasks`} />
            <StatCard accentColor="rose" icon={ShieldAlert} title="Pending Approvals" value={k.pendingApprovals || 0} subtitle="Team requests waiting" />
            <StatCard accentColor="indigo" icon={ShoppingCart} title="Total Sales Orders" value={k.totalSales || 0} subtitle="Assigned warehouse orders" />
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h2 className="font-display font-bold text-base mb-4">Warehouse Sales Activity</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.salesTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Area type="monotone" dataKey="sales" stroke="#2563eb" fill="#3b82f6" fillOpacity={0.18} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="font-display font-bold text-base">Recent Warehouse Movements</h2>
              <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                {(data?.recentMovements || []).map((m) => (
                  <div key={m._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex justify-between">
                    <div>
                      <p className="font-semibold">{m.product?.name}</p>
                      <p className="opacity-65 capitalize">{m.movementType.replace(/_/g, ' ')} • {m.performedBy?.fullName}</p>
                    </div>
                    <div className="text-right">
                      <span className={`font-mono font-bold ${m.changedQuantity >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {m.changedQuantity >= 0 ? `+${m.changedQuantity}` : m.changedQuantity}
                      </span>
                      <p className="opacity-60">{formatDateTime(m.createdAt)}</p>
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
