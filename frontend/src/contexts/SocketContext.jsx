import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

const SocketContext = createContext({
  socket: null,
  onlineUserIds: [],
  connected: false,
});

export const SocketProvider = ({ children }) => {
  const { user, accessToken } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!user || !accessToken) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setConnected(false);
      return;
    }

    const s = io('/', {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    s.on('presence:update', ({ onlineUserIds: ids }) => {
      setOnlineUserIds(ids || []);
    });

    s.on('notification:new', (notif) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast(notif.title, {
        description: notif.message,
      });
    });

    s.on('message:new', (msg) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['messages', msg.conversation] });
    });

    setSocket(s);

    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user?._id, accessToken]);

  return (
    <SocketContext.Provider value={{ socket, onlineUserIds, connected }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
