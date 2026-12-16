import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Warehouse as WhIcon, History, Settings as SetIcon, Tags } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatDateTime, formatINR } from '../../utils/format';

export const AdminWarehousesPage = () => {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', city: '', state: '', capacityUnits: 15000 });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: async () => (await api.get('/warehouses')).data.data,
  });

  const { data: transfers = [] } = useQuery({
    queryKey: ['transfers'],
    queryFn: async () => (await api.get('/warehouses/transfers/list')).data.data,
  });

  const createWh = useMutation({
    mutationFn: () =>
      api.post('/warehouses', {
        name: form.name,
        location: { address: form.address, city: form.city, state: form.state },
        capacityUnits: Number(form.capacityUnits),
      }),
    onSuccess: () => {
      toast.success('Warehouse created');
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      setShowCreate(false);
    },
  });

  const updateTransfer = useMutation({
    mutationFn: ({ id, nextStatus }) => api.patch(`/warehouses/transfers/${id}/status`, { nextStatus }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['transfers'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Transfer update failed'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl flex items-center gap-2">
            <WhIcon className="w-6 h-6 text-purple-400" /> Multi-Warehouse Hubs & Transfers
          </h1>
          <p className="text-xs text-slate-400 mt-1">Manage warehouse hubs, capacity utilization, and inter-warehouse stock transfers.</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> New Warehouse
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {warehouses.map((w) => (
          <div key={w._id} className="glass-admin rounded-2xl p-5 space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <span className="font-mono text-xs text-purple-300">{w.code}</span>
                <h3 className="font-display font-bold text-lg">{w.name}</h3>
                <p className="text-xs opacity-70">{w.location?.city}, {w.location?.state}</p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] uppercase bg-emerald-500/20 text-emerald-400">{w.status}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-2">
              <div className="p-2.5 rounded-xl bg-white/5"><p className="opacity-60">Stock Value</p><p className="font-bold">{formatINR(w.stats?.totalStockValue)}</p></div>
              <div className="p-2.5 rounded-xl bg-white/5"><p className="opacity-60">Manager</p><p className="font-bold truncate">{w.manager?.fullName || 'Unassigned'}</p></div>
            </div>
          </div>
        ))}
      </div>

      <div className="glass-admin rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-base">Inter-Warehouse Stock Transfers</h2>
        <div className="space-y-2 text-xs">
          {transfers.map((t) => (
            <div key={t._id} className="p-3.5 rounded-xl bg-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-mono font-bold text-indigo-300">{t.transferNumber}</span>
                <span className="ml-2">{t.sourceWarehouse?.name} → {t.destinationWarehouse?.name}</span>
                <p className="opacity-60 mt-0.5 capitalize">Status: {t.status.replace('_', ' ')} • {t.items.length} SKU(s)</p>
              </div>
              {t.status === 'requested' && (
                <button onClick={() => updateTransfer.mutate({ id: t._id, nextStatus: 'approved' })} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
                  Approve Transfer
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={(e) => { e.preventDefault(); createWh.mutate(); }} className="w-full max-w-md rounded-2xl bg-slate-900 border border-purple-500/30 p-6 space-y-3 text-xs text-white">
            <h3 className="font-display font-bold text-lg">Create Warehouse</h3>
            <input required placeholder="Warehouse Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            <input required placeholder="Street Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
              <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border border-white/15">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 font-semibold">Create</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const AdminTaxonomyPage = () => {
  const queryClient = useQueryClient();
  const [catName, setCatName] = useState('');
  const [brandName, setBrandName] = useState('');

  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: async () => (await api.get('/products/categories')).data.data });
  const { data: brands = [] } = useQuery({ queryKey: ['brands'], queryFn: async () => (await api.get('/products/brands')).data.data });

  const addCat = useMutation({
    mutationFn: () => api.post('/products/categories', { name: catName }),
    onSuccess: () => { setCatName(''); queryClient.invalidateQueries({ queryKey: ['categories'] }); toast.success('Category added'); },
  });
  const addBrand = useMutation({
    mutationFn: () => api.post('/products/brands', { name: brandName }),
    onSuccess: () => { setBrandName(''); queryClient.invalidateQueries({ queryKey: ['brands'] }); toast.success('Brand added'); },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display font-bold text-2xl flex items-center gap-2"><Tags className="w-6 h-6 text-purple-400" /> Categories & Brands</h1>
      <div className="grid md:grid-cols-2 gap-6">
        <div className="glass-admin rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-base">Categories</h2>
          <form onSubmit={(e) => { e.preventDefault(); addCat.mutate(); }} className="flex gap-2 text-xs">
            <input required placeholder="New Category Name" value={catName} onChange={(e) => setCatName(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            <button className="px-4 py-2 rounded-xl bg-purple-600 font-semibold">Add</button>
          </form>
          <div className="space-y-1.5 text-xs">
            {categories.map((c) => <div key={c._id} className="p-2.5 rounded-xl bg-white/5">{c.name}</div>)}
          </div>
        </div>
        <div className="glass-admin rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-base">Brands</h2>
          <form onSubmit={(e) => { e.preventDefault(); addBrand.mutate(); }} className="flex gap-2 text-xs">
            <input required placeholder="New Brand Name" value={brandName} onChange={(e) => setBrandName(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            <button className="px-4 py-2 rounded-xl bg-indigo-600 font-semibold">Add</button>
          </form>
          <div className="space-y-1.5 text-xs">
            {brands.map((b) => <div key={b._id} className="p-2.5 rounded-xl bg-white/5">{b.name}</div>)}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminAuditLogsPage = () => {
  const [search, setSearch] = useState('');
  const { data: logs = [] } = useQuery({
    queryKey: ['activity-logs', search],
    queryFn: async () => (await api.get('/comm/activity-logs', { params: { search, limit: 60 } })).data.data,
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display font-bold text-2xl flex items-center gap-2"><History className="w-6 h-6 text-purple-400" /> Audit Trail & Activity Logs</h1>
      <div className="glass-admin rounded-2xl p-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search audit logs..." className="w-full px-3.5 py-2 rounded-xl border border-white/15 bg-transparent text-sm" />
      </div>
      <div className="glass-admin rounded-2xl overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="uppercase border-b border-white/10 text-slate-400">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {logs.map((l) => (
              <tr key={l._id}>
                <td className="px-4 py-3 opacity-70">{formatDateTime(l.createdAt)}</td>
                <td className="px-4 py-3">{l.userName} <span className="uppercase text-[10px] text-purple-300">({l.role})</span></td>
                <td className="px-4 py-3 font-mono text-indigo-300">{l.action}</td>
                <td className="px-4 py-3">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminSettingsPage = () => {
  const queryClient = useQueryClient();
  const { data: settings = [] } = useQuery({ queryKey: ['settings'], queryFn: async () => (await api.get('/comm/settings')).data.data });
  const { data: setupStatus } = useQuery({ queryKey: ['setup-status'], queryFn: async () => (await api.get('/auth/setup-status')).data.data });
  const [poThreshold, setPoThreshold] = useState('50000');

  const saveSetting = useMutation({
    mutationFn: (payload) => api.put('/comm/settings', payload),
    onSuccess: () => { toast.success('System setting updated'); queryClient.invalidateQueries({ queryKey: ['settings'] }); },
  });

  const toggleAdminLock = useMutation({
    mutationFn: (locked) => api.post('/auth/lock-admin-setup', { locked }),
    onSuccess: (_res, locked) => {
      toast.success(locked ? 'Public Admin registration locked' : 'Public Admin registration unlocked');
      queryClient.invalidateQueries({ queryKey: ['setup-status'] });
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed'),
  });

  const isLocked = Boolean(setupStatus?.isLocked);

  return (
    <div className="space-y-6">
      <h1 className="font-display font-bold text-2xl flex items-center gap-2"><SetIcon className="w-6 h-6 text-purple-400" /> System Governance Settings</h1>
      <div className="glass-admin rounded-2xl p-6 space-y-5 max-w-2xl text-xs">
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-sm">
              Public Admin Registration:{' '}
              <span className={isLocked ? 'text-emerald-400' : 'text-amber-300'}>
                {isLocked ? 'Locked' : 'Unlocked'}
              </span>
            </p>
            <p className="text-slate-400 mt-0.5">
              {isLocked
                ? 'Nobody can register as Admin on /register. Only existing Admins can create Managers/Employees.'
                : 'Anyone visiting /register can currently register an Admin account. Lock it once setup is done.'}
            </p>
          </div>
          <button
            type="button"
            disabled={toggleAdminLock.isPending}
            onClick={() => toggleAdminLock.mutate(!isLocked)}
            className={`shrink-0 px-4 py-2 rounded-xl font-semibold ${
              isLocked ? 'bg-white/10 hover:bg-white/15 text-slate-200' : 'bg-purple-600 hover:bg-purple-500 text-white'
            }`}
          >
            {isLocked ? 'Unlock Registration' : 'Lock Admin Registration'}
          </button>
        </div>

        <div className="flex items-end gap-3">
          <div className="flex-1">
            <label className="block font-semibold mb-1">High-Value PO Approval Threshold (INR)</label>
            <input type="number" value={poThreshold} onChange={(e) => setPoThreshold(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
          </div>
          <button onClick={() => saveSetting.mutate({ key: 'highValuePoThreshold', value: Number(poThreshold), category: 'procurement' })} className="px-4 py-2 rounded-xl bg-purple-600 font-semibold">
            Save Threshold
          </button>
        </div>
        <div className="border-t border-white/10 pt-4 space-y-2">
          <p className="font-bold uppercase opacity-70">Active Configuration</p>
          {settings.map((s) => (
            <div key={s._id} className="flex justify-between p-2.5 rounded-xl bg-white/5">
              <span className="font-mono">{s.key}</span>
              <span className="font-semibold text-purple-300">{String(s.value)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
