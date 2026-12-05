// Seeds the database with: exchanges, sectors, 25 DEMO stocks (+ simulated price history),
// platform settings, an admin account and a demo investor account.
// EVERYTHING market-related here is simulated demo data, labelled dataSource = DEMO. Not real quotes.
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const r2 = (n) => Math.round(n * 100) / 100;
const rand = (a, b) => a + Math.random() * (b - a);

const SECTORS = ['IT', 'Banking', 'Energy', 'FMCG', 'Auto', 'Pharma', 'Telecom', 'Infrastructure', 'Finance', 'Consumer', 'Cement', 'Power'];

// [symbol, name, sector, illustrative base price]
const STOCKS = [
  ['RELIANCE', 'Reliance Industries', 'Energy', 2900], ['TCS', 'Tata Consultancy Services', 'IT', 3900],
  ['HDFCBANK', 'HDFC Bank', 'Banking', 1650], ['INFY', 'Infosys', 'IT', 1500],
  ['ICICIBANK', 'ICICI Bank', 'Banking', 1100], ['HINDUNILVR', 'Hindustan Unilever', 'FMCG', 2400],
  ['ITC', 'ITC', 'FMCG', 430], ['SBIN', 'State Bank of India', 'Banking', 780],
  ['BHARTIARTL', 'Bharti Airtel', 'Telecom', 1200], ['KOTAKBANK', 'Kotak Mahindra Bank', 'Banking', 1750],
  ['LT', 'Larsen & Toubro', 'Infrastructure', 3500], ['AXISBANK', 'Axis Bank', 'Banking', 1100],
  ['ASIANPAINT', 'Asian Paints', 'Consumer', 2900], ['MARUTI', 'Maruti Suzuki India', 'Auto', 11500],
  ['SUNPHARMA', 'Sun Pharmaceutical Industries', 'Pharma', 1550], ['TITAN', 'Titan Company', 'Consumer', 3600],
  ['WIPRO', 'Wipro', 'IT', 480], ['ULTRACEMCO', 'UltraTech Cement', 'Cement', 10500],
  ['NESTLEIND', 'Nestle India', 'FMCG', 2500], ['BAJFINANCE', 'Bajaj Finance', 'Finance', 6900],
  ['ONGC', 'Oil & Natural Gas Corporation', 'Energy', 270], ['NTPC', 'NTPC', 'Power', 340],
  ['POWERGRID', 'Power Grid Corporation of India', 'Power', 290], ['TATAMOTORS', 'Tata Motors', 'Auto', 950],
  ['HCLTECH', 'HCL Technologies', 'IT', 1600],
];

// Walks BACKWARDS from today's price so the history ends exactly at the current price.
function dailyCandles(endPrice, count) {
  const out = [];
  let close = endPrice;
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  for (let k = 0; out.length < count; k++) {
    const ts = new Date(today.getTime() - k * 86400000);
    if ([0, 6].includes(ts.getUTCDay())) continue; // skip weekends
    const prevClose = close / (1 + (Math.random() - 0.5) * 0.03);
    const open = prevClose * (1 + (Math.random() - 0.5) * 0.006);
    const high = Math.max(open, close) * (1 + Math.random() * 0.008);
    const low = Math.min(open, close) * (1 - Math.random() * 0.008);
    out.push({ ts, open: r2(open), high: r2(high), low: r2(low), close: r2(close), volume: BigInt(Math.floor(rand(2e5, 5e6))) });
    close = prevClose;
  }
  return out.reverse();
}

function intradayCandles(endPrice) {
  const start = new Date(); start.setUTCHours(3, 45, 0, 0); // 09:15 IST
  const closes = []; let c = endPrice;
  for (let i = 0; i < 75; i++) { closes.push(c); c = c / (1 + (Math.random() - 0.5) * 0.004); }
  closes.reverse();
  return closes.map((close, i) => {
    const open = i === 0 ? close : closes[i - 1];
    return { ts: new Date(start.getTime() + i * 300000), open: r2(open), high: r2(Math.max(open, close) * 1.0008), low: r2(Math.min(open, close) * 0.9992), close: r2(close), volume: BigInt(Math.floor(rand(1e4, 2e5))) };
  });
}

