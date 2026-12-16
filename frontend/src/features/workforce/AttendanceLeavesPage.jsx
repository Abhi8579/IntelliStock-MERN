import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, LogIn, LogOut, CalendarOff, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/format';

export const AttendanceLeavesPage = ({ mode = 'attendance', portal = 'employee' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'casual',
    startDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    reason: '',
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ['attendance'],
    queryFn: async () => (await api.get('/workforce/attendance?limit=50')).data.data,
  });

  const { data: leaves = [] } = useQuery({
    queryKey: ['leaves'],
    queryFn: async () => (await api.get('/workforce/leaves')).data.data,
  });

  const checkIn = useMutation({
    mutationFn: () => api.post('/workforce/attendance/check-in'),
    onSuccess: () => {
      toast.success('Checked in successfully');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Check-in failed'),
  });

  const checkOut = useMutation({
    mutationFn: () => api.post('/workforce/attendance/check-out'),
    onSuccess: () => {
      toast.success('Checked out successfully');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Check-out failed'),
  });

  const applyLeave = useMutation({
    mutationFn: (payload) => api.post('/workforce/leaves', payload),
    onSuccess: () => {
      toast.success('Leave application submitted');
      queryClient.invalidateQueries({ queryKey: ['leaves'] });
      setLeaveForm({ ...leaveForm, reason: '' });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Leave application failed'),
  });

  const reviewLeave = useMutation({
    mutationFn: ({ id, decision }) => api.patch(`/workforce/leaves/${id}/review`, { decision }),
    onSuccess: (_, vars) => {
      toast.success(`Leave ${vars.decision}`);
      queryClient.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Review failed'),
  });

  const todayKey = new Date().toISOString().slice(0, 10);
  const myToday = attendance.find((a) => a.dateKey === todayKey && String(a.user?._id || a.user) === String(user?._id));

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  if (mode === 'leaves') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display font-bold text-2xl">Leave Requests</h1>
          <p className="text-xs opacity-70 mt-1">Apply for leave or review pending team leave requests.</p>
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); applyLeave.mutate(leaveForm); }}
          className={`rounded-2xl p-5 grid sm:grid-cols-4 gap-3 items-end text-xs ${cardBg}`}
        >
          <div>
            <label className="block font-semibold mb-1">Leave Type</label>
            <select
              value={leaveForm.leaveType}
              onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            >
              <option value="casual" className="text-slate-900">Casual</option>
              <option value="sick" className="text-slate-900">Sick</option>
              <option value="earned" className="text-slate-900">Earned</option>
              <option value="emergency" className="text-slate-900">Emergency</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">From</label>
            <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
          </div>
          <div>
            <label className="block font-semibold mb-1">To</label>
            <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Reason</label>
            <div className="flex gap-2">
              <input required placeholder="Reason..." value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="flex-1 px-3 py-2 rounded-xl border bg-transparent" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">Apply</button>
            </div>
          </div>
        </form>

        <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
          <table className="w-full text-xs text-left">
            <thead className="uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Type / Dates</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/10">
              {leaves.map((l) => (
                <tr key={l._id}>
                  <td className="px-4 py-3 font-mono">{l.requestCode}</td>
                  <td className="px-4 py-3 font-semibold">{l.employee?.fullName}</td>
                  <td className="px-4 py-3 capitalize">{l.leaveType} ({l.totalDays}d) • {formatDate(l.startDate)} – {formatDate(l.endDate)}</td>
                  <td className="px-4 py-3">{l.reason}</td>
                  <td className="px-4 py-3 capitalize font-semibold">{l.status}</td>
                  <td className="px-4 py-3 text-right space-x-1">
                    {l.status === 'pending' && user?.role !== 'employee' && String(l.employee?._id || l.employee) !== String(user?._id) && (
                      <>
                        <button onClick={() => reviewLeave.mutate({ id: l._id, decision: 'approved' })} className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-semibold">
                          <Check className="w-3.5 h-3.5 inline" /> Approve
                        </button>
                        <button onClick={() => reviewLeave.mutate({ id: l._id, decision: 'rejected' })} className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-500 font-semibold">
                          <X className="w-3.5 h-3.5 inline" /> Reject
                        </button>
                      </>
                    )}
                  </td>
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl flex items-center gap-2">
            <Clock className="w-6 h-6 text-emerald-500" /> Attendance & Working Hours
          </h1>
          <p className="text-xs opacity-70 mt-1">Server-timestamped shift check-in/out and attendance history.</p>
        </div>
        <div className="flex gap-2">
          {!myToday && (
            <button onClick={() => checkIn.mutate()} className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow">
              <LogIn className="w-4 h-4" /> Check In Now
            </button>
          )}
          {myToday && !myToday.checkOutAt && (
            <button onClick={() => checkOut.mutate()} className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow">
              <LogOut className="w-4 h-4" /> Check Out
            </button>
          )}
        </div>
      </div>

      <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
        <table className="w-full text-xs text-left">
          <thead className="uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Check In</th>
              <th className="px-4 py-3">Check Out</th>
              <th className="px-4 py-3">Hours</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/50 dark:divide-white/10">
            {attendance.map((a) => (
              <tr key={a._id}>
                <td className="px-4 py-3 font-mono">{a.dateKey}</td>
                <td className="px-4 py-3 font-semibold">{a.user?.fullName}</td>
                <td className="px-4 py-3">{formatDateTime(a.checkInAt)}</td>
                <td className="px-4 py-3">{a.checkOutAt ? formatDateTime(a.checkOutAt) : 'Active shift'}</td>
                <td className="px-4 py-3 font-mono">{a.workingHours ? `${a.workingHours}h` : '—'}</td>
                <td className="px-4 py-3 capitalize">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-semibold">
                    {a.status.replace('_', ' ')} {a.isLate ? '(Late)' : ''}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
