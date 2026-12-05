import { env } from '../config/env.js';

const IST_OFFSET_MIN = 330;
const istNow = () => new Date(Date.now() + IST_OFFSET_MIN * 60000);

// Midnight (UTC) of today's Indian calendar day; used for Prisma @db.Date columns.
export const istToday = () => new Date(istNow().toISOString().slice(0, 10) + 'T00:00:00.000Z');
export const istMinutesOfDay = () => { const d = istNow(); return d.getUTCHours() * 60 + d.getUTCMinutes(); };

// NSE/BSE equity hours: Mon-Fri 09:15-15:30 IST. (Exchange holidays are an upcoming feature.)
export const isMarketOpen = () => {
  if (env.demoIgnoreMarketHours) return true;
  const d = istNow();
  const day = d.getUTCDay();
  if (day === 0 || day === 6) return false;
  const m = istMinutesOfDay();
  return m >= 9 * 60 + 15 && m <= 15 * 60 + 30;
};

export const marketStatus = () => ({
  open: isMarketOpen(),
  demoOverride: env.demoIgnoreMarketHours,
  hours: 'Mon-Fri 09:15-15:30 IST',
});
