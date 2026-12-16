import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Send, Paperclip, MessageSquarePlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { useSocket } from '../../contexts/SocketContext';
import { formatDateTime } from '../../utils/format';

export const MessagesPage = ({ portal = 'admin' }) => {
  const user = useSelector((s) => s.auth.user);
  const { socket, onlineUserIds } = useSocket();
  const queryClient = useQueryClient();
  const isAdmin = portal === 'admin';

  const [activeConv, setActiveConv] = useState(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [typingUser, setTypingUser] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await api.get('/comm/conversations')).data.data,
  });

  const { data: directory = [] } = useQuery({
    queryKey: ['chat-directory'],
    queryFn: async () => (await api.get('/users?limit=100')).data.data,
  });

  const { data: messages = [] } = useQuery({
    queryKey: ['messages', activeConv?._id],
    queryFn: async () => (await api.get(`/comm/conversations/${activeConv._id}/messages`)).data.data,
    enabled: Boolean(activeConv?._id),
  });

  useEffect(() => {
    if (!activeConv && conversations.length > 0) {
      setActiveConv(conversations[0]);
    }
  }, [conversations, activeConv]);

  useEffect(() => {
    if (!socket || !activeConv?._id) return;
    socket.emit('conversation:join', activeConv._id);
    socket.emit('message:read', { conversationId: activeConv._id });

    const onTyping = (payload) => {
      if (payload.conversationId === activeConv._id && payload.userId !== user?._id) {
        setTypingUser(payload.isTyping ? `${payload.userName} is typing...` : '');
      }
    };
    socket.on('typing:update', onTyping);
    return () => socket.off('typing:update', onTyping);
  }, [socket, activeConv?._id, user?._id]);

  const sendMessage = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('text', text);
      if (file) fd.append('attachment', file);
      return api.post(`/comm/conversations/${activeConv._id}/messages`, fd);
    },
    onSuccess: () => {
      setText('');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['messages', activeConv._id] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      socket?.emit('typing:stop', { conversationId: activeConv._id });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to send'),
  });

  const startChat = useMutation({
    mutationFn: (recipientId) => api.post('/comm/conversations', { type: 'direct', recipientId }),
    onSuccess: (res) => {
      setActiveConv(res.data.data);
      setShowNewChat(false);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Cannot start conversation'),
  });

  const startGroup = useMutation({
    mutationFn: () => api.post('/comm/conversations', { type: 'warehouse_group' }),
    onSuccess: (res) => {
      setActiveConv(res.data.data);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  const cardBg = isAdmin
    ? 'glass-admin text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800';

  const getConvTitle = (c) => {
    if (c.type === 'warehouse_group') return c.name || 'Warehouse Channel';
    const other = c.participants?.find((p) => p._id !== user?._id);
    return other?.fullName || 'Direct Message';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl">Internal Messaging</h1>
          <p className="text-xs opacity-70">Authorized real-time communication with typing indicators & attachments.</p>
        </div>
        <div className="flex gap-2">
          {user?.assignedWarehouse && (
            <button onClick={() => startGroup.mutate()} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Warehouse Channel
            </button>
          )}
          <button onClick={() => setShowNewChat(true)} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5">
            <MessageSquarePlus className="w-3.5 h-3.5" /> New Chat
          </button>
        </div>
      </div>

      <div className={`rounded-2xl overflow-hidden grid md:grid-cols-12 h-[600px] ${cardBg}`}>
        {/* Sidebar */}
        <div className="md:col-span-4 border-r border-slate-200/40 dark:border-white/10 overflow-y-auto divide-y divide-slate-200/30 dark:divide-white/5">
          {conversations.map((c) => {
            const other = c.participants?.find((p) => p._id !== user?._id);
            const isOnline = other && onlineUserIds.includes(other._id);
            return (
              <button
                key={c._id}
                onClick={() => setActiveConv(c)}
                className={`w-full text-left p-4 hover:bg-indigo-500/10 transition ${
                  activeConv?._id === c._id ? 'bg-indigo-500/15' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                    {getConvTitle(c)}
                  </span>
                  {c.unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                      {c.unreadCount}
                    </span>
                  )}
                </div>
                <p className="text-xs opacity-60 truncate mt-1">{c.lastMessage?.text || 'No messages yet'}</p>
              </button>
            );
          })}
        </div>

        {/* Chat Area */}
        <div className="md:col-span-8 flex flex-col h-full">
          {activeConv ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200/40 dark:border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-sm">{getConvTitle(activeConv)}</h3>
                  <p className="text-[11px] text-emerald-500">{typingUser || 'Real-time Socket.IO connected'}</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m) => {
                  const mine = String(m.sender?._id || m.sender) === String(user?._id);
                  return (
                    <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                          mine ? 'bg-indigo-600 text-white' : 'bg-slate-500/15'
                        }`}
                      >
                        {!mine && <p className="font-bold text-[10px] opacity-75">{m.sender?.fullName} ({m.sender?.role})</p>}
                        {m.text && <p>{m.text}</p>}
                        {m.attachments?.map((att, idx) => (
                          <a key={idx} href={att.url} target="_blank" rel="noreferrer" className="block underline text-[11px]">
                            📎 {att.name}
                          </a>
                        ))}
                        <p className="text-[10px] opacity-60 text-right">{formatDateTime(m.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim() || file) sendMessage.mutate();
                }}
                className="p-3 border-t border-slate-200/40 dark:border-white/10 flex items-center gap-2"
              >
                <label className="p-2 rounded-xl hover:bg-slate-500/10 cursor-pointer">
                  <Paperclip className="w-4 h-4" />
                  <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
                </label>
                <input
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    socket?.emit('typing:start', { conversationId: activeConv._id });
                  }}
                  placeholder={file ? `Attached: ${file.name}` : 'Type a message...'}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
                <button type="submit" className="p-2.5 rounded-xl bg-indigo-600 text-white">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs opacity-60">
              Select a conversation or start a new chat.
            </div>
          )}
        </div>
      </div>

      {showNewChat && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-bold text-base">Start Authorized Direct Message</h3>
              <button onClick={() => setShowNewChat(false)} className="text-xs px-2 py-1 border rounded-lg">Close</button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y">
              {directory
                .filter((u) => u._id !== user?._id)
                .map((u) => (
                  <button
                    key={u._id}
                    onClick={() => startChat.mutate(u._id)}
                    className="w-full text-left py-2.5 px-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-xs"
                  >
                    <span>
                      <span className="font-semibold">{u.fullName}</span>
                      <span className="opacity-60 ml-2 capitalize">({u.role})</span>
                    </span>
                    <span className="font-mono opacity-60">{u.employeeCode}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
