import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Repeat, Warehouse, Users, Download, Printer, Settings } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { downloadCSV, formatDateTime, formatINR } from '../../utils/format';

export const ManagerWarehousePage = () => {
  const user = useSelector((s) => s.auth.user);
  const whId = user?.assignedWarehouse?._id;
  const { data } = useQuery({
    queryKey: ['my-warehouse', whId],
    queryFn: async () => (await api.get(`/warehouses/${whId}`)).data.data,
    enabled: Boolean(whId),
  });

  if (!data) return <div className="p-8 text-xs opacity-70">Loading warehouse details...</div>;
  const { warehouse, inventory, team } = data;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <Warehouse className="w-5 h-5" />
          </div>
          <div>
            <span className="font-mono text-xs text-blue-600 font-bold">{warehouse.code}</span>
            <h1 className="font-display font-bold text-2xl">{warehouse.name}</h1>
            <p className="text-xs opacity-70">{warehouse.location?.address}, {warehouse.location?.city}, {warehouse.location?.state}</p>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-base">Assigned Team ({team.length})</h2>
          <div className="space-y-2 text-xs">
            {team.map((m) => (
              <div key={m._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex justify-between">
                <div>
                  <p className="font-semibold">{m.fullName}</p>
                  <p className="opacity-65">{m.designation} • {m.role}</p>
                </div>
                <span className="font-mono text-blue-600">{m.employeeCode}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-base">Stock Summary ({inventory.length} SKUs)</h2>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {inventory.map((i) => (
              <div key={i._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex justify-between">
                <span>{i.product?.name}</span>
                <span className="font-mono font-bold">{i.physicalStock - i.reservedStock} avail</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ManagerTeamPage = () => {
  const user = useSelector((s) => s.auth.user);
  const [showRequest, setShowRequest] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', designation: 'Warehouse Associate', phone: '' });

  const { data: team = [] } = useQuery({
    queryKey: ['manager-team'],
    queryFn: async () => (await api.get('/users?role=employee&limit=100')).data.data,
  });

  const requestEmployee = useMutation({
    mutationFn: () =>
      api.post('/users', {
        ...form,
        role: 'employee',
        assignedWarehouse: user?.assignedWarehouse?._id,
      }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      setShowRequest(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Request failed'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl flex items-center gap-2"><Users className="w-6 h-6 text-blue-600" /> My Warehouse Team</h1>
          <p className="text-xs opacity-70 mt-1">View team members assigned to your warehouse or request new employee accounts from Admin.</p>
        </div>
        <button onClick={() => setShowRequest(true)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Request New Employee
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {team.map((emp) => (
          <div key={emp._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-blue-600">{emp.employeeCode}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/15 text-emerald-600 font-semibold">
                {emp.workShift?.name || 'Morning Shift'}
              </span>
            </div>
            <h3 className="font-bold text-base">{emp.fullName}</h3>
            <p className="text-xs opacity-70">{emp.designation} • {emp.email}</p>
            <p className="text-xs opacity-60">{emp.phone}</p>
          </div>
        ))}
      </div>

      {showRequest && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={(e) => { e.preventDefault(); requestEmployee.mutate(); }} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border p-6 space-y-3 text-xs">
            <h3 className="font-display font-bold text-lg">Request New Employee Account</h3>
            <p className="opacity-70">Managers cannot directly create accounts; this submits an approval request to Admin.</p>
            <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <input required type="email" placeholder="Work Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRequest(false)} className="px-4 py-2 rounded-xl border">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Submit to Admin</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const ManagerTransfersPage = () => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    sourceWarehouse: user?.assignedWarehouse?._id || '',
    destinationWarehouse: '',
    product: '',
    quantity: 5,
    notes: '',
  });

  const { data: transfers = [] } = useQuery({ queryKey: ['transfers'], queryFn: async () => (await api.get('/warehouses/transfers/list')).data.data });
  const { data: warehouses = [] } = useQuery({ queryKey: ['warehouses-all'], queryFn: async () => (await api.get('/warehouses')).data.data });
  const { data: products = [] } = useQuery({ queryKey: ['products-mini'], queryFn: async () => (await api.get('/products?limit=100')).data.data });

  const createTrf = useMutation({
    mutationFn: () =>
      api.post('/warehouses/transfers', {
        sourceWarehouse: form.sourceWarehouse,
        destinationWarehouse: form.destinationWarehouse,
        items: [{ product: form.product, quantity: Number(form.quantity) }],
        notes: form.notes,
      }),
    onSuccess: () => {
      toast.success('Transfer requested');
      queryClient.invalidateQueries({ queryKey: ['transfers'] });
      setShowCreate(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Request failed'),
  });

  const advance = useMutation({
    mutationFn: ({ id, nextStatus }) => api.patch(`/warehouses/transfers/${id}/status`, { nextStatus }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['transfers'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Status update failed'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl flex items-center gap-2"><Repeat className="w-6 h-6 text-blue-600" /> Stock Transfers</h1>
          <p className="text-xs opacity-70 mt-1">Requested → Approved → Dispatched → In Transit → Received</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Request Transfer
        </button>
      </div>

      <div className="space-y-3">
        {transfers.map((t) => {
          const isSrc = String(t.sourceWarehouse?._id) === String(user?.assignedWarehouse?._id);
          const isDst = String(t.destinationWarehouse?._id) === String(user?.assignedWarehouse?._id);
          return (
            <div key={t._id} className="bg-white dark:bg-slate-900 border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <span className="font-mono font-bold text-blue-600">{t.transferNumber}</span>
                <p className="font-semibold text-sm mt-1">{t.sourceWarehouse?.name} → {t.destinationWarehouse?.name}</p>
                <p className="opacity-70 capitalize mt-0.5">Status: {t.status.replace('_', ' ')} • {formatDateTime(t.createdAt)}</p>
              </div>
              <div className="flex gap-2">
                {t.status === 'approved' && isSrc && (
                  <button onClick={() => advance.mutate({ id: t._id, nextStatus: 'dispatched' })} className="px-3 py-1.5 rounded-xl bg-amber-600 text-white font-semibold">Dispatch</button>
                )}
                {t.status === 'dispatched' && isSrc && (
                  <button onClick={() => advance.mutate({ id: t._id, nextStatus: 'in_transit' })} className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-semibold">Mark In Transit</button>
                )}
                {['dispatched', 'in_transit'].includes(t.status) && isDst && (
                  <button onClick={() => advance.mutate({ id: t._id, nextStatus: 'received' })} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold">Confirm Receipt</button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={(e) => { e.preventDefault(); createTrf.mutate(); }} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border p-6 space-y-3 text-xs">
            <h3 className="font-display font-bold text-lg">Request Stock Transfer</h3>
            <select required value={form.destinationWarehouse} onChange={(e) => setForm({ ...form, destinationWarehouse: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent">
              <option value="" className="text-slate-900">Destination Warehouse</option>
              {warehouses.map((w) => <option key={w._id} value={w._id} className="text-slate-900">{w.name}</option>)}
            </select>
            <select required value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent">
              <option value="" className="text-slate-900">Select Product</option>
              {products.map((p) => <option key={p._id} value={p._id} className="text-slate-900">{p.name}</option>)}
            </select>
            <input required type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Submit</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const ManagerReportsPage = () => {
  const { data: dash } = useQuery({ queryKey: ['manager-dash-rep'], queryFn: async () => (await api.get('/finance/dashboard')).data.data });
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display font-bold text-2xl">Warehouse Operational Reports</h1>
        <div className="flex gap-2 no-print">
          <button onClick={() => downloadCSV('warehouse-sales-trend.csv', dash?.salesTrend || [])} className="px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV Export
          </button>
          <button onClick={() => window.print()} className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>
      <div className="bg-white dark:bg-slate-900 border rounded-2xl p-6 space-y-3 text-xs">
        <h2 className="font-bold text-base">Top Selling Products in Assigned Warehouse</h2>
        {(dash?.topSellingProducts || []).map((p, idx) => (
          <div key={idx} className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <span>{p.name} ({p.quantitySold} units)</span>
            <span className="font-bold">{formatINR(p.revenue)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PortalSettingsPage = ({ portal = 'manager' }) => {
  const user = useSelector((s) => s.auth.user);
  return (
    <div className="space-y-6">
      <h1 className="font-display font-bold text-2xl flex items-center gap-2">
        <Settings className="w-6 h-6 text-indigo-500" /> {portal === 'manager' ? 'Manager Preferences' : 'Workstation Preferences'}
      </h1>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-xl space-y-3 text-xs">
        <p><span className="font-bold">Account:</span> {user?.fullName} ({user?.employeeCode})</p>
        <p><span className="font-bold">Role Scope:</span> <span className="capitalize">{user?.role}</span></p>
        <p><span className="font-bold">Assigned Hub:</span> {user?.assignedWarehouse?.name || 'All'}</p>
        <p className="opacity-70">Global system thresholds and security policies are managed exclusively by the System Administrator.</p>
      </div>
    </div>
  );
};
