import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ScanBarcode, PackageCheck, ArrowUpFromLine, AlertTriangle, ClipboardCheck, Award, History, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { BarcodeDisplay } from '../../components/shared/BarcodeDisplay';
import { formatDate, formatDateTime, formatINR } from '../../utils/format';

export const BarcodeScannerPage = () => {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);

  const lookup = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    try {
      const res = await api.get(`/products/barcode/${encodeURIComponent(code.trim())}`);
      setResult(res.data.data);
      toast.success(`Found ${res.data.data.product.name}`);
    } catch {
      setResult(null);
      toast.error('No matching product for this barcode or SKU');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <ScanBarcode className="w-6 h-6 text-emerald-600" /> Barcode Scanner & Lookup
        </h1>
        <p className="text-xs opacity-70 mt-1">Scan with a USB/Bluetooth barcode scanner or enter SKU/EAN-13 code manually.</p>
      </div>

      <form onSubmit={lookup} className="bg-white dark:bg-slate-900 border rounded-2xl p-5 flex gap-3">
        <input
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Scan barcode or type SKU (e.g. IS-ELE-1001)..."
          className="flex-1 px-4 py-2.5 rounded-xl border bg-transparent text-sm"
        />
        <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold">
          Lookup Product
        </button>
      </form>

      {result && (
        <div className="bg-white dark:bg-slate-900 border rounded-2xl p-6 grid md:grid-cols-2 gap-6 items-center">
          <div className="space-y-2 text-xs">
            <span className="font-mono text-emerald-600 font-bold">{result.product.sku}</span>
            <h2 className="font-display font-bold text-xl">{result.product.name}</h2>
            <p className="opacity-70">{result.product.category?.name} • {result.product.brand?.name}</p>
            <p className="font-semibold text-sm">Unit Price: {formatINR(result.product.sellingPrice)}</p>
            <div className="pt-2 space-y-1.5">
              {result.inventory.map((i) => (
                <div key={i._id} className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 flex justify-between">
                  <span>{i.warehouse?.name}</span>
                  <span className="font-mono font-bold">{i.availableStock} {result.product.unit} available</span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-center p-4 rounded-xl border">
            <BarcodeDisplay value={result.product.barcode} />
          </div>
        </div>
      )}
    </div>
  );
};

export const EmployeeStockActionPage = ({ mode = 'entry' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const whId = user?.assignedWarehouse?._id || '';

  const { data: purchaseOrders = [] } = useQuery({
    queryKey: ['emp-pos'],
    queryFn: async () => (await api.get('/purchases?limit=30')).data.data,
    enabled: mode === 'entry',
  });

  const { data: salesOrders = [] } = useQuery({
    queryKey: ['emp-sos'],
    queryFn: async () => (await api.get('/sales?limit=30')).data.data,
    enabled: mode === 'dispatch',
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ['emp-inv'],
    queryFn: async () => (await api.get('/inventory?limit=50')).data.data,
    enabled: mode === 'verify' || mode === 'damage',
  });

  const [selectedProd, setSelectedProd] = useState('');
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState('');

  const receivePO = useMutation({
    mutationFn: (po) =>
      api.post(`/purchases/${po._id}/receive`, {
        items: po.items.map((it) => ({
          product: it.product?._id || it.product,
          quantity: Math.max(0, it.orderedQuantity - it.receivedQuantity),
        })),
        idempotencyKey: `emp-rcv-${po._id}-${Date.now()}`,
      }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['emp-pos'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Receipt failed'),
  });

  const fulfillSO = useMutation({
    mutationFn: (id) => api.post(`/sales/${id}/fulfill`),
    onSuccess: () => {
      toast.success('Order dispatched & fulfilled');
      queryClient.invalidateQueries({ queryKey: ['emp-sos'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Dispatch failed'),
  });

  const submitVerifyOrDamage = useMutation({
    mutationFn: () =>
      mode === 'damage'
        ? api.post('/inventory/damage', { productId: selectedProd, warehouseId: whId, quantity: Number(qty), reason })
        : api.post('/inventory/verify', { productId: selectedProd, warehouseId: whId, countedQuantity: Number(qty), notes: reason }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['emp-inv'] });
      setReason('');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed'),
  });

  if (mode === 'entry') {
    const receivable = purchaseOrders.filter((p) => ['approved', 'ordered', 'partially_received'].includes(p.status));
    return (
      <div className="space-y-6">
        <h1 className="font-display font-bold text-2xl flex items-center gap-2"><PackageCheck className="w-6 h-6 text-emerald-600" /> Authorized Stock Entry (Inbound POs)</h1>
        <div className="space-y-3">
          {receivable.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border text-xs opacity-70">No approved inbound purchase orders awaiting receipt.</div>
          ) : (
            receivable.map((po) => (
              <div key={po._id} className="bg-white dark:bg-slate-900 border rounded-2xl p-5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-emerald-600">{po.poNumber}</span>
                  <p className="font-semibold text-sm mt-0.5">{po.supplier?.companyName}</p>
                  <p className="opacity-65">{po.items.length} line item(s) • {po.status}</p>
                </div>
                <button onClick={() => receivePO.mutate(po)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">
                  Confirm Full Receipt
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (mode === 'dispatch') {
    const dispatchable = salesOrders.filter((s) => ['confirmed', 'processing'].includes(s.status));
    return (
      <div className="space-y-6">
        <h1 className="font-display font-bold text-2xl flex items-center gap-2"><ArrowUpFromLine className="w-6 h-6 text-teal-600" /> Authorized Stock Dispatch</h1>
        <div className="space-y-3">
          {dispatchable.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border text-xs opacity-70">No confirmed sales orders awaiting dispatch.</div>
          ) : (
            dispatchable.map((so) => (
              <div key={so._id} className="bg-white dark:bg-slate-900 border rounded-2xl p-5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-teal-600">{so.orderNumber}</span>
                  <p className="font-semibold text-sm mt-0.5">{so.customer?.name}</p>
                  <p className="opacity-65">{so.items.length} item(s) reserved • {so.status}</p>
                </div>
                <button onClick={() => fulfillSO.mutate(so._id)} className="px-4 py-2 rounded-xl bg-teal-600 text-white font-semibold">
                  Dispatch & Fulfill
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display font-bold text-2xl flex items-center gap-2">
        {mode === 'damage' ? <AlertTriangle className="w-6 h-6 text-rose-500" /> : <ClipboardCheck className="w-6 h-6 text-emerald-600" />}
        {mode === 'damage' ? 'Damage Reporting' : 'Physical Stock Verification'}
      </h1>
      <form
        onSubmit={(e) => { e.preventDefault(); submitVerifyOrDamage.mutate(); }}
        className="bg-white dark:bg-slate-900 border rounded-2xl p-6 max-w-lg space-y-4 text-xs"
      >
        <select required value={selectedProd} onChange={(e) => setSelectedProd(e.target.value)} className="w-full px-3 py-2 rounded-xl border bg-transparent">
          <option value="" className="text-slate-900">Select Warehouse Product</option>
          {inventory.map((i) => (
            <option key={i._id} value={i.product._id} className="text-slate-900">
              {i.product.name} (System: {i.physicalStock})
            </option>
          ))}
        </select>
        <input
          required
          type="number"
          min="0"
          placeholder={mode === 'damage' ? 'Damaged Quantity' : 'Counted Physical Quantity'}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border bg-transparent"
        />
        <input
          required
          placeholder="Notes / Discrepancy Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border bg-transparent"
        />
        <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold">
          {mode === 'damage' ? 'Submit Damage Report' : 'Submit Physical Verification'}
        </button>
      </form>
    </div>
  );
};

export const EmployeePerformanceHistoryPage = ({ mode = 'performance' }) => {
  const user = useSelector((s) => s.auth.user);
  const { data } = useQuery({
    queryKey: ['employee-dashboard'],
    queryFn: async () => (await api.get('/finance/dashboard')).data.data,
  });

  if (mode === 'calendar') {
    return (
      <div className="space-y-6">
        <h1 className="font-display font-bold text-2xl flex items-center gap-2"><CalendarDays className="w-6 h-6 text-emerald-600" /> Work Schedule & Deadlines</h1>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.tasks || []).map((t) => (
            <div key={t._id} className="bg-white dark:bg-slate-900 border rounded-2xl p-4 text-xs space-y-1">
              <p className="font-mono text-emerald-600 font-bold">{formatDate(t.deadline)}</p>
              <p className="font-semibold text-sm">{t.title}</p>
              <p className="opacity-70 capitalize">{t.status.replace(/_/g, ' ')} • Priority: {t.priority}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'history') {
    return (
      <div className="space-y-6">
        <h1 className="font-display font-bold text-2xl flex items-center gap-2"><History className="w-6 h-6 text-teal-600" /> Personal Work History</h1>
        <div className="bg-white dark:bg-slate-900 border rounded-2xl divide-y text-xs">
          {(data?.recentActivities || []).map((act) => (
            <div key={act._id} className="p-4 flex justify-between">
              <div>
                <p className="font-semibold">{act.product?.name} — <span className="capitalize">{act.movementType.replace(/_/g, ' ')}</span></p>
                <p className="opacity-65">{act.reason}</p>
              </div>
              <span className="opacity-60">{formatDateTime(act.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const s = data?.summary || {};
  return (
    <div className="space-y-6">
      <h1 className="font-display font-bold text-2xl flex items-center gap-2"><Award className="w-6 h-6 text-emerald-600" /> My Performance Overview</h1>
      <div className="bg-white dark:bg-slate-900 border rounded-2xl p-6 grid sm:grid-cols-3 gap-6 text-center">
        <div><p className="text-3xl font-display font-bold text-emerald-600">{s.completionRate || 0}%</p><p className="text-xs opacity-70 mt-1">Task Verification Rate</p></div>
        <div><p className="text-3xl font-display font-bold text-teal-600">{s.completedTasks || 0}</p><p className="text-xs opacity-70 mt-1">Verified Tasks Completed</p></div>
        <div><p className="text-3xl font-display font-bold text-blue-600">{user?.workShift?.name || 'Morning Shift'}</p><p className="text-xs opacity-70 mt-1">Assigned Shift</p></div>
      </div>
    </div>
  );
};
