import { prisma } from '../config/prisma.js';
import { D } from '../utils/money.js';
import { istToday } from '../utils/time.js';

const r2 = (x) => Math.round(x * 100) / 100;
const pct = (a, b) => (b ? r2((a / b) * 100) : 0);
const stockInclude = { stock: { select: { id: true, symbol: true, name: true, lastPrice: true, prevClose: true, dataSource: true, sector: { select: { name: true } } } } };

async function getPortfolio(userId) {
  return (await prisma.portfolio.findUnique({ where: { userId } })) ?? prisma.portfolio.create({ data: { userId } });
}

export async function getHoldings(userId) {
  const p = await getPortfolio(userId);
  const rows = await prisma.holding.findMany({ where: { portfolioId: p.id, quantity: { gt: 0 } }, include: stockInclude });
  return rows.map((h) => {
    const avg = Number(h.avgPrice), last = Number(h.stock.lastPrice), prev = Number(h.stock.prevClose ?? last);
    const invested = r2(avg * h.quantity), current = r2(last * h.quantity);
    return {
      id: h.id, stockId: h.stockId, symbol: h.stock.symbol, name: h.stock.name, sector: h.stock.sector?.name ?? 'Other',
      quantity: h.quantity, avgPrice: avg, lastPrice: last, invested, current,
      pnl: r2(current - invested), pnlPct: pct(current - invested, invested),
      dayPnl: r2((last - prev) * h.quantity), dataSource: h.stock.dataSource,
    };
  });
}

export async function getPositions(userId) {
  const p = await getPortfolio(userId);
  const rows = await prisma.position.findMany({ where: { portfolioId: p.id, tradingDay: istToday() }, include: stockInclude });
  return rows.map((x) => {
    const net = x.buyQty - x.sellQty, last = Number(x.stock.lastPrice), buyAvg = Number(x.buyAvg);
    const unrealized = net > 0 ? r2((last - buyAvg) * net) : 0;
    return {
      id: x.id, stockId: x.stockId, symbol: x.stock.symbol, name: x.stock.name, productType: x.productType,
      buyQty: x.buyQty, sellQty: x.sellQty, netQty: net, buyAvg, sellAvg: Number(x.sellAvg), lastPrice: last,
      realizedPnl: Number(x.realizedPnl), unrealizedPnl: unrealized, totalPnl: r2(Number(x.realizedPnl) + unrealized),
    };
  });
}

export async function summary(userId) {
  const [holdings, positions, realized] = await Promise.all([
    getHoldings(userId), getPositions(userId),
    prisma.trade.aggregate({ where: { order: { userId } }, _sum: { realizedPnl: true } }),
  ]);
  const invested = r2(holdings.reduce((a, h) => a + h.invested, 0));
  const current = r2(holdings.reduce((a, h) => a + h.current, 0));
  const dayPnl = r2(holdings.reduce((a, h) => a + h.dayPnl, 0));
  const unrealizedPnl = r2(current - invested);

  const bySector = new Map(), byStock = [];
  for (const h of holdings) {
    bySector.set(h.sector, (bySector.get(h.sector) ?? 0) + h.current);
    byStock.push({ name: h.symbol, value: h.current });
  }
  await snapshot(userId, invested, current);
  return {
    summary: {
      invested, current, unrealizedPnl, returnsPct: pct(unrealizedPnl, invested), dayPnl,
      dayPnlPct: pct(dayPnl, current - dayPnl), realizedPnl: Number(realized._sum.realizedPnl ?? D(0)),
      positionsPnl: r2(positions.reduce((a, p) => a + p.totalPnl, 0)),
    },
    allocation: { byStock, bySector: [...bySector].map(([name, value]) => ({ name, value: r2(value) })) },
    holdings, positions,
  };
}

// One snapshot per day (updated each time the portfolio is viewed or traded) feeds the performance chart.
async function snapshot(userId, invested, current) {
  const p = await getPortfolio(userId);
  const date = istToday();
  await prisma.portfolioSnapshot.upsert({
    where: { portfolioId_date: { portfolioId: p.id, date } },
    update: { investedValue: invested, currentValue: current },
    create: { portfolioId: p.id, date, investedValue: invested, currentValue: current },
  });
}

const RANGES = { '1W': 7, '1M': 30, '3M': 90, '6M': 180, '1Y': 365 };
export async function performance(userId, range = '1M') {
  const p = await getPortfolio(userId);
  const days = RANGES[range];
  const rows = await prisma.portfolioSnapshot.findMany({
    where: { portfolioId: p.id, ...(days ? { date: { gte: new Date(Date.now() - days * 86400000) } } : {}) }, orderBy: { date: 'asc' },
  });
  return rows.map((r) => ({ date: r.date, invested: Number(r.investedValue), value: Number(r.currentValue) }));
}
