import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Search, Package, ShoppingCart, ClipboardList, X } from 'lucide-react';
import { api } from '../../services/api';
import { setCommandPaletteOpen } from '../../store/uiSlice';
import { formatINR } from '../../utils/format';

export const CommandPalette = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const open = useSelector((s) => s.ui.commandPaletteOpen);
  const user = useSelector((s) => s.auth.user);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch(setCommandPaletteOpen(!open));
      } else if (e.key === 'Escape' && open) {
        dispatch(setCommandPaletteOpen(false));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dispatch]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/comm/search?q=${encodeURIComponent(query)}`);
        setResults(res.data.data);
      } catch {
        setResults(null);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open || !user) return null;

  const base = `/${user.role}`;
  const go = (path) => {
    dispatch(setCommandPaletteOpen(false));
    setQuery('');
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start justify-center pt-20 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, SKUs, orders, tasks... (Esc to close)"
            className="w-full bg-transparent outline-none text-sm"
          />
          <button onClick={() => dispatch(setCommandPaletteOpen(false))} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-3 text-sm">
          {!results && (
            <div className="text-slate-500 text-xs px-2 py-4">
              Quick jump: Type to search across your authorized IntelliStock records, or press Ctrl+K anytime.
            </div>
          )}

          {results?.products?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400 px-2 mb-1">Products</p>
              {results.products.map((p) => (
                <button
                  key={p._id}
                  onClick={() => go(`${base}/products/${p._id}`)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <span className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-indigo-500" />
                    <span>{p.name}</span>
                    <span className="text-xs font-mono text-slate-400">{p.sku}</span>
                  </span>
                  <span className="text-xs font-medium">{formatINR(p.sellingPrice)}</span>
                </button>
              ))}
            </div>
          )}

          {results?.orders?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400 px-2 mb-1">Sales Orders</p>
              {results.orders.map((o) => (
                <button
                  key={o._id}
                  onClick={() => go(`${base}/sales`)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <span className="flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4 text-blue-500" />
                    <span className="font-mono">{o.orderNumber}</span>
                  </span>
                  <span className="text-xs capitalize">{o.status} • {formatINR(o.totalAmount)}</span>
                </button>
              ))}
            </div>
          )}

          {results?.tasks?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400 px-2 mb-1">Tasks</p>
              {results.tasks.map((t) => (
                <button
                  key={t._id}
                  onClick={() => go(`${base}/tasks`)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <span className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-emerald-500" />
                    <span>{t.title}</span>
                  </span>
                  <span className="text-xs font-mono text-slate-400">{t.taskCode}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
