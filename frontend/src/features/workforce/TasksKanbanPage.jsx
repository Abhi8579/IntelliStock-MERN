import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DndContext, useDraggable, useDroppable } from '@dnd-kit/core';
import { Plus, Calendar as CalIcon, List, Columns3, MessageSquare, CheckCircle2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

const COLUMNS = [
  { id: 'todo', label: 'To Do' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'submitted_for_review', label: 'Submitted' },
  { id: 'verified_completed', label: 'Verified & Done' },
];

function DraggableTaskCard({ task, onSelect, isAdmin }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: task._id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const overdue = new Date(task.deadline) < new Date() && task.status !== 'verified_completed';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onSelect(task)}
      className={`p-3.5 rounded-xl border cursor-grab active:cursor-grabbing space-y-2 transition ${
        isAdmin
          ? 'bg-slate-900/90 border-purple-500/25 hover:border-purple-400'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] opacity-60">{task.taskCode}</span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
            task.priority === 'urgent'
              ? 'bg-rose-500/20 text-rose-500'
              : task.priority === 'high'
              ? 'bg-amber-500/20 text-amber-500'
              : 'bg-blue-500/15 text-blue-500'
          }`}
        >
          {task.priority}
        </span>
      </div>
      <p className="font-semibold text-xs leading-snug">{task.title}</p>
      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div className="h-full bg-indigo-500" style={{ width: `${task.progress || 0}%` }} />
      </div>
      <div className="flex items-center justify-between text-[11px] opacity-70">
        <span className="truncate">{task.assignedTo?.fullName}</span>
        <span className={overdue ? 'text-rose-500 font-semibold' : ''}>{formatDate(task.deadline)}</span>
      </div>
    </div>
  );
}

function KanbanColumn({ col, tasks, onSelect, isAdmin }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  return (
    <div
      ref={setNodeRef}
      className={`rounded-2xl p-3 min-h-[420px] flex flex-col gap-2.5 transition ${
        isOver ? 'ring-2 ring-indigo-500' : ''
      } ${isAdmin ? 'bg-white/5 border border-white/10' : 'bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800'}`}
    >
      <div className="flex items-center justify-between px-1 py-1">
        <span className="font-display font-bold text-xs uppercase tracking-wider">{col.label}</span>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400">
          {tasks.length}
        </span>
      </div>
      <div className="space-y-2.5 flex-1">
        {tasks.map((t) => (
          <DraggableTaskCard key={t._id} task={t} onSelect={onSelect} isAdmin={isAdmin} />
        ))}
      </div>
    </div>
  );
}

