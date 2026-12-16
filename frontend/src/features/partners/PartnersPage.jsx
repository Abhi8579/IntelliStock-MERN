import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatINR } from '../../utils/format';

export const PartnersPage = ({ type = 'suppliers', portal = 'admin' }) => {
  const isSupplier = type === 'suppliers';
  const isAdmin = portal === 'admin';
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [form, setForm] = useState({
    companyName: '',
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    gstin: '',
    customerType: 'retail',
  });

  const { data: listRes, isLoading } = useQuery({
    queryKey: [type, search],
    queryFn: async () => (await api.get(`/partners/${type}`, { params: { search, limit: 50 } })).data,
  });

  const { data: detailData } = useQuery({
    queryKey: [type, 'detail', detailId],
    queryFn: async () => (await api.get(`/partners/${type}/${detailId}`)).data.data,
    enabled: Boolean(detailId),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post(`/partners/${type}`, payload),
    onSuccess: () => {
      toast.success(`${isSupplier ? 'Supplier' : 'Customer'} added`);
      queryClient.invalidateQueries({ queryKey: [type] });
      setShowCreate(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Save failed'),
  });

  const rows = listRes?.data || [];
  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">{isSupplier ? 'Suppliers Directory' : 'Customers Directory'}</h1>
          <p className="text-xs opacity-70 mt-1">
            {isSupplier ? 'Manage vendor profiles, GSTIN, lead times, and payables.' : 'Manage customer accounts, total spending, and pending balances.'}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add {isSupplier ? 'Supplier' : 'Customer'}
        </button>
      </div>

      <div className={`rounded-2xl p-4 ${cardBg}`}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${type}...`}
          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
        />
      </div>

      <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">{isSupplier ? 'Purchased / Payables' : 'Spending / Pending'}</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs">
              {isLoading ? (
                <tr><td colSpan={5} className="p-8 text-center">Loading...</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-500/5">
                    <td className="px-4 py-3 font-mono font-bold">{r.code}</td>
                    <td className="px-4 py-3 font-semibold">{isSupplier ? r.companyName : r.name}</td>
                    <td className="px-4 py-3">
                      <p>{isSupplier ? r.contactPerson : r.companyName}</p>
                      <p className="opacity-60">{r.phone} • {r.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {isSupplier ? (
                        <>
                          <p>Total: {formatINR(r.totalPurchasedAmount)}</p>
                          <p className="text-amber-500">Outstanding: {formatINR(r.outstandingAmount)}</p>
                        </>
                      ) : (
                        <>
                          <p>Total: {formatINR(r.totalSpending)}</p>
                          <p className="text-amber-500">Pending: {formatINR(r.pendingAmount)}</p>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setDetailId(r._id)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-400 font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5 inline mr-1" /> Profile
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-6 space-y-3 text-sm"
          >
            <h3 className="font-display font-bold text-lg">New {isSupplier ? 'Supplier' : 'Customer'}</h3>
            {isSupplier ? (
              <>
                <input required placeholder="Company Name" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
                <input required placeholder="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
              </>
            ) : (
              <input required placeholder="Customer Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            )}
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <input placeholder="GSTIN (optional)" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border text-xs">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">Save</button>
            </div>
          </form>
        </div>
      )}

      {detailId && detailData && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">
                {isSupplier ? detailData.supplier.companyName : detailData.customer.name}
              </h3>
              <button onClick={() => setDetailId(null)} className="text-xs px-3 py-1 rounded-lg border">Close</button>
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-bold uppercase opacity-60">Recent Transactions</p>
              {(isSupplier ? detailData.purchaseOrders : detailData.salesOrders).map((o) => (
                <div key={o._id} className="p-2.5 rounded-xl bg-slate-500/5 flex justify-between">
                  <span className="font-mono">{o.poNumber || o.orderNumber}</span>
                  <span>{formatINR(o.totalAmount)} ({o.status})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
