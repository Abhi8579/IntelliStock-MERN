import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Plus, Search, Download, Upload, Eye, Archive, Package } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatINR } from '../../utils/format';

export const ProductsPage = ({ portal = 'admin' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    category: '',
    brand: '',
    unit: 'pcs',
    purchasePrice: '',
    sellingPrice: '',
    taxRate: 18,
    minStockThreshold: 10,
    reorderQuantity: 25,
    initialStock: 0,
    preferredSupplier: '',
    defaultWarehouse: user?.assignedWarehouse?._id || '',
  });

  const { data: prodRes, isLoading } = useQuery({
    queryKey: ['products', search, category, stockFilter, page],
    queryFn: async () =>
      (
        await api.get('/products', {
          params: { search, category, stockFilter, page, limit: 15 },
        })
      ).data,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/products/categories')).data.data,
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: async () => (await api.get('/products/brands')).data.data,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers-mini'],
    queryFn: async () => (await api.get('/partners/suppliers?limit=50')).data.data,
    enabled: user?.role !== 'employee',
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses-mini'],
    queryFn: async () => (await api.get('/warehouses')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/products', payload),
    onSuccess: () => {
      toast.success('Product created successfully');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setShowCreate(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to create product'),
  });

  const archiveMutation = useMutation({
    mutationFn: (id) => api.delete(`/products/${id}`),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed'),
  });

  const handleCSVUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/products/import/csv', fd);
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      toast.error(err.response?.data?.message || 'CSV import failed');
    }
  };

  const handleExportCSV = async () => {
    try {
      const res = await api.get('/products/export/csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'intellistock-products.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    }
  };

  const products = prodRes?.data || [];
  const meta = prodRes?.meta || { page: 1, pages: 1, total: 0 };

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl">Product Catalog</h1>
          <p className="text-xs opacity-70 mt-1">Manage SKUs, barcodes, pricing, thresholds, and multi-warehouse availability.</p>
        </div>
        {user?.role !== 'employee' && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Import CSV
              <input type="file" accept=".csv" onChange={handleCSVUpload} className="hidden" />
            </label>
            <button
              onClick={handleExportCSV}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className={`rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 ${cardBg}`}>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-50" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, SKU, barcode..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
        >
          <option value="" className="text-slate-900">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id} className="text-slate-900">{c.name}</option>
          ))}
        </select>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
        >
          <option value="" className="text-slate-900">All Stock Levels</option>
          <option value="low" className="text-slate-900">Low Stock Only</option>
          <option value="out" className="text-slate-900">Out of Stock Only</option>
        </select>
      </div>

      {/* Table */}
      <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU / Barcode</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Purchase / Selling</th>
                <th className="px-4 py-3">Available Stock</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-xs opacity-70">Loading products...</td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center">
                    <Package className="w-8 h-8 mx-auto opacity-30 mb-2" />
                    <p className="text-sm font-medium">No products found</p>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const isOut = p.totalAvailable <= 0;
                  const isLow = !isOut && p.totalAvailable <= p.minStockThreshold;
                  return (
                    <tr key={p._id} className="hover:bg-slate-500/5">
                      <td className="px-4 py-3">
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-xs opacity-60">{p.brand?.name} • {p.unit}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        <p>{p.sku}</p>
                        <p className="opacity-60">{p.barcode}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">{p.category?.name}</td>
                      <td className="px-4 py-3 text-xs">
                        <p className="opacity-70">Cost: {formatINR(p.purchasePrice)}</p>
                        <p className="font-semibold">Sell: {formatINR(p.sellingPrice)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            isOut
                              ? 'bg-rose-500/15 text-rose-500'
                              : isLow
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-emerald-500/15 text-emerald-500'
                          }`}
                        >
                          {p.totalAvailable} {p.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <Link
                          to={`/${portal}/products/${p._id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/10 text-indigo-500 text-xs font-medium hover:bg-indigo-500/20"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </Link>
                        {user?.role !== 'employee' && (
                          <button
                            onClick={() => archiveMutation.mutate(p._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-500 text-xs font-medium hover:bg-rose-500/20"
                          >
                            <Archive className="w-3.5 h-3.5" /> {portal === 'manager' ? 'Req Archive' : 'Archive'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-xs">
          <span>Showing page {meta.page} of {meta.pages || 1} ({meta.total} products)</span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              disabled={page >= (meta.pages || 1)}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h2 className="font-display font-bold text-lg">Add New Product</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <input
                required
                placeholder="Product Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <select
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="" className="text-slate-900">Select Category</option>
                {categories.map((c) => <option key={c._id} value={c._id} className="text-slate-900">{c.name}</option>)}
              </select>
              <select
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="" className="text-slate-900">Select Brand</option>
                {brands.map((b) => <option key={b._id} value={b._id} className="text-slate-900">{b.name}</option>)}
              </select>
              <input
                required
                type="number"
                min="0"
                placeholder="Purchase Price (INR)"
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                required
                type="number"
                min="0"
                placeholder="Selling Price (INR)"
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                type="number"
                min="0"
                placeholder="Min Stock Threshold"
                value={form.minStockThreshold}
                onChange={(e) => setForm({ ...form, minStockThreshold: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <input
                type="number"
                min="0"
                placeholder="Opening Stock"
                value={form.initialStock}
                onChange={(e) => setForm({ ...form, initialStock: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
              <select
                value={form.defaultWarehouse}
                onChange={(e) => setForm({ ...form, defaultWarehouse: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="" className="text-slate-900">Select Warehouse</option>
                {warehouses.map((w) => <option key={w._id} value={w._id} className="text-slate-900">{w.name}</option>)}
              </select>
              <select
                value={form.preferredSupplier}
                onChange={(e) => setForm({ ...form, preferredSupplier: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="" className="text-slate-900">Preferred Supplier</option>
                {suppliers.map((s) => <option key={s._id} value={s._id} className="text-slate-900">{s.companyName}</option>)}
              </select>
              <textarea
                rows={2}
                placeholder="Description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
                {createMutation.isPending ? 'Saving...' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
