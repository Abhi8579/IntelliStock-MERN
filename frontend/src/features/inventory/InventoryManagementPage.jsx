import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Sparkles, CheckCircle2, Wrench, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { formatDate, formatINR } from '../../utils/format';

export const InventoryManagementPage = ({ portal = 'admin' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [actionModal, setActionModal] = useState(null); // { type: 'adjust'|'damage'|'verify', item }
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');

  const { data: invRes, isLoading } = useQuery({
    queryKey: ['inventory', search, lowOnly],
    queryFn: async () =>
      (await api.get('/inventory', { params: { search, lowStockOnly: lowOnly || undefined, limit: 50 } })).data,
  });

  const { data: insights } = useQuery({
    queryKey: ['smart-insights'],
    queryFn: async () => (await api.get('/inventory/insights')).data.data,
    enabled: user?.role !== 'employee',
  });

  const submitAction = useMutation({
    mutationFn: async () => {
      const { type, item } = actionModal;
      if (type === 'adjust') {
        return api.post('/inventory/adjust', {
          productId: item.product._id,
          warehouseId: item.warehouse._id,
          quantity: Number(qty),
          reason,
        });
      }
      if (type === 'damage') {
        return api.post('/inventory/damage', {
          productId: item.product._id,
          warehouseId: item.warehouse._id,
          quantity: Number(qty),
          reason,
        });
      }
      return api.post('/inventory/verify', {
        productId: item.product._id,
        warehouseId: item.warehouse._id,
        countedQuantity: Number(qty),
        notes: reason,
      });
    },
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['smart-insights'] });
      setActionModal(null);
      setQty('');
      setReason('');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Operation failed'),
  });

  const generateDraftPO = useMutation({
    mutationFn: (suggestion) =>
      api.post('/purchases', {
        supplier: suggestion.supplier?._id,
        warehouse: suggestion.warehouse._id,
        items: [
          {
            product: suggestion.product._id,
            orderedQuantity: suggestion.suggestedReorderQty,
            unitCost: suggestion.product.purchasePrice,
          },
        ],
        saveAsDraft: true,
        notes: `Smart Reorder Draft (${suggestion.daysRemaining} days of stock remaining)`,
      }),
    onSuccess: (res) => {
      toast.success(`Purchase Order Draft ${res.data.data.poNumber} generated!`);
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not generate PO draft'),
  });

  const items = invRes?.data || [];
  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">Inventory Control & Smart Reorder</h1>
          <p className="text-xs opacity-70 mt-1">
            Available Stock = Physical Stock − Reserved Stock. All mutations are atomic & audit-logged.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Show Low Stock Alerts Only
        </label>
      </div>

      {/* Deterministic Smart Insights Strip */}
      {insights?.reorderSuggestions?.length > 0 && (
        <div className={`rounded-2xl p-5 space-y-3 ${cardBg}`}>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="font-display font-bold text-sm">
              Smart Reorder Suggestions ({insights.reorderSuggestions.length} products below safety threshold)
            </h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {insights.reorderSuggestions.slice(0, 6).map((s) => (
              <div key={`${s.product._id}-${s.warehouse._id}`} className="p-3.5 rounded-xl border border-amber-500/25 bg-amber-500/5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold truncate">{s.product.name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${s.urgency === 'critical' ? 'bg-rose-500 text-white' : 'bg-amber-500 text-white'}`}>
                    {s.daysRemaining}d left
                  </span>
                </div>
                <p className="opacity-75">
                  {s.warehouse.name} • Avail: {s.availableStock} • Suggest: +{s.suggestedReorderQty} ({formatINR(s.estimatedCost)})
                </p>
                {s.supplier && (
                  <button
                    onClick={() => generateDraftPO.mutate(s)}
                    className="w-full py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px]"
                  >
                    Generate PO Draft ({s.supplier.companyName})
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search */}
      <div className={`rounded-2xl p-4 ${cardBg}`}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter inventory by product name, SKU, or barcode..."
          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
        />
      </div>

      {/* Inventory Table */}
      <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Warehouse</th>
                <th className="px-4 py-3">Physical</th>
                <th className="px-4 py-3">Reserved</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Damaged</th>
                <th className="px-4 py-3">Value (WAC)</th>
                <th className="px-4 py-3 text-right">Operations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
              {isLoading ? (
                <tr><td colSpan={8} className="p-8 text-center text-xs opacity-70">Loading inventory...</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-500/5">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{item.product?.name}</p>
                      <p className="font-mono text-xs opacity-60">{item.product?.sku}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{item.warehouse?.name}</td>
                    <td className="px-4 py-3 font-mono">{item.physicalStock}</td>
                    <td className="px-4 py-3 font-mono text-amber-500">{item.reservedStock}</td>
                    <td className="px-4 py-3 font-mono font-bold text-emerald-500">{item.availableStock}</td>
                    <td className="px-4 py-3 font-mono text-rose-500">{item.damagedStock}</td>
                    <td className="px-4 py-3 text-xs">{formatINR(item.stockValue)}</td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => { setActionModal({ type: 'verify', item }); setQty(String(item.physicalStock)); }}
                        className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 text-xs font-medium hover:bg-emerald-500/20"
                        title="Physical Verification"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />Verify
                      </button>
                      <button
                        onClick={() => { setActionModal({ type: 'adjust', item }); setQty('0'); }}
                        className="px-2 py-1 rounded-lg bg-blue-500/10 text-blue-500 text-xs font-medium hover:bg-blue-500/20"
                      >
                        <Wrench className="w-3.5 h-3.5 inline mr-1" />Adjust
                      </button>
                      <button
                        onClick={() => { setActionModal({ type: 'damage', item }); setQty('1'); }}
                        className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-500 text-xs font-medium hover:bg-rose-500/20"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />Damage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expiring Batches */}
      {insights?.expiringBatches?.length > 0 && (
        <div className={`rounded-2xl p-5 ${cardBg}`}>
          <h3 className="font-display font-bold text-sm flex items-center gap-2 mb-3">
            <RefreshCw className="w-4 h-4 text-rose-500" /> Batches Approaching Expiry (Next 30 Days)
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {insights.expiringBatches.map((b) => (
              <div key={b._id} className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/5">
                <p className="font-semibold">{b.product?.name}</p>
                <p className="opacity-70">Batch {b.batchNumber} • {b.quantity} units • {b.warehouse?.name}</p>
                <p className="text-rose-500 font-semibold mt-1">Expires: {formatDate(b.expiryDate)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); submitAction.mutate(); }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-lg capitalize">
              {actionModal.type === 'verify'
                ? 'Physical Stock Verification'
                : actionModal.type === 'damage'
                ? 'Report Damaged Stock'
                : 'Stock Adjustment'}
            </h3>
            <p className="text-xs opacity-75">
              {actionModal.item.product.name} ({actionModal.item.warehouse.name}) — Current Physical: {actionModal.item.physicalStock}
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {actionModal.type === 'verify'
                  ? 'Counted Physical Quantity'
                  : actionModal.type === 'damage'
                  ? 'Damaged Units Count'
                  : 'Quantity Delta (e.g. +10 or -5)'}
              </label>
              <input
                required
                type="number"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason / Notes</label>
              <input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain audit finding or adjustment..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActionModal(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={submitAction.isPending} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
                {submitAction.isPending ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
