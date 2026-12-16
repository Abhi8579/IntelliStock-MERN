import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShoppingCart, ScanBarcode, CheckCircle2, XCircle, RotateCcw, Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { formatDateTime, formatINR } from '../../utils/format';

export const SalesPOSPage = ({ portal = 'manager' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';

  const [tab, setTab] = useState('pos'); // 'pos' | 'orders'
  const [barcodeInput, setBarcodeInput] = useState('');
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState(user?.assignedWarehouse?._id || '');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [paidAmount, setPaidAmount] = useState('');
  const [fulfillImmediately, setFulfillImmediately] = useState(true);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [returnOrder, setReturnOrder] = useState(null);
  const [returnReason, setReturnReason] = useState('Customer return');

  const { data: ordersRes } = useQuery({
    queryKey: ['sales-orders'],
    queryFn: async () => (await api.get('/sales?limit=50')).data,
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products-pos'],
    queryFn: async () => (await api.get('/products?limit=100')).data.data,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers-pos'],
    queryFn: async () => (await api.get('/partners/customers?limit=100')).data.data,
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses-pos'],
    queryFn: async () => (await api.get('/warehouses')).data.data,
  });

  const addToCart = (product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product === product._id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx].quantity += 1;
        return next;
      }
      return [
        ...prev,
        {
          product: product._id,
          name: product.name,
          sku: product.sku,
          unitPrice: product.sellingPrice,
          taxRate: product.taxRate || 18,
          discountPercent: 0,
          quantity: 1,
        },
      ];
    });
  };

  const handleBarcodeAdd = async (e) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    try {
      const res = await api.get(`/products/barcode/${encodeURIComponent(barcodeInput.trim())}`);
      addToCart(res.data.data.product);
      setBarcodeInput('');
      toast.success(`Added ${res.data.data.product.name}`);
    } catch {
      toast.error('Product not found for barcode/SKU');
    }
  };

  const subtotal = cart.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const discountTotal = cart.reduce((s, i) => s + (i.quantity * i.unitPrice * i.discountPercent) / 100, 0);
  const taxTotal = cart.reduce(
    (s, i) => s + ((i.quantity * i.unitPrice - (i.quantity * i.unitPrice * i.discountPercent) / 100) * i.taxRate) / 100,
    0
  );
  const grandTotal = subtotal - discountTotal + taxTotal;

  const createSale = useMutation({
    mutationFn: () =>
      api.post('/sales', {
        customer: customerId,
        warehouse: warehouseId,
        items: cart,
        paymentMethod,
        paidAmount: paidAmount === '' ? Math.round(grandTotal * 100) / 100 : Number(paidAmount),
        fulfillImmediately,
        idempotencyKey: `pos-${Date.now()}`,
      }),
    onSuccess: (res) => {
      toast.success(`Order ${res.data.data.orderNumber} created!`);
      queryClient.invalidateQueries({ queryKey: ['sales-orders'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      setCart([]);
      setPaidAmount('');
      setTab('orders');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Sales order failed'),
  });

  const fulfillOrder = useMutation({
    mutationFn: (id) => api.post(`/sales/${id}/fulfill`),
    onSuccess: () => {
      toast.success('Order fulfilled and stock deducted');
      queryClient.invalidateQueries({ queryKey: ['sales-orders'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Fulfillment failed'),
  });

  const cancelOrder = useMutation({
    mutationFn: (id) => api.post(`/sales/${id}/cancel`, { reason: 'Cancelled from workspace' }),
    onSuccess: () => {
      toast.success('Order cancelled and reserved stock released');
      queryClient.invalidateQueries({ queryKey: ['sales-orders'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Cancellation failed'),
  });

  const processReturn = useMutation({
    mutationFn: () =>
      api.post(`/sales/${returnOrder._id}/returns`, {
        items: returnOrder.items.map((it) => ({
          product: it.product?._id || it.product,
          quantity: it.quantity,
          condition: 'saleable',
        })),
        reason: returnReason,
      }),
    onSuccess: () => {
      toast.success('Sales return processed and inventory restocked');
      queryClient.invalidateQueries({ queryKey: ['sales-orders'] });
      setReturnOrder(null);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Return failed'),
  });

  const orders = ordersRes?.data || [];
  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">Sales & POS Billing</h1>
          <p className="text-xs opacity-70 mt-1">
            Atomic stock reservation & deduction, customer billing, printable invoices, and returns.
          </p>
        </div>
        <div className="flex rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden text-xs font-semibold">
          <button onClick={() => setTab('pos')} className={`px-4 py-2 ${tab === 'pos' ? 'bg-indigo-600 text-white' : ''}`}>
            POS Terminal
          </button>
          <button onClick={() => setTab('orders')} className={`px-4 py-2 ${tab === 'orders' ? 'bg-indigo-600 text-white' : ''}`}>
            Orders ({orders.length})
          </button>
        </div>
      </div>

      {/* Printable Invoice */}
      {invoiceOrder && (
        <div className="rounded-2xl bg-white text-slate-900 p-8 border-2 border-indigo-500 space-y-4">
          <div className="flex justify-between items-start border-b pb-4">
            <div>
              <h2 className="font-display font-bold text-2xl">TAX INVOICE</h2>
              <p className="font-mono text-sm text-indigo-600 font-bold">{invoiceOrder.invoiceNumber || invoiceOrder.orderNumber}</p>
              <p className="text-xs text-slate-500">{formatDateTime(invoiceOrder.createdAt)}</p>
            </div>
            <div className="no-print flex gap-2">
              <button onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
                Print Invoice
              </button>
              <button onClick={() => setInvoiceOrder(null)} className="px-3 py-2 rounded-xl border text-xs">
                Close
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 text-xs gap-4">
            <div>
              <p className="font-bold text-slate-500 uppercase">Billed To</p>
              <p className="font-semibold text-sm">{invoiceOrder.customer?.name}</p>
              <p>{invoiceOrder.customer?.phone}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-slate-500 uppercase">Dispatched From</p>
              <p className="font-semibold text-sm">{invoiceOrder.warehouse?.name}</p>
              <p className="uppercase">Payment: {invoiceOrder.paymentMethod} ({invoiceOrder.paymentStatus})</p>
            </div>
          </div>
          <table className="w-full text-xs border-t border-b">
            <thead>
              <tr className="text-left border-b">
                <th className="py-2">Product</th>
                <th className="py-2">Qty</th>
                <th className="py-2">Unit Price</th>
                <th className="py-2">Tax</th>
                <th className="py-2 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody>
              {invoiceOrder.items.map((it) => (
                <tr key={it._id} className="border-b">
                  <td className="py-2">{it.product?.name}</td>
                  <td className="py-2">{it.quantity}</td>
                  <td className="py-2">{formatINR(it.unitPrice)}</td>
                  <td className="py-2">{it.taxRate}%</td>
                  <td className="py-2 text-right">{formatINR(it.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-right space-y-1 text-xs">
            <p>Subtotal: {formatINR(invoiceOrder.subtotal)}</p>
            <p>Discount: -{formatINR(invoiceOrder.discountAmount)}</p>
            <p>GST/Tax: {formatINR(invoiceOrder.taxAmount)}</p>
            <p className="text-base font-bold">Grand Total: {formatINR(invoiceOrder.totalAmount)}</p>
          </div>
        </div>
      )}

      {tab === 'pos' ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className={`lg:col-span-7 rounded-2xl p-5 space-y-4 ${cardBg}`}>
            <form onSubmit={handleBarcodeAdd} className="flex gap-2">
              <div className="relative flex-1">
                <ScanBarcode className="w-4 h-4 absolute left-3 top-2.5 opacity-50" />
                <input
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan barcode or enter SKU and press Enter..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
                Add
              </button>
            </form>

            <div className="grid sm:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {products.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className="p-3.5 rounded-xl border border-slate-200/60 dark:border-white/10 hover:border-indigo-500 text-left transition flex flex-col justify-between"
                >
                  <div>
                    <p className="font-semibold text-sm line-clamp-1">{p.name}</p>
                    <p className="font-mono text-[11px] opacity-60">{p.sku}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-500">{formatINR(p.sellingPrice)}</span>
                    <span className="opacity-70">{p.totalAvailable} {p.unit} avail</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className={`lg:col-span-5 rounded-2xl p-5 flex flex-col justify-between space-y-4 ${cardBg}`}>
            <div className="space-y-4">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-indigo-500" /> Billing Cart ({cart.length})
              </h2>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value="" className="text-slate-900">Select Customer *</option>
                  {customers.map((c) => <option key={c._id} value={c._id} className="text-slate-900">{c.name}</option>)}
                </select>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value="" className="text-slate-900">Warehouse *</option>
                  {warehouses.map((w) => <option key={w._id} value={w._id} className="text-slate-900">{w.name}</option>)}
                </select>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto">
                {cart.length === 0 ? (
                  <p className="text-xs opacity-60 py-6 text-center">Click products or scan barcodes to build an order.</p>
                ) : (
                  cart.map((item, idx) => (
                    <div key={item.product} className="p-2.5 rounded-xl bg-slate-500/5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{item.name}</p>
                        <p className="opacity-60">{formatINR(item.unitPrice)} + {item.taxRate}% tax</p>
                      </div>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => {
                          const next = [...cart];
                          next[idx].quantity = Math.max(1, Number(e.target.value));
                          setCart(next);
                        }}
                        className="w-14 px-2 py-1 rounded-lg border bg-transparent text-center"
                      />
                      <button
                        onClick={() => setCart(cart.filter((_, i) => i !== idx))}
                        className="text-rose-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-200/40 dark:border-white/10 pt-4 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(subtotal)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatINR(taxTotal)}</span></div>
              <div className="flex justify-between font-bold text-base"><span>Grand Total</span><span>{formatINR(grandTotal)}</span></div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                >
                  <option value="upi" className="text-slate-900">UPI</option>
                  <option value="cash" className="text-slate-900">Cash</option>
                  <option value="card" className="text-slate-900">Card</option>
                  <option value="bank_transfer" className="text-slate-900">Bank Transfer</option>
                  <option value="credit" className="text-slate-900">Credit (Pay Later)</option>
                </select>
                <input
                  type="number"
                  placeholder={`Paid (${Math.round(grandTotal)})`}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fulfillImmediately}
                  onChange={(e) => setFulfillImmediately(e.target.checked)}
                />
                <span>Fulfill & deduct stock immediately (uncheck to reserve for dispatch)</span>
              </label>

              <button
                disabled={cart.length === 0 || !customerId || !warehouseId || createSale.isPending}
                onClick={() => createSale.mutate()}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm disabled:opacity-50"
              >
                {createSale.isPending ? 'Processing...' : 'Complete Sales Order'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Warehouse</th>
                  <th className="px-4 py-3">Amount / Paid</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs">
                {orders.map((so) => (
                  <tr key={so._id} className="hover:bg-slate-500/5">
                    <td className="px-4 py-3 font-mono font-bold">{so.orderNumber}</td>
                    <td className="px-4 py-3">{so.customer?.name}</td>
                    <td className="px-4 py-3">{so.warehouse?.name}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{formatINR(so.totalAmount)}</p>
                      <p className="opacity-60 capitalize">{so.paymentStatus} ({so.paymentMethod})</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-blue-500/15 text-blue-400">
                        {so.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {['confirmed', 'processing'].includes(so.status) && (
                        <>
                          <button
                            onClick={() => fulfillOrder.mutate(so._id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Fulfill
                          </button>
                          <button
                            onClick={() => cancelOrder.mutate(so._id)}
                            className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-500 font-semibold"
                          >
                            <XCircle className="w-3.5 h-3.5 inline mr-1" /> Cancel
                          </button>
                        </>
                      )}
                      {so.status === 'fulfilled' && (
                        <button
                          onClick={() => setReturnOrder(so)}
                          className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-500 font-semibold"
                        >
                          <RotateCcw className="w-3.5 h-3.5 inline mr-1" /> Return
                        </button>
                      )}
                      <button
                        onClick={() => setInvoiceOrder(so)}
                        className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
                      >
                        <Printer className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {returnOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-6 space-y-4">
            <h3 className="font-display font-bold text-lg">Process Sales Return — {returnOrder.orderNumber}</h3>
            <input
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="Return reason"
              className="w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setReturnOrder(null)} className="px-4 py-2 rounded-xl border text-xs">Cancel</button>
              <button onClick={() => processReturn.mutate()} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold">
                Confirm Return & Restock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
