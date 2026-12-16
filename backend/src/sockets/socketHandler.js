import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { Conversation, Message, User } from '../models/index.js';
import { addUserSocket, getOnlineUserIds, removeUserSocket, setIO } from './socketState.js';

export const initSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  setIO(io);

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Socket authentication token missing'));
      }

      const decoded = jwt.verify(token, env.jwtAccessSecret);
      const user = await User.findById(decoded.sub).select('fullName role assignedWarehouse isActive isDeleted');
      if (!user || !user.isActive || user.isDeleted) {
        return next(new Error('User unauthorized'));
      }
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid socket authentication token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = String(socket.user._id);
    addUserSocket(userId, socket.id);

    socket.join(`user:${userId}`);
    socket.join(`role:${socket.user.role}`);
    if (socket.user.assignedWarehouse) {
      socket.join(`warehouse:${String(socket.user.assignedWarehouse)}`);
    }

    // Join authorized conversations only
    const convs = await Conversation.find({ participants: socket.user._id }).select('_id');
    for (const c of convs) {
      socket.join(`conv:${String(c._id)}`);
    }

    io.emit('presence:update', { onlineUserIds: getOnlineUserIds() });

    socket.on('conversation:join', async (conversationId) => {
      const conv = await Conversation.findOne({
        _id: conversationId,
        participants: socket.user._id,
      }).select('_id');
      if (conv) {
        socket.join(`conv:${String(conv._id)}`);
      }
    });

    socket.on('typing:start', async ({ conversationId }) => {
      const conv = await Conversation.findOne({
        _id: conversationId,
        participants: socket.user._id,
      }).select('_id');
      if (conv) {
        socket.to(`conv:${conversationId}`).emit('typing:update', {
          conversationId,
          userId,
          userName: socket.user.fullName,
          isTyping: true,
        });
      }
    });

    socket.on('typing:stop', async ({ conversationId }) => {
      const conv = await Conversation.findOne({
        _id: conversationId,
        participants: socket.user._id,
      }).select('_id');
      if (conv) {
        socket.to(`conv:${conversationId}`).emit('typing:update', {
          conversationId,
          userId,
          userName: socket.user.fullName,
          isTyping: false,
        });
      }
    });

    socket.on('message:read', async ({ conversationId }) => {
      const conv = await Conversation.findOne({
        _id: conversationId,
        participants: socket.user._id,
      }).select('_id');
      if (!conv) return;
      await Message.updateMany(
        { conversation: conversationId, readBy: { $ne: socket.user._id } },
        { $addToSet: { readBy: socket.user._id } }
      );
      io.to(`conv:${conversationId}`).emit('message:read_ack', {
        conversationId,
        userId,
      });
    });

    socket.on('disconnect', () => {
      removeUserSocket(userId, socket.id);
      io.emit('presence:update', { onlineUserIds: getOnlineUserIds() });
    });
  });

  return io;
};