async function createUser({ email, password, fullName, role, funds }) {
  if (await prisma.user.findUnique({ where: { email } })) return console.log(`[seed] user exists: ${email}`);
  const user = await prisma.user.create({
    data: {
      email, role, emailVerified: true, passwordHash: await bcrypt.hash(password, 12),
      profile: { create: { fullName } }, portfolio: { create: {} }, watchlists: { create: { name: 'My Watchlist' } },
      notifPrefs: { create: { inApp: { ORDER: true, PRICE_ALERT: true, MARKET: true, PORTFOLIO: true, IPO: true, SYSTEM: true }, email: {} } },
      wallet: { create: { balance: funds } },
    },
    include: { wallet: true },
  });
  if (funds > 0) {
    await prisma.walletTransaction.create({ data: { walletId: user.wallet.id, direction: 'CREDIT', type: 'DEPOSIT', amount: funds, balanceAfter: funds, description: 'Seed virtual funds (simulated)' } });
  }
  console.log(`[seed] created ${role}: ${email}`);
  return user;
}

async function main() {
  const nse = await prisma.exchange.upsert({ where: { code: 'NSE' }, update: {}, create: { code: 'NSE', name: 'National Stock Exchange of India' } });
  await prisma.exchange.upsert({ where: { code: 'BSE' }, update: {}, create: { code: 'BSE', name: 'Bombay Stock Exchange' } });
  const sectorIds = {};
  for (const name of SECTORS) sectorIds[name] = (await prisma.sector.upsert({ where: { name }, update: {}, create: { name } })).id;

  for (const [symbol, name, sector, base] of STOCKS) {
    const exists = await prisma.stock.findUnique({ where: { symbol_exchangeId: { symbol, exchangeId: nse.id } } });
    if (exists) continue;
    const daily = dailyCandles(base, 1260); // about 5 years of trading days
    const last = daily[daily.length - 1], prev = daily[daily.length - 2];
    const year = daily.slice(-252);
    const pe = rand(12, 45);
    const stock = await prisma.stock.create({
      data: {
        symbol, name, exchangeId: nse.id, sectorId: sectorIds[sector], dataSource: 'DEMO',
        lastPrice: last.close, prevClose: prev.close, openPrice: last.open, dayHigh: last.high, dayLow: last.low, volume: last.volume,
        week52High: Math.max(...year.map((c) => c.high)), week52Low: Math.min(...year.map((c) => c.low)),
        marketCap: r2(base * rand(100, 800) * 1e7), peRatio: r2(pe), eps: r2(base / pe), dividendYield: r2(rand(0.2, 2.5)), quoteUpdatedAt: new Date(),
      },
    });
    const rows = [...daily.map((c) => ({ ...c, stockId: stock.id, interval: 'D1' })), ...intradayCandles(base).map((c) => ({ ...c, stockId: stock.id, interval: 'M5' }))];
    for (let i = 0; i < rows.length; i += 2000) await prisma.stockPrice.createMany({ data: rows.slice(i, i + 2000), skipDuplicates: true });
    console.log(`[seed] stock ${symbol}`);
  }

  await prisma.platformSettings.upsert({ where: { key: 'platform' }, update: {}, create: { key: 'platform', value: { maintenanceMode: false, marketHolidays: [] } } });

  // CHANGE THESE PASSWORDS before deploying anywhere public.
  await createUser({ email: 'admin@tradex.local', password: 'Admin@12345', fullName: 'TradeX Admin', role: 'SUPER_ADMIN', funds: 0 });
  const demo = await createUser({ email: 'demo@tradex.local', password: 'Demo@12345', fullName: 'Demo Investor', role: 'USER', funds: 100000 });

  if (demo) {
    const wl = await prisma.watchlist.findFirst({ where: { userId: demo.id } });
    const picks = await prisma.stock.findMany({ where: { symbol: { in: ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ITC'] } } });
    await prisma.watchlistItem.createMany({ data: picks.map((s, i) => ({ watchlistId: wl.id, stockId: s.id, sortOrder: i })), skipDuplicates: true });
  }
  console.log('[seed] done');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
