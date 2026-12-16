import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export const ApprovalsCenterPage = ({ portal = 'admin' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';
  const [statusFilter, setStatusFilter] = useState('pending');

  const { data: approvals = [], isLoading } = useQuery({
    queryKey: ['approvals', statusFilter],
    queryFn: async () => (await api.get('/approvals', { params: { status: statusFilter || undefined } })).data.data,
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, decision, comment }) => api.post(`/approvals/${id}/decide`, { decision, comment }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Decision failed'),
  });

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-purple-500" /> Centralized Approval Center
          </h1>
          <p className="text-xs opacity-70 mt-1">
            Single-execution authorization queue for high-value POs, stock adjustments, employee requests, and archival.
          </p>
        </div>
        <div className="flex rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden text-xs font-semibold">
          {['pending', 'approved', 'rejected', ''].map((st) => (
            <button
              key={st || 'all'}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-2 capitalize ${statusFilter === st ? 'bg-indigo-600 text-white' : ''}`}
            >
              {st || 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <div className={`p-8 rounded-2xl text-center text-xs ${cardBg}`}>Loading approval requests...</div>
        ) : approvals.length === 0 ? (
          <div className={`p-10 rounded-2xl text-center text-sm opacity-70 ${cardBg}`}>
            No {statusFilter} approval requests found.
          </div>
        ) : (
          approvals.map((req) => {
            const canDecide =
              req.status === 'pending' &&
              user?.role !== 'employee' &&
              !(user?.role === 'manager' && req.requiredApproverRole === 'admin');
            return (
              <div key={req._id} className={`rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardBg}`}>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-400">{req.requestNumber}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-purple-500/15 text-purple-400">
                      {req.requestType.replace(/_/g, ' ')}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      req.status === 'approved' ? 'bg-emerald-500/20 text-emerald-500' : req.status === 'rejected' ? 'bg-rose-500/20 text-rose-500' : 'bg-amber-500/20 text-amber-500'
                    }`}>
                      {req.status}
                    </span>
                  </div>
                  <h3 className="font-semibold text-base">{req.title}</h3>
                  <p className="text-xs opacity-75">{req.description}</p>
                  <p className="text-[11px] opacity-60">
                    Requested by {req.requestedBy?.fullName} ({req.requestedBy?.role}) • {formatDateTime(req.createdAt)} • Approver: {req.requiredApproverRole.toUpperCase()}
                  </p>
                </div>

                {canDecide && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => decideMutation.mutate({ id: req._id, decision: 'approved', comment: 'Approved' })}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle className="w-4 h-4" /> Approve
                    </button>
                    <button
                      onClick={() => decideMutation.mutate({ id: req._id, decision: 'rejected', comment: 'Rejected by approver' })}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
