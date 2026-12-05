import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { getProvider } from '../services/providers/index.js';
import { broadcast } from '../sockets/index.js';
import { isMarketOpen, istMinutesOfDay, istToday } from '../utils/time.js';
import { matchOpenOrders, squareOffAll } from '../services/order.js';
import { checkAlerts } from '../services/alert.js';
import { getBroker } from '../services/broker/index.js';

let latestIndices = [];
export const getIndices = () => latestIndices;

let busy = false; // never let two ticks overlap
let lastSquareOff = null;

// Called by the provider on every price update.
async function handleTick({ quotes, indices }) {
  if (busy || !isMarketOpen()) return;
  busy = true;
  try {
    if (indices) latestIndices = indices;
    await prisma.$transaction(
      quotes.map((q) =>
        prisma.stock.update({
          where: { id: q.stockId },
          data: {
            lastPrice: q.lastPrice, prevClose: q.prevClose, openPrice: q.openPrice, dayHigh: q.dayHigh, dayLow: q.dayLow,
            volume: BigInt(Math.round(q.volume)), quoteUpdatedAt: new Date(), dataSource: q.dataSource ?? 'DEMO',
          },
        })
      )
    );
    broadcast('price:batch', {
      at: new Date(), indices: latestIndices,
      quotes: quotes.map((q) => ({
        stockId: q.stockId, symbol: q.symbol, lastPrice: q.lastPrice, prevClose: q.prevClose,
        change: Math.round((q.lastPrice - q.prevClose) * 100) / 100,
        changePct: q.prevClose ? Math.round(((q.lastPrice - q.prevClose) / q.prevClose) * 10000) / 100 : 0,
        dataSource: q.dataSource ?? 'DEMO',
      })),
    });
    if (!getBroker().isLive) await matchOpenOrders(); // in live mode the exchange matches orders
    await checkAlerts(quotes);
    await maybeSquareOff();
  } catch (e) {
    console.error('[feed] tick failed:', e);
  } finally {
    busy = false;
  }
}

// At 15:15 IST (only when real market hours are enforced) close intraday positions once per day.
async function maybeSquareOff() {
  if (getBroker().isLive || env.demoIgnoreMarketHours) return; // in demo mode use POST /api/v1/admin/square-off instead
  const day = istToday().toISOString();
  if (istMinutesOfDay() >= 15 * 60 + 15 && lastSquareOff !== day) {
    lastSquareOff = day;
    const n = await squareOffAll();
    console.log(`[feed] auto square-off done (${n} positions)`);
  }
}

export async function startMarketFeed() {
  await getProvider().start(handleTick);
}
