import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { notify } from './notification.js';
import { emitToUser } from '../sockets/index.js';

export const listAlerts = (userId) =>
  prisma.priceAlert.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, include: { stock: { select: { symbol: true, name: true, lastPrice: true } } } });

export async function createAlert(userId, { stockId, condition, targetPrice }) {
  const stock = await prisma.stock.findUnique({ where: { id: stockId } });
  if (!stock) throw AppError.notFound('Stock not found');
  return prisma.priceAlert.create({ data: { userId, stockId, condition, targetPrice } });
}

export async function deleteAlert(userId, id) {
  const r = await prisma.priceAlert.deleteMany({ where: { id, userId } });
  if (!r.count) throw AppError.notFound('Alert not found');
}

// Called on every price tick by the market feed.
export async function checkAlerts(quotes) {
  const prices = new Map(quotes.map((q) => [q.stockId, q.lastPrice]));
  const alerts = await prisma.priceAlert.findMany({
    where: { isActive: true, stockId: { in: [...prices.keys()] } }, include: { stock: { select: { symbol: true } } },
  });
  for (const a of alerts) {
    const p = prices.get(a.stockId);
    const target = Number(a.targetPrice);
    const hit = a.condition === 'ABOVE' ? p >= target : p <= target;
    if (!hit) continue;
    const claimed = await prisma.priceAlert.updateMany({ where: { id: a.id, isActive: true }, data: { isActive: false, triggeredAt: new Date() } });
    if (!claimed.count) continue;
    const text = `${a.stock.symbol} is ${a.condition === 'ABOVE' ? 'at or above' : 'at or below'} ${target.toFixed(2)} (now ${p.toFixed(2)})`;
    await notify(a.userId, 'PRICE_ALERT', 'Price alert triggered', text);
    emitToUser(a.userId, 'alert:triggered', { alertId: a.id, symbol: a.stock.symbol, price: p });
  }
}
