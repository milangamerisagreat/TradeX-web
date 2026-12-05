import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';

const r2 = (n) => Math.round(n * 100) / 100;

// Demo market-data provider: a random-walk simulator over the seeded prices.
// EVERYTHING it produces is fake and is stored with dataSource = DEMO (the UI shows a DEMO badge).
export function createDemoProvider() {
  const state = new Map(); // stockId -> live quote state
  let indices = [
    { code: 'NIFTY50', name: 'NIFTY 50', value: 22000, prev: 21900 },
    { code: 'SENSEX', name: 'SENSEX', value: 72500, prev: 72200 },
    { code: 'BANKNIFTY', name: 'BANK NIFTY', value: 47000, prev: 46800 },
    { code: 'NIFTYIT', name: 'NIFTY IT', value: 35000, prev: 34800 },
  ];
  let timer = null;
  let tickCount = 0;

  async function loadStocks() {
    const stocks = await prisma.stock.findMany({ where: { isActive: true, dataSource: 'DEMO', lastPrice: { not: null } } });
    for (const s of stocks) {
      if (state.has(s.id)) continue;
      const price = Number(s.lastPrice);
      state.set(s.id, {
        stockId: s.id, symbol: s.symbol, price,
        prevClose: Number(s.prevClose ?? price), openPrice: Number(s.openPrice ?? price),
        dayHigh: Number(s.dayHigh ?? price), dayLow: Number(s.dayLow ?? price), volume: Number(s.volume ?? 0),
      });
    }
  }

  function step() {
    const quotes = [];
    for (const q of state.values()) {
      q.price = Math.max(1, r2(q.price * (1 + (Math.random() - 0.5) * 0.004))); // about +/-0.2% per tick
      q.dayHigh = Math.max(q.dayHigh, q.price);
      q.dayLow = Math.min(q.dayLow, q.price);
      q.volume += Math.floor(Math.random() * 4900) + 100;
      quotes.push({
        stockId: q.stockId, symbol: q.symbol, lastPrice: q.price, prevClose: q.prevClose,
        openPrice: q.openPrice, dayHigh: q.dayHigh, dayLow: q.dayLow, volume: q.volume, dataSource: 'DEMO',
      });
    }
    indices = indices.map((i) => ({ ...i, value: r2(i.value * (1 + (Math.random() - 0.5) * 0.002)) }));
    return {
      quotes,
      indices: indices.map((i) => ({ code: i.code, name: i.name, value: i.value, change: r2(i.value - i.prev), changePct: r2(((i.value - i.prev) / i.prev) * 100), dataSource: 'DEMO' })),
    };
  }

  return {
    name: 'demo',
    async start(onTick) {
      await loadStocks();
      timer = setInterval(async () => {
        try {
          if (++tickCount % 20 === 0) await loadStocks(); // pick up stocks admins added meanwhile
          await onTick(step());
        } catch (e) {
          console.error('[demoProvider] tick failed:', e.message);
        }
      }, env.marketPollMs);
      console.log(`[market] demo provider running (${state.size} stocks, every ${env.marketPollMs}ms)`);
    },
    stop() { clearInterval(timer); },
  };
}
