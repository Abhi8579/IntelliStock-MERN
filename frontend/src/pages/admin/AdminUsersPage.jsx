import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Power, Eye, Target } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';

export const AdminUsersPage = ({ roleType = 'manager' }) => {
  const isManager = roleType === 'manager';
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [profileId, setProfileId] = useState(null);
  const [objModal, setObjModal] = useState(null);
  const [objForm, setObjForm] = useState({ title: '', description: '', dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10) });

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: 'Welcome@123',
    role: roleType,
    phone: '',
    designation: isManager ? 'Warehouse Operations Manager' : 'Operations Associate',
    department: 'Operations',
    assignedWarehouse: '',
    reportingManager: '',
    purchaseApprovalLimit: 30000,
    mustChangePassword: true,
  });

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users', roleType],
    queryFn: async () => (await api.get(`/users?role=${roleType}&limit=100`)).data.data,
  });

  const { data: managers = [] } = useQuery({
    queryKey: ['users-managers-list'],
    queryFn: async () => (await api.get('/users?role=manager&limit=50')).data.data,
    enabled: !isManager,
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses-list'],
    queryFn: async () => (await api.get('/warehouses')).data.data,
  });

  const { data: profileDetail } = useQuery({
    queryKey: ['user-detail', profileId],
    queryFn: async () => (await api.get(`/users/${profileId}`)).data.data,
    enabled: Boolean(profileId),
  });

  const createUser = useMutation({
    mutationFn: (payload) => api.post('/users', { ...payload, role: roleType }),
    onSuccess: () => {
      toast.success(`${isManager ? 'Manager' : 'Employee'} account created`);
      queryClient.invalidateQueries({ queryKey: ['users', roleType] });
      setShowCreate(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to create account'),
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/users/${id}/status`, { isActive }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['users', roleType] });
    },
  });

  const assignObjective = useMutation({
    mutationFn: (payload) => api.post('/users/objectives', payload),
    onSuccess: () => {
      toast.success('Business objective assigned to Manager');
      setObjModal(null);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">{isManager ? 'Manager Management' : 'Employee Management'}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {isManager
              ? 'Provision warehouse managers, set purchase approval limits, and assign business objectives.'
              : 'Create employee accounts, assign reporting managers, shifts, and warehouse hubs.'}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-purple-500/20"
        >
          <Plus className="w-4 h-4" /> Create {isManager ? 'Manager' : 'Employee'}
        </button>
      </div>

      <div className="glass-admin rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase border-b border-white/10 text-slate-400">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name & Designation</th>
                <th className="px-4 py-3">Assigned Warehouse</th>
                <th className="px-4 py-3">{isManager ? 'PO Limit' : 'Reporting Manager'}</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-xs">
              {isLoading ? (
                <tr><td colSpan={6} className="p-8 text-center">Loading...</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id} className="hover:bg-white/5">
                    <td className="px-4 py-3 font-mono font-bold text-purple-300">{u.employeeCode}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{u.fullName}</p>
                      <p className="opacity-60">{u.designation} • {u.email}</p>
                    </td>
                    <td className="px-4 py-3">{u.assignedWarehouse?.name || 'Unassigned'}</td>
                    <td className="px-4 py-3">
                      {isManager ? `INR ${(u.purchaseApprovalLimit || 0).toLocaleString('en-IN')}` : u.reportingManager?.fullName || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${u.isActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button onClick={() => setProfileId(u._id)} className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300">
                        <Eye className="w-3.5 h-3.5 inline mr-1" /> Profile
                      </button>
                      {isManager && (
                        <button onClick={() => setObjModal(u)} className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300">
                          <Target className="w-3.5 h-3.5 inline mr-1" /> Objective
                        </button>
                      )}
                      <button
                        onClick={() => toggleStatus.mutate({ id: u._id, isActive: !u.isActive })}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
                      >
                        <Power className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); createUser.mutate(form); }}
            className="w-full max-w-lg rounded-2xl bg-slate-900 border border-purple-500/30 p-6 space-y-3 text-xs text-white"
          >
            <h2 className="font-display font-bold text-lg">Create {isManager ? 'Manager' : 'Employee'} Account</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
              <input required type="email" placeholder="Work Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
              <input required placeholder="Initial Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
              <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
              <select value={form.assignedWarehouse} onChange={(e) => setForm({ ...form, assignedWarehouse: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-slate-900">
                <option value="">Assign Warehouse</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
              </select>
              {isManager ? (
                <input type="number" placeholder="PO Approval Limit (INR)" value={form.purchaseApprovalLimit} onChange={(e) => setForm({ ...form, purchaseApprovalLimit: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
              ) : (
                <select value={form.reportingManager} onChange={(e) => setForm({ ...form, reportingManager: e.target.value })} className="px-3 py-2 rounded-xl border border-white/15 bg-slate-900">
                  <option value="">Reporting Manager</option>
                  {managers.map((m) => <option key={m._id} value={m._id}>{m.fullName}</option>)}
                </select>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border border-white/15">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 font-semibold">Provision Account</button>
            </div>
          </form>
        </div>
      )}

      {objModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              assignObjective.mutate({ ...objForm, assignedManager: objModal._id, warehouse: objModal.assignedWarehouse?._id });
            }}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-purple-500/30 p-6 space-y-3 text-xs text-white"
          >
            <h3 className="font-display font-bold text-base">Assign Objective to {objModal.fullName}</h3>
            <input required placeholder="Objective Title" value={objForm.title} onChange={(e) => setObjForm({ ...objForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            <textarea rows={2} placeholder="Description" value={objForm.description} onChange={(e) => setObjForm({ ...objForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            <input required type="date" value={objForm.dueDate} onChange={(e) => setObjForm({ ...objForm, dueDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-white/15 bg-transparent" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setObjModal(null)} className="px-4 py-2 rounded-xl border border-white/15">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 font-semibold">Assign Objective</button>
            </div>
          </form>
        </div>
      )}

      {profileId && profileDetail && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-purple-500/30 p-6 space-y-3 text-xs text-white max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-lg">{profileDetail.user.fullName}</h3>
              <button onClick={() => setProfileId(null)} className="px-3 py-1 rounded-lg border border-white/15">Close</button>
            </div>
            <p className="opacity-70">{profileDetail.user.designation} • {profileDetail.user.employeeCode} • {profileDetail.user.email}</p>
            <div className="grid grid-cols-3 gap-2 text-center pt-2">
              <div className="p-2.5 rounded-xl bg-white/5"><p className="font-bold text-base">{profileDetail.metrics.completedTasks}</p><p className="opacity-60">Completed Tasks</p></div>
              <div className="p-2.5 rounded-xl bg-white/5"><p className="font-bold text-base">{profileDetail.metrics.completionRate}%</p><p className="opacity-60">Completion Rate</p></div>
              <div className="p-2.5 rounded-xl bg-white/5"><p className="font-bold text-base">{profileDetail.metrics.attendanceDays}</p><p className="opacity-60">Attendance</p></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
