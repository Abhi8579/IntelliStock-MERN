import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useDispatch, useSelector } from 'react-redux';
import { Shield, KeyRound, History, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { setUser } from '../../store/authSlice';
import { formatDateTime } from '../../utils/format';

export const PersonalWorkspacePage = ({ portal = 'admin' }) => {
  const user = useSelector((s) => s.auth.user);
  const dispatch = useDispatch();
  const isAdmin = portal === 'admin';

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: user?.address || '',
    emergencyContact: user?.emergencyContact || '',
  });
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '' });

  const { data: profileData } = useQuery({
    queryKey: ['my-full-profile', user?._id],
    queryFn: async () => (await api.get(`/users/${user._id}`)).data.data,
    enabled: Boolean(user?._id),
  });

  const updateProfile = useMutation({
    mutationFn: (payload) => api.patch('/auth/profile', payload),
    onSuccess: (res) => {
      dispatch(setUser(res.data.data.user));
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  });

  const changePass = useMutation({
    mutationFn: (payload) => api.post('/auth/change-password', payload),
    onSuccess: () => {
      toast.success('Password changed securely');
      setPassForm({ currentPassword: '', newPassword: '' });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Password change failed'),
  });

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  const details = profileData?.user || user;

  return (
    <div className="space-y-6">
      <div className={`rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-display font-bold text-2xl">
            {details?.fullName?.[0]}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-2xl">{details?.fullName}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-indigo-500/15 text-indigo-400">
                {details?.employeeCode}
              </span>
            </div>
            <p className="text-xs opacity-75 mt-1">
              {details?.designation} • {details?.department} • {details?.email}
            </p>
            {details?.assignedWarehouse && (
              <p className="text-xs text-emerald-500 mt-1">
                Assigned Hub: {details.assignedWarehouse.name} ({details.assignedWarehouse.code})
              </p>
            )}
          </div>
        </div>
        {profileData?.metrics && (
          <div className="flex gap-4 text-center">
            <div className="px-4 py-2 rounded-xl bg-slate-500/10">
              <p className="font-bold text-lg">{profileData.metrics.completedTasks}/{profileData.metrics.totalTasks}</p>
              <p className="text-[11px] opacity-70">Tasks Done</p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-slate-500/10">
              <p className="font-bold text-lg">{profileData.metrics.attendanceDays}</p>
              <p className="text-[11px] opacity-70">Attendance Days</p>
            </div>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Responsibilities & Objectives */}
        <div className={`rounded-2xl p-5 space-y-4 ${cardBg}`}>
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Shield className="w-4 h-4 text-indigo-500" /> Assigned Responsibilities
          </h2>
          <ul className="space-y-2 text-xs">
            {(details?.responsibilities || []).map((r, i) => (
              <li key={i} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{r}</span>
              </li>
            ))}
          </ul>

          {profileData?.objectives?.length > 0 && (
            <div className="pt-3 border-t border-slate-200/30 dark:border-white/10 space-y-2">
              <p className="text-xs font-bold uppercase opacity-70">Personal Business Objectives</p>
              {profileData.objectives.map((o) => (
                <div key={o._id} className="p-3 rounded-xl bg-slate-500/5 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{o.title}</span>
                    <span>{o.progress}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-2">
                    <div className="h-full rounded-full bg-blue-500" style={{ width: `${o.progress}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Edit Profile */}
        <form
          onSubmit={(e) => { e.preventDefault(); updateProfile.mutate(profileForm); }}
          className={`rounded-2xl p-5 space-y-3 text-xs ${cardBg}`}
        >
          <h2 className="font-display font-bold text-base">Personal Information</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Full Name</label>
              <input value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Phone</label>
              <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Address</label>
              <input value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent" />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
            Save Profile Changes
          </button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={(e) => { e.preventDefault(); changePass.mutate(passForm); }}
          className={`rounded-2xl p-5 space-y-3 text-xs ${cardBg}`}
        >
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-500" /> Account Security
          </h2>
          <input
            required
            type="password"
            placeholder="Current Password"
            value={passForm.currentPassword}
            onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
          />
          <input
            required
            type="password"
            placeholder="New Strong Password"
            value={passForm.newPassword}
            onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white font-semibold">
            Update Password
          </button>
        </form>

        {/* Login History */}
        <div className={`rounded-2xl p-5 space-y-3 ${cardBg}`}>
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <History className="w-4 h-4 text-purple-500" /> Recent Login Activity
          </h2>
          <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
            {(details?.loginHistory || []).slice().reverse().slice(0, 8).map((lh, idx) => (
              <div key={idx} className="flex justify-between p-2 rounded-lg bg-slate-500/5">
                <span className="capitalize">{lh.portal} portal ({lh.status})</span>
                <span className="opacity-60">{formatDateTime(lh.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
