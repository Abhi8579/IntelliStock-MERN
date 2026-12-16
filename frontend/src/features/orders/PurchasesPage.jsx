import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, PackageCheck, Printer, CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { formatDate, formatINR } from '../../utils/format';

export const PurchasesPage = ({ portal = 'admin' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';

  const [showCreate, setShowCreate] = useState(false);
  const [receivePo, setReceivePo] = useState(null);
  const [receiveItems, setReceiveItems] = useState([]);
  const [payPo, setPayPo] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [printPo, setPrintPo] = useState(null);

  const [poForm, setPoForm] = useState({
    supplier: '',
    warehouse: user?.assignedWarehouse?._id || '',
    notes: '',
    items: [{ product: '', orderedQuantity: 10, unitCost: '' }],
  });

  const { data: poRes, isLoading } = useQuery({
    queryKey: ['purchases'],
    queryFn: async () => (await api.get('/purchases?limit=50')).data,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers-all'],
    queryFn: async () => (await api.get('/partners/suppliers?limit=100')).data.data,
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses-all'],
    queryFn: async () => (await api.get('/warehouses')).data.data,
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products-all'],
    queryFn: async () => (await api.get('/products?limit=100')).data.data,
  });

  const createPO = useMutation({
    mutationFn: (payload) => api.post('/purchases', payload),
    onSuccess: (res) => {
      toast.success(`Purchase Order ${res.data.data.poNumber} created (${res.data.data.status})`);
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      setShowCreate(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to create PO'),
  });

  const receiveMutation = useMutation({
    mutationFn: () =>
      api.post(`/purchases/${receivePo._id}/receive`, {
        items: receiveItems,
        idempotencyKey: `ui-rcv-${receivePo._id}-${Date.now()}`,
      }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      setReceivePo(null);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Receipt failed'),
  });

  const paymentMutation = useMutation({
    mutationFn: () =>
      api.post(`/purchases/${payPo._id}/payments`, {
        amount: Number(payAmount),
        method: 'bank_transfer',
      }),
    onSuccess: () => {
      toast.success('Supplier payment recorded');
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      setPayPo(null);
      setPayAmount('');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Payment failed'),
  });

  const orders = poRes?.data || [];
  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  const openReceive = (po) => {
    setReceivePo(po);
    setReceiveItems(
      po.items.map((it) => ({
        product: it.product?._id || it.product,
        name: it.product?.name || 'Product',
        remaining: it.orderedQuantity - it.receivedQuantity,
        quantity: Math.max(0, it.orderedQuantity - it.receivedQuantity),
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">Purchase Orders</h1>
          <p className="text-xs opacity-70 mt-1">
            Stock increases only when inventory is received. High-value orders route automatically for Admin approval.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Create Purchase Order
        </button>
      </div>

      {/* Printable PO Preview */}
      {printPo && (
        <div className="rounded-2xl bg-white text-slate-900 p-8 border-2 border-indigo-500 space-y-4">
          <div className="flex justify-between items-start border-b pb-4">
            <div>
              <h2 className="font-display font-bold text-xl">IntelliStock Purchase Order Summary</h2>
              <p className="font-mono text-sm font-bold text-indigo-600">{printPo.poNumber}</p>
            </div>
            <div className="no-print flex gap-2">
              <button onClick={() => window.print()} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
                Print Now
              </button>
              <button onClick={() => setPrintPo(null)} className="px-3 py-1.5 rounded-lg border text-xs">
                Close
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 text-xs gap-4">
            <div>
              <p className="font-bold uppercase text-slate-500">Supplier</p>
              <p className="font-semibold text-sm">{printPo.supplier?.companyName}</p>
            </div>
            <div>
              <p className="font-bold uppercase text-slate-500">Destination Warehouse</p>
              <p className="font-semibold text-sm">{printPo.warehouse?.name} ({printPo.warehouse?.code})</p>
            </div>
          </div>
          <table className="w-full text-xs border-t border-b">
            <thead>
              <tr className="text-left border-b">
                <th className="py-2">Product</th>
                <th className="py-2">Ordered</th>
                <th className="py-2">Received</th>
                <th className="py-2">Unit Cost</th>
                <th className="py-2 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody>
              {printPo.items.map((it) => (
                <tr key={it._id} className="border-b">
                  <td className="py-2">{it.product?.name}</td>
                  <td className="py-2">{it.orderedQuantity}</td>
                  <td className="py-2">{it.receivedQuantity}</td>
                  <td className="py-2">{formatINR(it.unitCost)}</td>
                  <td className="py-2 text-right">{formatINR(it.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-right text-sm font-bold">Total: {formatINR(printPo.totalAmount)}</div>
        </div>
      )}

      {/* PO Table */}
      <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
              <tr>
                <th className="px-4 py-3">PO Number</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Warehouse</th>
                <th className="px-4 py-3">Total / Paid</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs">
              {isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center">Loading purchase orders...</td></tr>
              ) : (
                orders.map((po) => (
                  <tr key={po._id} className="hover:bg-slate-500/5">
                    <td className="px-4 py-3 font-mono font-bold">{po.poNumber}</td>
                    <td className="px-4 py-3">{po.supplier?.companyName}</td>
                    <td className="px-4 py-3">{po.warehouse?.name}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{formatINR(po.totalAmount)}</p>
                      <p className="opacity-60">Paid: {formatINR(po.paidAmount)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-indigo-500/15 text-indigo-400">
                        {po.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 opacity-70">{formatDate(po.createdAt)}</td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {['approved', 'ordered', 'partially_received'].includes(po.status) && (
                        <button
                          onClick={() => openReceive(po)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-semibold hover:bg-emerald-500/25"
                        >
                          <PackageCheck className="w-3.5 h-3.5 inline mr-1" /> Receive
                        </button>
                      )}
                      {po.paidAmount < po.totalAmount && po.status !== 'cancelled' && (
                        <button
                          onClick={() => { setPayPo(po); setPayAmount(String(po.totalAmount - po.paidAmount)); }}
                          className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-500 font-semibold"
                        >
                          <CreditCard className="w-3.5 h-3.5 inline mr-1" /> Pay
                        </button>
                      )}
                      <button
                        onClick={() => setPrintPo(po)}
                        className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
                        title="Print Summary"
                      >
                        <Printer className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create PO Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createPO.mutate(poForm);
            }}
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h2 className="font-display font-bold text-lg">Create Purchase Order</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <select
                required
                value={poForm.supplier}
                onChange={(e) => setPoForm({ ...poForm, supplier: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="" className="text-slate-900">Select Supplier</option>
                {suppliers.map((s) => <option key={s._id} value={s._id} className="text-slate-900">{s.companyName}</option>)}
              </select>
              <select
                required
                value={poForm.warehouse}
                onChange={(e) => setPoForm({ ...poForm, warehouse: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              >
                <option value="" className="text-slate-900">Select Warehouse</option>
                {warehouses.map((w) => <option key={w._id} value={w._id} className="text-slate-900">{w.name}</option>)}
              </select>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase opacity-70">Order Items</p>
              {poForm.items.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 text-xs">
                  <select
                    required
                    value={row.product}
                    onChange={(e) => {
                      const prod = products.find((p) => p._id === e.target.value);
                      const next = [...poForm.items];
                      next[idx] = { ...row, product: e.target.value, unitCost: prod?.purchasePrice || 0 };
                      setPoForm({ ...poForm, items: next });
                    }}
                    className="col-span-6 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  >
                    <option value="" className="text-slate-900">Select Product</option>
                    {products.map((p) => <option key={p._id} value={p._id} className="text-slate-900">{p.name}</option>)}
                  </select>
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="Qty"
                    value={row.orderedQuantity}
                    onChange={(e) => {
                      const next = [...poForm.items];
                      next[idx].orderedQuantity = Number(e.target.value);
                      setPoForm({ ...poForm, items: next });
                    }}
                    className="col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    required
                    type="number"
                    min="0"
                    placeholder="Cost"
                    value={row.unitCost}
                    onChange={(e) => {
                      const next = [...poForm.items];
                      next[idx].unitCost = Number(e.target.value);
                      setPoForm({ ...poForm, items: next });
                    }}
                    className="col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => setPoForm({ ...poForm, items: [...poForm.items, { product: '', orderedQuantity: 5, unitCost: 0 }] })}
                className="text-xs text-indigo-500 font-semibold hover:underline"
              >
                + Add Line Item
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={createPO.isPending} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
                {createPO.isPending ? 'Creating...' : 'Submit Purchase Order'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receive Modal */}
      {receivePo && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-6 space-y-4">
            <h3 className="font-display font-bold text-lg">Receive Stock — {receivePo.poNumber}</h3>
            <div className="space-y-3 text-xs">
              {receiveItems.map((it, idx) => (
                <div key={it.product} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{it.name}</p>
                    <p className="opacity-60">Remaining to receive: {it.remaining}</p>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={it.remaining}
                    value={it.quantity}
                    onChange={(e) => {
                      const next = [...receiveItems];
                      next[idx].quantity = Number(e.target.value);
                      setReceiveItems(next);
                    }}
                    className="w-24 px-3 py-1.5 rounded-lg border bg-transparent"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setReceivePo(null)} className="px-4 py-2 rounded-xl border text-xs">Cancel</button>
              <button onClick={() => receiveMutation.mutate()} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">
                Confirm Inventory Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payPo && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-6 space-y-4">
            <h3 className="font-display font-bold text-lg">Record Supplier Payment</h3>
            <p className="text-xs opacity-70">{payPo.poNumber} • Balance: {formatINR(payPo.totalAmount - payPo.paidAmount)}</p>
            <input
              type="number"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setPayPo(null)} className="px-4 py-2 rounded-xl border text-xs">Cancel</button>
              <button onClick={() => paymentMutation.mutate()} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                Save Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
