import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

const n = (v) => (v === null || v === undefined ? null : Number(v));

// Converts a Prisma Stock row (Decimals/BigInt) to plain JSON numbers and adds change figures.
export function shape(s) {
  const last = n(s.lastPrice), prev = n(s.prevClose);
  const change = last !== null && prev ? Math.round((last - prev) * 100) / 100 : 0;
  const changePct = prev ? Math.round(((last - prev) / prev) * 10000) / 100 : 0;
  return {
    id: s.id, symbol: s.symbol, name: s.name, isin: s.isin,
    exchange: s.exchange?.code ?? undefined, sector: s.sector?.name ?? null, sectorId: s.sectorId,
    lastPrice: last, prevClose: prev, openPrice: n(s.openPrice), dayHigh: n(s.dayHigh), dayLow: n(s.dayLow),
    week52High: n(s.week52High), week52Low: n(s.week52Low), volume: n(s.volume),
    marketCap: n(s.marketCap), peRatio: n(s.peRatio), eps: n(s.eps), dividendYield: n(s.dividendYield),
    change, changePct, dataSource: s.dataSource, isActive: s.isActive, updatedAt: s.quoteUpdatedAt, createdAt: s.createdAt,
  };
}

const include = { exchange: true, sector: true };

// Catalog sizes here are small (tens to hundreds), so we filter/sort in JS after one query.
// For thousands of stocks, move change% into a stored column and sort in SQL.
export async function listStocks(q = {}) {
  const where = {
    isActive: true,
    ...(q.q ? { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { symbol: { contains: q.q, mode: 'insensitive' } }] } : {}),
    ...(q.sectorId ? { sectorId: q.sectorId } : {}),
    ...(q.exchange ? { exchange: { code: q.exchange } } : {}),
    ...(q.minPrice !== undefined || q.maxPrice !== undefined ? { lastPrice: { ...(q.minPrice !== undefined ? { gte: q.minPrice } : {}), ...(q.maxPrice !== undefined ? { lte: q.maxPrice } : {}) } } : {}),
    ...(q.minCap !== undefined || q.maxCap !== undefined ? { marketCap: { ...(q.minCap !== undefined ? { gte: q.minCap } : {}), ...(q.maxCap !== undefined ? { lte: q.maxCap } : {}) } } : {}),
  };
  let rows = (await prisma.stock.findMany({ where, include })).map(shape);

  if (q.minChange !== undefined) rows = rows.filter((r) => r.changePct >= q.minChange);
  if (q.maxChange !== undefined) rows = rows.filter((r) => r.changePct <= q.maxChange);

  const sorters = {
    price: (a, b) => a.lastPrice - b.lastPrice, marketCap: (a, b) => a.marketCap - b.marketCap,
    changePct: (a, b) => a.changePct - b.changePct, volume: (a, b) => a.volume - b.volume,
    name: (a, b) => a.name.localeCompare(b.name), recent: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  };
  const presets = {
    gainers: { sort: 'changePct', order: 'desc', filter: (r) => r.changePct > 0 },
    losers: { sort: 'changePct', order: 'asc', filter: (r) => r.changePct < 0 },
    active: { sort: 'volume', order: 'desc' },
    recent: { sort: 'recent', order: 'desc' },
    trending: { custom: (a, b) => Math.abs(b.changePct) * Math.log10(b.volume + 10) - Math.abs(a.changePct) * Math.log10(a.volume + 10) },
  };
  const p = presets[q.preset];
  if (p?.filter) rows = rows.filter(p.filter);
  if (p?.custom) rows.sort(p.custom);
  else {
    const key = q.sort ?? p?.sort ?? 'name';
    const dir = (q.order ?? p?.order ?? (key === 'name' ? 'asc' : 'desc')) === 'asc' ? 1 : -1;
    rows.sort((a, b) => dir * sorters[key](a, b));
  }

  const page = q.page ?? 1, limit = q.limit ?? 20;
  return { items: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit };
}

export async function getStock(id) {
  const s = await prisma.stock.findUnique({ where: { id }, include });
  if (!s) throw AppError.notFound('Stock not found');
  return shape(s);
}

export async function relatedStocks(id) {
  const s = await prisma.stock.findUnique({ where: { id } });
  if (!s) throw AppError.notFound('Stock not found');
  const rows = await prisma.stock.findMany({ where: { sectorId: s.sectorId, id: { not: id }, isActive: true }, include, take: 6 });
  return rows.map(shape);
}

const RANGES = { '1W': 7, '1M': 30, '3M': 90, '6M': 180, '1Y': 365, '5Y': 1825 };

export async function chart(id, range = '1M') {
  const stock = await prisma.stock.findUnique({ where: { id } });
  if (!stock) throw AppError.notFound('Stock not found');
  let rows;
  if (range === '1D') {
    rows = (await prisma.stockPrice.findMany({ where: { stockId: id, interval: 'M5' }, orderBy: { ts: 'desc' }, take: 80 })).reverse();
  } else {
    const days = RANGES[range];
    rows = await prisma.stockPrice.findMany({
      where: { stockId: id, interval: 'D1', ...(days ? { ts: { gte: new Date(Date.now() - days * 86400000) } } : {}) },
      orderBy: { ts: 'asc' },
    });
  }
  return {
    range, dataSource: stock.dataSource,
    points: rows.map((r) => ({ t: r.ts, o: n(r.open), h: n(r.high), l: n(r.low), c: n(r.close), v: n(r.volume) })),
  };
}

export const listSectors = () => prisma.sector.findMany({ orderBy: { name: 'asc' } });
