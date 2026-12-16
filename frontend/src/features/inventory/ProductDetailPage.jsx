import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Warehouse, TrendingUp, History } from 'lucide-react';
import { api } from '../../services/api';
import { BarcodeDisplay } from '../../components/shared/BarcodeDisplay';
import { formatDateTime, formatINR } from '../../utils/format';

export const ProductDetailPage = ({ portal = 'admin' }) => {
  const { id } = useParams();
  const isAdmin = portal === 'admin';

  const { data, isLoading } = useQuery({
    queryKey: ['product', id],
    queryFn: async () => (await api.get(`/products/${id}`)).data.data,
  });

  if (isLoading) return <div className="p-8 text-sm opacity-70">Loading product telemetry...</div>;
  if (!data?.product) return <div className="p-8 text-sm text-rose-500">Product not found</div>;

  const { product, inventory, movements, recentSales, recentPurchases } = data;
  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <Link to={`/${portal}/products`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-500 hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to Products
      </Link>

      <div className={`rounded-2xl p-6 grid md:grid-cols-3 gap-6 items-center ${cardBg}`}>
        <div className="md:col-span-2 space-y-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-indigo-500/15 text-indigo-400">{product.sku}</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs capitalize bg-emerald-500/15 text-emerald-500">{product.status}</span>
          </div>
          <h1 className="font-display font-bold text-2xl">{product.name}</h1>
          <p className="text-xs opacity-75">{product.description}</p>
          <div className="flex flex-wrap gap-6 pt-3 text-sm">
            <div><span className="text-xs opacity-60 block">Category</span><span className="font-semibold">{product.category?.name}</span></div>
            <div><span className="text-xs opacity-60 block">Brand</span><span className="font-semibold">{product.brand?.name}</span></div>
            <div><span className="text-xs opacity-60 block">Purchase Cost</span><span className="font-semibold">{formatINR(product.purchasePrice)}</span></div>
            <div><span className="text-xs opacity-60 block">Selling Price</span><span className="font-semibold text-emerald-500">{formatINR(product.sellingPrice)}</span></div>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800">
          <BarcodeDisplay value={product.barcode} />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className={`rounded-2xl p-5 space-y-3 ${cardBg}`}>
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Warehouse className="w-4 h-4 text-indigo-500" /> Warehouse Stock Breakdown
          </h2>
          <div className="space-y-2">
            {inventory.map((i) => (
              <div key={i._id} className="p-3 rounded-xl border border-slate-200/50 dark:border-white/10 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold">{i.warehouse?.name} ({i.warehouse?.code})</p>
                  <p className="opacity-60">Bin: {i.binLocation || 'General'} • Avg Cost: {formatINR(i.weightedAvgCost)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm">{i.availableStock} avail</p>
                  <p className="opacity-60">Phys {i.physicalStock} • Res {i.reservedStock} • Dmg {i.damagedStock}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`rounded-2xl p-5 space-y-3 ${cardBg}`}>
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" /> Recent Orders
          </h2>
          <div className="space-y-2 text-xs">
            {recentSales.slice(0, 4).map((s) => (
              <div key={s._id} className="flex justify-between p-2.5 rounded-lg bg-slate-500/5">
                <span className="font-mono">{s.orderNumber} ({s.customer?.name})</span>
                <span className="font-semibold">{formatINR(s.totalAmount)}</span>
              </div>
            ))}
            {recentPurchases.slice(0, 4).map((p) => (
              <div key={p._id} className="flex justify-between p-2.5 rounded-lg bg-slate-500/5">
                <span className="font-mono">{p.poNumber} ({p.supplier?.companyName})</span>
                <span className="font-semibold">{formatINR(p.totalAmount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={`rounded-2xl p-5 ${cardBg}`}>
        <h2 className="font-display font-bold text-base flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-purple-500" /> Stock Movement Timeline
        </h2>
        <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
          {movements.map((m) => (
            <div key={m._id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200/40 dark:border-white/10">
              <div>
                <p className="font-semibold capitalize">{m.movementType.replace(/_/g, ' ')} — {m.warehouse?.name}</p>
                <p className="opacity-60">{m.reason || m.referenceNumber} • By {m.performedBy?.fullName}</p>
              </div>
              <div className="text-right">
                <p className={`font-mono font-bold ${m.changedQuantity >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {m.changedQuantity >= 0 ? `+${m.changedQuantity}` : m.changedQuantity}
                </p>
                <p className="opacity-60">{formatDateTime(m.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
