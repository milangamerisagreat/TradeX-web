
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { prisma } from '../config/prisma.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error('unauthorized'));
      }

      const payload = verifyAccessToken(token);

      if (!payload.sub || !payload.sid || !payload.exp) {
        return next(new Error('unauthorized'));
      }

      const session = await prisma.loginSession.findUnique({
        where: { id: payload.sid },
        select: {
          id: true,
          userId: true,
          revokedAt: true,
          user: {
            select: {
              status: true,
            },
          },
        },
      });

      if (
        !session ||
        session.userId !== payload.sub ||
        session.revokedAt ||
        session.user.status !== 'ACTIVE'
      ) {
        return next(new Error('unauthorized'));
      }

      socket.data.userId = payload.sub;
      socket.data.sessionId = payload.sid;
      socket.data.tokenExpiresAt = payload.exp;

      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);

    const remainingMs =
      socket.data.tokenExpiresAt * 1000 - Date.now();

    const expiryTimer = setTimeout(() => {
      socket.disconnect(true);
    }, Math.max(remainingMs, 0));

    socket.on('disconnect', () => {
      clearTimeout(expiryTimer);
    });
  });

  return io;
}

export const emitToUser = (userId, event, payload) =>
  io?.to(`user:${userId}`).emit(event, payload);

export const broadcast = (event, payload) =>
  io?.emit(event, payload);

// Call this after revoking a login session.
export const disconnectSessionSockets = (sessionId) => {
  if (!io) return;

  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.sessionId === sessionId) {
      socket.disconnect(true);
    }
  }
};

// Call this after deactivating a user account.
export const disconnectUserSockets = (userId) => {
  if (!io) return;

  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.userId === userId) {
      socket.disconnect(true);
    }
  }
};
