import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export const NotificationsAnnouncementsPage = ({ mode = 'notifications', portal = 'admin' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';
  const [form, setForm] = useState({ title: '', content: '', priority: 'normal' });

  const { data: notifRes } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/comm/notifications')).data.data,
    enabled: mode === 'notifications',
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ['announcements'],
    queryFn: async () => (await api.get('/comm/announcements')).data.data,
  });

  const markAll = useMutation({
    mutationFn: () => api.patch('/comm/notifications/read-all'),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const publishAnnouncement = useMutation({
    mutationFn: (payload) => api.post('/comm/announcements', payload),
    onSuccess: () => {
      toast.success('Announcement published');
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      setForm({ title: '', content: '', priority: 'normal' });
    },
  });

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  if (mode === 'announcements') {
    return (
      <div className="space-y-6">
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <Megaphone className="w-6 h-6 text-purple-500" /> Company Announcements
        </h1>

        {user?.role !== 'employee' && (
          <form
            onSubmit={(e) => { e.preventDefault(); publishAnnouncement.mutate(form); }}
            className={`rounded-2xl p-5 space-y-3 text-sm ${cardBg}`}
          >
            <h2 className="font-semibold text-sm">Broadcast New Announcement</h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent">
                <option value="normal" className="text-slate-900">Normal</option>
                <option value="important" className="text-slate-900">Important</option>
                <option value="urgent" className="text-slate-900">Urgent</option>
              </select>
            </div>
            <textarea required rows={2} placeholder="Announcement details..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">Publish Announcement</button>
          </form>
        )}

        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a._id} className={`rounded-2xl p-5 space-y-1 ${cardBg}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base">{a.title}</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-purple-500/15 text-purple-400">{a.priority}</span>
              </div>
              <p className="text-xs opacity-80">{a.content}</p>
              <p className="text-[11px] opacity-60 pt-1">By {a.publishedBy?.fullName} • {formatDateTime(a.createdAt)}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const notifications = notifRes?.notifications || [];
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <Bell className="w-6 h-6 text-indigo-500" /> Notification Center
        </h1>
        <button onClick={() => markAll.mutate()} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5">
          <CheckCheck className="w-4 h-4" /> Mark All Read
        </button>
      </div>
      <div className={`rounded-2xl divide-y divide-slate-200/40 dark:divide-white/10 ${cardBg}`}>
        {notifications.map((n) => (
          <div key={n._id} className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-sm">{n.title}</p>
              <p className="text-xs opacity-75 mt-0.5">{n.message}</p>
              <p className="text-[11px] opacity-55 mt-1">{formatDateTime(n.createdAt)} • {n.category}</p>
            </div>
            {!n.isRead && <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-500 text-white font-bold">New</span>}
          </div>
        ))}
      </div>
    </div>
  );
};
