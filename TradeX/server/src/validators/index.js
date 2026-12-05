import { z } from 'zod';

const money = z.coerce.number().positive().max(1e9).refine((v) => Math.round(v * 100) / 100 === v, 'Use at most 2 decimal places');
const id = z.string().min(1);
const page = z.coerce.number().int().min(1).default(1);
const limit = (max = 100, d = 20) => z.coerce.number().int().min(1).max(max).default(d);
const password = z.string().min(8, 'At least 8 characters').max(72)
  .regex(/[a-z]/, 'Add a lowercase letter').regex(/[A-Z]/, 'Add an uppercase letter').regex(/\d/, 'Add a number');

export const idParam = z.object({ id });

// ---- auth ----
export const registerSchema = z.object({
  email: z.string().email().toLowerCase(), password, fullName: z.string().trim().min(2).max(80),
  phone: z.string().regex(/^\+?[0-9]{10,13}$/, 'Enter a valid phone number').optional().or(z.literal('')),
});
export const loginSchema = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(1) });
export const forgotSchema = z.object({ email: z.string().email().toLowerCase() });
export const resetSchema = z.object({ email: z.string().email().toLowerCase(), code: z.string().length(6), newPassword: password });
export const verifySchema = z.object({ code: z.string().length(6) });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password });
export const profileSchema = z.object({ fullName: z.string().trim().min(2).max(80).optional(), theme: z.enum(['light', 'dark']).optional() });

// ---- stocks ----
export const stockQuery = z.object({
  q: z.string().trim().max(60).optional(), sectorId: z.string().optional(), exchange: z.enum(['NSE', 'BSE']).optional(),
  minPrice: z.coerce.number().optional(), maxPrice: z.coerce.number().optional(),
  minChange: z.coerce.number().optional(), maxChange: z.coerce.number().optional(),
  minCap: z.coerce.number().optional(), maxCap: z.coerce.number().optional(),
  sort: z.enum(['price', 'marketCap', 'changePct', 'volume', 'name']).optional(), order: z.enum(['asc', 'desc']).optional(),
  preset: z.enum(['gainers', 'losers', 'active', 'trending', 'recent']).optional(), page, limit: limit(),
});
export const chartQuery = z.object({ range: z.enum(['1D', '1W', '1M', '3M', '6M', '1Y', '5Y', 'MAX']).default('1M') });

// ---- watchlists ----
export const watchlistName = z.object({ name: z.string().trim().min(1).max(40) });
export const addItemSchema = z.object({ stockId: id });
export const moveItemSchema = z.object({ targetWatchlistId: id });

// ---- orders ----
const orderBase = {
  stockId: id, side: z.enum(['BUY', 'SELL']), orderType: z.enum(['MARKET', 'LIMIT', 'SL', 'SL_M']),
  productType: z.enum(['CNC', 'MIS']), quantity: z.coerce.number().int().min(1).max(100000),
  price: money.optional(), triggerPrice: money.optional(),
};
export const orderSchema = z.object({ ...orderBase, idempotencyKey: z.string().max(80).optional() });
export const estimateSchema = z.object(orderBase);
export const modifyOrderSchema = z.object({ quantity: orderBase.quantity.optional(), price: money.optional(), triggerPrice: money.optional() })
  .refine((o) => Object.keys(o).length > 0, 'Nothing to change');
export const orderQuery = z.object({ status: z.enum(['open', 'executed', 'cancelled', 'rejected', 'all']).optional(), page, limit: limit() });

// ---- wallet / portfolio ----
export const amountSchema = z.object({ amount: money, idempotencyKey: z.string().max(80).optional() });
export const walletTxnQuery = z.object({ page, limit: limit(), type: z.string().optional() });
export const statementQuery = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() });
export const rangeQuery = z.object({ range: z.enum(['1W', '1M', '3M', '6M', '1Y', 'MAX']).default('1M') });

// ---- alerts / notifications / news ----
export const alertSchema = z.object({ stockId: id, condition: z.enum(['ABOVE', 'BELOW']), targetPrice: money });
export const notifQuery = z.object({ page, limit: limit(50), unreadOnly: z.enum(['true', 'false']).transform((v) => v === 'true').optional() });
export const prefsSchema = z.object({ inApp: z.record(z.boolean()), email: z.record(z.boolean()) });
export const newsQuery = z.object({ q: z.string().max(80).optional(), category: z.enum(['MARKET', 'COMPANY', 'ECONOMY', 'IPO', 'ANALYSIS']).optional(), page, limit: limit(50, 12) });
export const newsCreateSchema = z.object({
  title: z.string().min(5).max(250), summary: z.string().max(2000).optional(), url: z.string().url().optional(),
  source: z.string().min(2).max(80), category: z.enum(['MARKET', 'COMPANY', 'ECONOMY', 'IPO', 'ANALYSIS']).default('MARKET'),
});

// ---- admin ----
export const adminListQuery = z.object({ q: z.string().optional(), role: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']).optional(),
  status: z.string().optional(), userId: z.string().optional(), stockId: z.string().optional(), page, limit: limit(100, 25) });
export const userStatusSchema = z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']) });
export const userRoleSchema = z.object({ role: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']) });
export const stockCreateSchema = z.object({
  symbol: z.string().trim().toUpperCase().min(1).max(20), name: z.string().trim().min(2).max(120), isin: z.string().max(12).optional(),
  exchange: z.enum(['NSE', 'BSE']), sectorId: z.string().optional(), initialPrice: money,
  marketCap: z.coerce.number().positive().optional(), peRatio: z.coerce.number().optional(), eps: z.coerce.number().optional(), dividendYield: z.coerce.number().optional(),
});
export const stockUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(), sectorId: z.string().nullable().optional(), isActive: z.boolean().optional(),
  marketCap: z.coerce.number().positive().optional(), peRatio: z.coerce.number().optional(), eps: z.coerce.number().optional(), dividendYield: z.coerce.number().optional(),
}).refine((o) => Object.keys(o).length > 0, 'Nothing to change');
