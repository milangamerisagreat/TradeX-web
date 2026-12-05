import { prisma } from '../../config/prisma.js';
import { env, isPlaceholder } from '../../config/env.js';

/**
 * ============================================================================
 *  REAL MARKET DATA PROVIDER (TEMPLATE: YOU MUST ADAPT THIS FILE)
 * ============================================================================
 *  Enable with MARKET_DATA_PROVIDER=real in server/.env and fill in:
 *    MARKET_DATA_API_KEY   -> your provider API key      (placeholder in .env.example)
 *    MARKET_DATA_BASE_URL  -> your provider's base URL   (placeholder in .env.example)
 *
 *  Before choosing a provider, check its CURRENT pricing, rate limits, and whether it covers
 *  NSE/BSE. Indian exchange data is often restricted or paid. Never scrape sites that forbid it.
 *
 *  What to change: buildUrl() and mapResponse() below. mapResponse must return an array of
 *    { stockId, symbol, lastPrice, prevClose, openPrice, dayHigh, dayLow, volume, dataSource: 'LIVE' }
 * ============================================================================
 */
function buildUrl(symbols) {
  // PLACEHOLDER: replace with the real endpoint & query format of your provider.
  return `${env.marketBaseUrl}/quotes?symbols=${encodeURIComponent(symbols.join(','))}&apikey=${env.marketApiKey}`;
}

function mapResponse(/* json, stocksBySymbol */) {
  // PLACEHOLDER: translate the provider's JSON into the quote shape described above.
  throw new Error('realProvider.mapResponse() is not implemented yet. See comments in realProvider.js');
}

export function createRealProvider() {
  let timer = null;
  return {
    name: 'real',
    async start(onTick) {
      if (isPlaceholder(env.marketApiKey) || isPlaceholder(env.marketBaseUrl)) {
        console.warn('[market] MARKET_DATA_PROVIDER=real but MARKET_DATA_API_KEY / MARKET_DATA_BASE_URL are placeholders. No prices will update.');
        return;
      }
      const poll = async () => {
        try {
          const stocks = await prisma.stock.findMany({ where: { isActive: true } });
          const bySymbol = new Map(stocks.map((s) => [s.symbol, s]));
          const res = await fetch(buildUrl([...bySymbol.keys()]));
          if (res.status === 429) return console.warn('[market] provider rate limit hit, skipping this poll');
          if (!res.ok) return console.warn(`[market] provider responded ${res.status}`);
          const quotes = mapResponse(await res.json(), bySymbol);
          await onTick({ quotes, indices: undefined });
        } catch (e) {
          console.error('[realProvider] poll failed:', e.message);
        }
      };
      // Poll no faster than your plan allows. Raise MARKET_POLL_INTERVAL_MS if you see 429s.
      timer = setInterval(poll, Math.max(env.marketPollMs, 15000));
      poll();
    },
    stop() { clearInterval(timer); },
  };
}
