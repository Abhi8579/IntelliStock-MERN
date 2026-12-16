import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export const StockMovementsPage = ({ portal = 'admin' }) => {
  const isAdmin = portal === 'admin';
  const { data: movements = [], isLoading } = useQuery({
    queryKey: ['stock-movements'],
    queryFn: async () => (await api.get('/inventory/movements?limit=60')).data.data,
  });

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl">Stock Movements Ledger</h1>
        <p className="text-xs opacity-70 mt-1">Immutable record of every stock receipt, reservation, dispatch, transfer, and adjustment.</p>
      </div>

      <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
              <tr>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Warehouse</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Prev → New</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">Performed By</th>
                <th className="px-4 py-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs">
              {isLoading ? (
                <tr><td colSpan={8} className="p-8 text-center opacity-70">Loading movements...</td></tr>
              ) : (
                movements.map((m) => (
                  <tr key={m._id} className="hover:bg-slate-500/5">
                    <td className="px-4 py-3 whitespace-nowrap opacity-75">{formatDateTime(m.createdAt)}</td>
                    <td className="px-4 py-3 font-medium">{m.product?.name} <span className="font-mono opacity-60">({m.product?.sku})</span></td>
                    <td className="px-4 py-3">{m.warehouse?.name}</td>
                    <td className="px-4 py-3 capitalize">{m.movementType.replace(/_/g, ' ')}</td>
                    <td className="px-4 py-3 font-mono">{m.previousQuantity} → {m.newQuantity}</td>
                    <td className={`px-4 py-3 font-mono font-bold ${m.changedQuantity >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {m.changedQuantity >= 0 ? `+${m.changedQuantity}` : m.changedQuantity}
                    </td>
                    <td className="px-4 py-3">{m.performedBy?.fullName}</td>
                    <td className="px-4 py-3 max-w-xs truncate opacity-75">{m.reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
