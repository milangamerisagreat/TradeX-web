import { prisma } from '../config/prisma.js';
import { marketStatus } from '../utils/time.js';
import { shape } from './stock.js';
import { getIndices } from '../jobs/marketFeed.js';

export const status = () => marketStatus();
export const indices = () => getIndices();

export async function sectorPerformance() {
  const stocks = (await prisma.stock.findMany({ where: { isActive: true }, include: { sector: true } })).map(shape);
  const map = new Map();
  for (const s of stocks) {
    const k = s.sector ?? 'Other';
    const e = map.get(k) ?? { sector: k, sum: 0, count: 0 };
    e.sum += s.changePct; e.count += 1; map.set(k, e);
  }
  return [...map.values()].map((e) => ({ sector: e.sector, avgChangePct: Math.round((e.sum / e.count) * 100) / 100, stocks: e.count }))
    .sort((a, b) => b.avgChangePct - a.avgChangePct);
}