export const TasksKanbanPage = ({ portal = 'manager' }) => {
  const user = useSelector((s) => s.auth.user);
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';

  const [view, setView] = useState('kanban'); // kanban | list | calendar
  const [priorityFilter, setPriorityFilter] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    taskType: 'general',
    assignedTo: '',
    warehouse: user?.assignedWarehouse?._id || '',
    priority: 'medium',
    deadline: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', priorityFilter],
    queryFn: async () =>
      (await api.get('/workforce/tasks', { params: { priority: priorityFilter || undefined, limit: 100 } })).data.data,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees-for-tasks'],
    queryFn: async () => (await api.get('/users?role=employee&limit=100')).data.data,
    enabled: user?.role !== 'employee',
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses-for-tasks'],
    queryFn: async () => (await api.get('/warehouses')).data.data,
    enabled: user?.role !== 'employee',
  });

  const createTask = useMutation({
    mutationFn: (payload) => api.post('/workforce/tasks', payload),
    onSuccess: () => {
      toast.success('Task assigned');
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setShowCreate(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to assign task'),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/workforce/tasks/${id}`, payload),
    onSuccess: (res) => {
      toast.success('Task updated');
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setSelectedTask(res.data.data);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  });

  const addComment = useMutation({
    mutationFn: ({ id, text }) => api.post(`/workforce/tasks/${id}/comments`, { text }),
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Comment posted');
    },
  });

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;
    const task = tasks.find((t) => t._id === active.id);
    if (!task || task.status === over.id) return;
    updateStatus.mutate({ id: task._id, payload: { status: over.id } });
  };

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl">
            {portal === 'employee' ? 'My Assigned Tasks' : 'Workforce Task Management'}
          </h1>
          <p className="text-xs opacity-70 mt-1">
            To Do → Accepted → In Progress → Submitted for Review → Verified & Completed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
          >
            <option value="" className="text-slate-900">All Priorities</option>
            <option value="urgent" className="text-slate-900">Urgent</option>
            <option value="high" className="text-slate-900">High</option>
            <option value="medium" className="text-slate-900">Medium</option>
            <option value="low" className="text-slate-900">Low</option>
          </select>

          <div className="flex rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden text-xs">
            <button onClick={() => setView('kanban')} className={`px-3 py-2 flex items-center gap-1 ${view === 'kanban' ? 'bg-indigo-600 text-white' : ''}`}>
              <Columns3 className="w-3.5 h-3.5" /> Board
            </button>
            <button onClick={() => setView('list')} className={`px-3 py-2 flex items-center gap-1 ${view === 'list' ? 'bg-indigo-600 text-white' : ''}`}>
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button onClick={() => setView('calendar')} className={`px-3 py-2 flex items-center gap-1 ${view === 'calendar' ? 'bg-indigo-600 text-white' : ''}`}>
              <CalIcon className="w-3.5 h-3.5" /> Calendar
            </button>
          </div>

          {user?.role !== 'employee' && (
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Assign Task
            </button>
          )}
        </div>
      </div>

      {view === 'kanban' && (
        <DndContext onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                col={col}
                tasks={tasks.filter((t) => t.status === col.id)}
                onSelect={setSelectedTask}
                isAdmin={isAdmin}
              />
            ))}
          </div>
        </DndContext>
      )}

      {view === 'list' && (
        <div className={`rounded-2xl overflow-hidden ${cardBg}`}>
          <table className="w-full text-xs text-left">
            <thead className="uppercase border-b border-slate-200 dark:border-white/10 opacity-70">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Assignee</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/10">
              {tasks.map((t) => (
                <tr key={t._id} onClick={() => setSelectedTask(t)} className="cursor-pointer hover:bg-slate-500/5">
                  <td className="px-4 py-3 font-mono">{t.taskCode}</td>
                  <td className="px-4 py-3 font-semibold">{t.title}</td>
                  <td className="px-4 py-3">{t.assignedTo?.fullName}</td>
                  <td className="px-4 py-3 uppercase">{t.priority}</td>
                  <td className="px-4 py-3 capitalize">{t.status.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3">{formatDate(t.deadline)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === 'calendar' && (
        <div className={`rounded-2xl p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 ${cardBg}`}>
          {tasks.map((t) => (
            <div key={t._id} onClick={() => setSelectedTask(t)} className="p-4 rounded-xl border border-slate-200/50 dark:border-white/10 cursor-pointer hover:border-indigo-500">
              <p className="text-xs font-mono text-indigo-400">{formatDate(t.deadline)} • {t.taskCode}</p>
              <p className="font-semibold text-sm mt-1">{t.title}</p>
              <p className="text-xs opacity-70 mt-1 capitalize">{t.status.replace(/_/g, ' ')} • {t.assignedTo?.fullName}</p>
            </div>
          ))}
        </div>
      )}

      {/* Task Detail Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <span className="font-mono text-xs text-indigo-500">{selectedTask.taskCode}</span>
                <h3 className="font-display font-bold text-lg">{selectedTask.title}</h3>
              </div>
              <button onClick={() => setSelectedTask(null)} className="text-xs px-2.5 py-1 rounded-lg border">Close</button>
            </div>
            <p className="text-xs opacity-80">{selectedTask.description}</p>
            <div className="flex flex-wrap gap-2 text-xs">
              {selectedTask.status === 'todo' && (
                <button
                  onClick={() => updateStatus.mutate({ id: selectedTask._id, payload: { status: 'accepted' } })}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                >
                  Accept Task
                </button>
              )}
              {['todo', 'accepted'].includes(selectedTask.status) && (
                <button
                  onClick={() => updateStatus.mutate({ id: selectedTask._id, payload: { status: 'in_progress' } })}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
                >
                  Start Work
                </button>
              )}
              {selectedTask.status === 'in_progress' && (
                <button
                  onClick={() =>
                    updateStatus.mutate({
                      id: selectedTask._id,
                      payload: { status: 'submitted_for_review', completionNotes: 'Completed and verified checklist.' },
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                >
                  Submit for Verification
                </button>
              )}
              {selectedTask.status === 'submitted_for_review' && user?.role !== 'employee' && (
                <>
                  <button
                    onClick={() => updateStatus.mutate({ id: selectedTask._id, payload: { status: 'verified_completed' } })}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verify & Complete
                  </button>
                  <button
                    onClick={() =>
                      updateStatus.mutate({
                        id: selectedTask._id,
                        payload: { status: 'in_progress', rejectionFeedback: 'Please double-check item quantities.' },
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Return with Feedback
                  </button>
                </>
              )}
            </div>

            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-bold flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> Comments</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                {(selectedTask.comments || []).map((c, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-slate-500/5">
                    <span className="font-semibold">{c.author?.fullName || 'User'}: </span>
                    <span>{c.text}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 px-3 py-1.5 rounded-lg border bg-transparent text-xs"
                />
                <button
                  onClick={() => commentText.trim() && addComment.mutate({ id: selectedTask._id, text: commentText })}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                >
                  Post
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); createTask.mutate(form); }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-6 space-y-3 text-sm"
          >
            <h3 className="font-display font-bold text-lg">Assign Operational Task</h3>
            <input required placeholder="Task Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <textarea rows={2} placeholder="Instructions" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent" />
            <select required value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent">
              <option value="" className="text-slate-900">Select Employee</option>
              {employees.map((e) => <option key={e._id} value={e._id} className="text-slate-900">{e.fullName} ({e.employeeCode})</option>)}
            </select>
            <select required value={form.warehouse} onChange={(e) => setForm({ ...form, warehouse: e.target.value })} className="w-full px-3 py-2 rounded-xl border bg-transparent">
              <option value="" className="text-slate-900">Select Warehouse</option>
              {warehouses.map((w) => <option key={w._id} value={w._id} className="text-slate-900">{w.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="px-3 py-2 rounded-xl border bg-transparent">
                <option value="low" className="text-slate-900">Low</option>
                <option value="medium" className="text-slate-900">Medium</option>
                <option value="high" className="text-slate-900">High</option>
                <option value="urgent" className="text-slate-900">Urgent</option>
              </select>
              <input required type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="px-3 py-2 rounded-xl border bg-transparent" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border text-xs">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">Assign Task</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
