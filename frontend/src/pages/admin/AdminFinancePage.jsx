import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { IndianRupee, Plus, Download, Printer } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { StatCard } from '../../components/shared/StatCard';
import { downloadCSV, formatDate, formatINR } from '../../utils/format';

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#6366f1'];

export const AdminFinancePage = ({ mode = 'finance' }) => {
  const queryClient = useQueryClient();
  const [expForm, setExpForm] = useState({ title: '', category: 'logistics', amount: '', vendorName: '', notes: '' });

  const { data: summary } = useQuery({
    queryKey: ['finance-summary'],
    queryFn: async () => (await api.get('/finance/summary')).data.data,
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => (await api.get('/finance/expenses?limit=50')).data.data,
  });

  const addExpense = useMutation({
    mutationFn: (payload) => api.post('/finance/expenses', payload),
    onSuccess: () => {
      toast.success('Expense recorded');
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['finance-summary'] });
      setExpForm({ title: '', category: 'logistics', amount: '', vendorName: '', notes: '' });
    },
  });

  if (mode === 'expenses') {
    return (
      <div className="space-y-6">
        <h1 className="font-display font-bold text-2xl">Operating Expenses</h1>
        <form
          onSubmit={(e) => { e.preventDefault(); addExpense.mutate({ ...expForm, amount: Number(expForm.amount) }); }}
          className="glass-admin rounded-2xl p-5 grid sm:grid-cols-4 gap-3 text-xs"
        >
          <input required placeholder="Expense Title" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
          <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-slate-900">
            {['rent', 'utilities', 'salaries', 'logistics', 'maintenance', 'marketing', 'software', 'other'].map((c) => (
              <option key={c} value={c}>{c.toUpperCase()}</option>
            ))}
          </select>
          <input required type="number" min="1" placeholder="Amount (INR)" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 text-white font-semibold flex items-center justify-center gap-1.5">
            <Plus className="w-4 h-4" /> Add Expense
          </button>
        </form>

        <div className="glass-admin rounded-2xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="uppercase border-b border-white/10 text-slate-400">
              <tr>
                <th className="px-4 py-3">Expense #</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {expenses.map((ex) => (
                <tr key={ex._id}>
                  <td className="px-4 py-3 font-mono">{ex.expenseNumber}</td>
                  <td className="px-4 py-3 font-semibold">{ex.title}</td>
                  <td className="px-4 py-3 uppercase">{ex.category}</td>
                  <td className="px-4 py-3">{formatDate(ex.expenseDate)}</td>
                  <td className="px-4 py-3 text-right font-bold text-rose-400">{formatINR(ex.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">
            {mode === 'reports' ? 'Executive Reports & Analytics' : 'Financial Management (INR)'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Weighted-average inventory costing, COGS snapshots, Gross & Net Profit, Receivables & Payables.
          </p>
        </div>
        <div className="flex gap-2 no-print">
          <button
            onClick={() => downloadCSV('intellistock-financial-series.csv', summary?.monthlySeries || [])}
            className="px-3 py-2 rounded-xl border border-white/15 text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="px-3 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print Report
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard variant="admin" accentColor="purple" icon={IndianRupee} title="Net Sales Revenue" value={formatINR(summary?.netSalesRevenue)} subtitle={`Gross Invoiced: ${formatINR(summary?.totalRevenue)}`} />
        <StatCard variant="admin" accentColor="blue" icon={IndianRupee} title="Cost of Goods Sold" value={formatINR(summary?.costOfGoodsSold)} subtitle={`Gross Profit: ${formatINR(summary?.grossProfit)}`} />
        <StatCard variant="admin" accentColor="emerald" icon={IndianRupee} title="Net Profit" value={formatINR(summary?.netProfit)} subtitle={`OpEx: ${formatINR(summary?.operatingExpenses)}`} />
        <StatCard variant="admin" accentColor="amber" icon={IndianRupee} title="Receivables / Payables" value={formatINR(summary?.customerReceivables)} subtitle={`Payables: ${formatINR(summary?.supplierPayables)}`} />
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-admin rounded-2xl p-5">
          <h2 className="font-display font-bold text-base mb-4">Monthly Revenue vs COGS & Expenses</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary?.monthlySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#7c3aed', borderRadius: 12 }} />
                <Bar dataKey="revenue" fill="#8b5cf6" name="Net Revenue" radius={[6, 6, 0, 0]} />
                <Bar dataKey="cogs" fill="#3b82f6" name="COGS" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" fill="#f43f5e" name="Expenses" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-admin rounded-2xl p-5">
          <h2 className="font-display font-bold text-base mb-4">Expense Distribution</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={summary?.expenseByCategory || []} dataKey="amount" nameKey="category" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3}>
                  {(summary?.expenseByCategory || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#7c3aed', borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
