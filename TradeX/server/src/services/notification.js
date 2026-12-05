import { prisma } from '../config/prisma.js';
import { emitToUser } from '../sockets/index.js';
import { AppError } from '../utils/AppError.js';

export async function notify(userId, type, title, body) {
  const n = await prisma.notification.create({ data: { userId, type, title, body } });
  emitToUser(userId, 'notification:new', n);
  return n;
}

export async function listNotifications(userId, { page = 1, limit = 20, unreadOnly = false } = {}) {
  const where = { userId, ...(unreadOnly ? { isRead: false } : {}) };
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);
  return { items, total, unread, page, limit };
}

export async function markRead(userId, id) {
  const r = await prisma.notification.updateMany({ where: { id, userId }, data: { isRead: true } });
  if (!r.count) throw AppError.notFound('Notification not found');
}

export const markAllRead = (userId) =>
  prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });

export async function getPreferences(userId) {
  const p = await prisma.notificationPreference.findUnique({ where: { userId } });
  return p ?? { inApp: {}, email: {} };
}
export const savePreferences = (userId, { inApp, email }) =>
  prisma.notificationPreference.upsert({
    where: { userId },
    update: { inApp, email },
    create: { userId, inApp, email },
  });
