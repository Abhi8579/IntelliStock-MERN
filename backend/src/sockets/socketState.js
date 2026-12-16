let ioInstance = null;
const onlineUsers = new Map(); // userId -> Set<socketId>

export const setIO = (io) => {
  ioInstance = io;
};

export const getIO = () => ioInstance;

export const addUserSocket = (userId, socketId) => {
  const key = String(userId);
  if (!onlineUsers.has(key)) {
    onlineUsers.set(key, new Set());
  }
  onlineUsers.get(key).add(socketId);
};

export const removeUserSocket = (userId, socketId) => {
  const key = String(userId);
  const sockets = onlineUsers.get(key);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    onlineUsers.delete(key);
    return true; // user went completely offline
  }
  return false;
};

export const getOnlineUserIds = () => Array.from(onlineUsers.keys());
