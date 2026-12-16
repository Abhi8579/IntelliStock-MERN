import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Clock,
  LogIn,
  LogOut,
  ScanBarcode,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  Award,
  Megaphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { StatCard } from '../../components/shared/StatCard';
import { formatDate, formatDateTime } from '../../utils/format';

export const EmployeeDashboard = () => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['employee-dashboard'],
    queryFn: async () => (await api.get('/finance/dashboard')).data.data,
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ['announcements'],
    queryFn: async () => (await api.get('/comm/announcements')).data.data,
  });

  const checkIn = useMutation({
    mutationFn: () => api.post('/workforce/attendance/check-in'),
    onSuccess: () => {
      toast.success('Checked in! Have a productive shift.');
      queryClient.invalidateQueries({ queryKey: ['employee-dashboard'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Check-in failed'),
  });

  const checkOut = useMutation({
    mutationFn: () => api.post('/workforce/attendance/check-out'),
    onSuccess: () => {
      toast.success('Checked out successfully.');
      queryClient.invalidateQueries({ queryKey: ['employee-dashboard'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Check-out failed'),
  });

  const s = data?.summary || {};
  const att = data?.attendanceToday;

  return (
    <div className="space-y-6">
      {/* Friendly Welcome Banner */}
      <div className="rounded-3xl p-6 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-100">
            {user?.employeeCode} • {user?.designation || 'Operations Associate'}
          </span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl mt-1">
            Welcome back, {user?.fullName?.split(' ')[0]}!
          </h1>
          <p className="text-xs text-emerald-50 mt-1">
            Warehouse: {user?.assignedWarehouse?.name || 'Central Hub'} • Reporting Manager: {user?.reportingManager?.fullName || 'Warehouse Lead'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!att ? (
            <button onClick={() => checkIn.mutate()} className="px-4 py-2.5 rounded-xl bg-white text-emerald-800 text-xs font-bold flex items-center gap-1.5 shadow">
              <LogIn className="w-4 h-4" /> Check In Now
            </button>
          ) : !att.checkOutAt ? (
            <button onClick={() => checkOut.mutate()} className="px-4 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow">
              <LogOut className="w-4 h-4" /> Check Out ({formatDateTime(att.checkInAt).split(',')[1]})
            </button>
          ) : (
            <span className="px-3.5 py-2 rounded-xl bg-white/15 text-xs font-semibold">
              Shift Complete ({att.workingHours} hrs)
            </span>
          )}
          <Link to="/employee/scanner" className="px-4 py-2.5 rounded-xl bg-emerald-900/50 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5">
            <ScanBarcode className="w-4 h-4" /> Scan Barcode
          </Link>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-semibold">
        <Link to="/employee/tasks" className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 hover:border-emerald-500 flex items-center gap-3">
          <CheckSquare className="w-5 h-5 text-emerald-600" /> My Task Board
        </Link>
        <Link to="/employee/stock-entry" className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 hover:border-emerald-500 flex items-center gap-3">
          <ArrowDownToLine className="w-5 h-5 text-teal-600" /> Stock Entry
        </Link>
        <Link to="/employee/stock-dispatch" className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 hover:border-emerald-500 flex items-center gap-3">
          <ArrowUpFromLine className="w-5 h-5 text-blue-600" /> Stock Dispatch
        </Link>
        <Link to="/employee/damage" className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 hover:border-emerald-500 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600" /> Report Damage
        </Link>
      </div>

      {!isLoading && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard accentColor="emerald" icon={CheckSquare} title="Pending / Accepted" value={s.pendingTasks || 0} subtitle="Ready to start" />
            <StatCard accentColor="blue" icon={Clock} title="In Progress" value={s.inProgressTasks || 0} subtitle={`${s.submittedTasks || 0} awaiting review`} />
            <StatCard accentColor="indigo" icon={Award} title="Verified Completed" value={s.completedTasks || 0} subtitle={`${s.completionRate || 0}% completion rate`} />
            <StatCard accentColor="amber" icon={Clock} title="Today's Status" value={att ? (att.checkOutAt ? `${att.workingHours}h` : 'Active') : 'Not Checked In'} subtitle={user?.workShift?.name || 'Morning Shift'} />
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="font-display font-bold text-base">Today's & Upcoming Tasks</h2>
                <Link to="/employee/tasks" className="text-xs font-semibold text-emerald-600 hover:underline">Open Board</Link>
              </div>
              <div className="space-y-2 text-xs">
                {(data?.tasks || []).slice(0, 6).map((t) => (
                  <div key={t._id} className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-slate-800/60 flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{t.title}</p>
                      <p className="opacity-65">{t.taskCode} • Due {formatDate(t.deadline)}</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-600">
                      {t.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-teal-600" /> Announcements
              </h2>
              <div className="space-y-2 text-xs">
                {announcements.slice(0, 4).map((a) => (
                  <div key={a._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <p className="font-semibold">{a.title}</p>
                    <p className="opacity-75 mt-0.5 line-clamp-2">{a.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
