import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { D } from '../utils/money.js';
import { shape } from './stock.js';
import { squareOffAll } from './order.js';
import { disconnectUserSockets } from '../sockets/index.js';

export async function audit(actorId, action, entityType, entityId, metadata, ipAddress) {
  await prisma.auditLog.create({ data: { actorId, action, entityType, entityId, metadata, ipAddress } });
}

export async function overview() {
  const since = new Date(Date.now() - 7 * 86400000);
  const [users, active, newUsers, orders, executed, trades] = await Promise.all([
    prisma.user.count(), prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.order.count(), prisma.order.count({ where: { status: 'EXECUTED' } }),
    prisma.trade.findMany({ select: { quantity: true, price: true } }), // fine at demo scale; use a SQL SUM or stored column later
  ]);
  const volume = trades.reduce((a, t) => a.plus(t.price.times(t.quantity)), D(0));
  return { users, activeUsers: active, newUsersLast7Days: newUsers, totalOrders: orders, executedOrders: executed, tradedVolume: volume, system: { status: 'ok', uptimeSeconds: Math.round(process.uptime()) } };
}

export async function listUsers({ q, role, status, page = 1, limit = 20 }) {
  const where = {
    ...(role ? { role } : {}), ...(status ? { status } : {}),
    ...(q ? { OR: [{ email: { contains: q, mode: 'insensitive' } }, { profile: { fullName: { contains: q, mode: 'insensitive' } } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      select: { id: true, email: true, role: true, status: true, emailVerified: true, createdAt: true, profile: { select: { fullName: true } }, _count: { select: { orders: true } } } }),
    prisma.user.count({ where }),
  ]);
  return { items, total, page, limit };
}

export async function setUserStatus(actor, id, status, ip) {
  if (id === actor.id) {
    throw AppError.badRequest('You cannot change your own status');
  }

  const target = await prisma.user.findUnique({
    where: { id },
  });

  if (!target) {
    throw AppError.notFound('User not found');
  }

  if (
    target.role === 'SUPER_ADMIN' &&
    actor.role !== 'SUPER_ADMIN'
  ) {
    throw AppError.forbidden();
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: { status },
    });

    if (status !== 'ACTIVE') {
      await tx.loginSession.updateMany({
        where: {
          userId: id,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });

      await tx.refreshToken.updateMany({
        where: {
          userId: id,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
    }
  });

  if (status !== 'ACTIVE') {
    disconnectUserSockets(id);
  }

  await audit(
    actor.id,
    'USER_STATUS_CHANGED',
    'User',
    id,
    { from: target.status, to: status },
    ip
  );
}

export async function setUserRole(actor, id, role, ip) {
  if (actor.role !== 'SUPER_ADMIN') throw AppError.forbidden('Only a SUPER_ADMIN can change roles');
  if (id === actor.id) throw AppError.badRequest('You cannot change your own role');
  const target = await prisma.user.update({ where: { id }, data: { role } });
  await audit(actor.id, 'USER_ROLE_CHANGED', 'User', id, { to: role }, ip);
  return target.id;
}

export async function listStocksAdmin({ q, page = 1, limit = 25 }) {
  const where = q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { symbol: { contains: q, mode: 'insensitive' } }] } : {};
  const [rows, total] = await Promise.all([
    prisma.stock.findMany({ where, include: { exchange: true, sector: true }, orderBy: { symbol: 'asc' }, skip: (page - 1) * limit, take: limit }),
    prisma.stock.count({ where }),
  ]);
  return { items: rows.map(shape), total, page, limit };
}

// Admins manage stock METADATA only. Prices come from the market-data provider, never from a form.
export async function createStock(actor, data, ip) {
  const exchange = await prisma.exchange.findUnique({ where: { code: data.exchange } });
  const { exchange: _e, initialPrice, ...rest } = data;
  const s = await prisma.stock.create({
    data: { ...rest, exchangeId: exchange.id, dataSource: 'DEMO', lastPrice: initialPrice, prevClose: initialPrice, openPrice: initialPrice, dayHigh: initialPrice, dayLow: initialPrice, volume: 0 },
  });
  await audit(actor.id, 'STOCK_CREATED', 'Stock', s.id, { symbol: s.symbol }, ip);
  return s;
}

export async function updateStock(actor, id, data, ip) {
  const s = await prisma.stock.update({ where: { id }, data });
  await audit(actor.id, 'STOCK_UPDATED', 'Stock', id, data, ip);
  return s;
}

export async function deleteStock(actor, id, ip) {
  await prisma.stock.delete({ where: { id } }); // fails with IN_USE (409) if orders/holdings reference it: deactivate instead
  await audit(actor.id, 'STOCK_DELETED', 'Stock', id, null, ip);
}

export async function listOrdersAdmin({ status, userId, stockId, page = 1, limit = 25 }) {
  const where = { ...(status ? { status } : {}), ...(userId ? { userId } : {}), ...(stockId ? { stockId } : {}) };
  const [items, total] = await Promise.all([
    prisma.order.findMany({ where, orderBy: { placedAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      include: { stock: { select: { symbol: true } }, user: { select: { email: true } } } }),
    prisma.order.count({ where }),
  ]);
  return { items, total, page, limit };
}

export const listAuditLogs = ({ page = 1, limit = 30 }) =>
  prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: { actor: { select: { email: true } } } });

export async function manualSquareOff(actor, ip) {
  const n = await squareOffAll();
  await audit(actor.id, 'SQUARE_OFF_TRIGGERED', 'System', null, { positions: n }, ip);
  return { positionsClosed: n };
}
