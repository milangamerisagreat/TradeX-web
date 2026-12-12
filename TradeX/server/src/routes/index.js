import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import * as v from '../validators/index.js';
import * as auth from '../controllers/auth.js';
import * as market from '../controllers/market.js';
import * as wl from '../controllers/watchlist.js';
import * as t from '../controllers/trading.js';
import * as e from '../controllers/engagement.js';
import * as a from '../controllers/admin.js';
import { publicConfig } from '../controllers/config.js';
import { csrfProtection } from '../middleware/csrf.js';

const r = Router();
const needAuth = authenticate;
const adminOnly = [authenticate, authorize('ADMIN', 'SUPER_ADMIN')];
const superAdminOnly = [authenticate, authorize('SUPER_ADMIN')];

r.get('/health', auth.dbPing);
r.get('/config/public', publicConfig); // trading mode, feature flags, licence details (if configured)

// ---------- auth ----------
r.post('/auth/register', authLimiter, validate(v.registerSchema), auth.register);
r.post('/auth/login', authLimiter, validate(v.loginSchema), auth.login);
r.post('/auth/refresh', csrfProtection, auth.refresh);
r.post('/auth/logout', csrfProtection, auth.logout);
r.post('/auth/forgot-password', authLimiter, validate(v.forgotSchema), auth.forgotPassword);
r.post('/auth/reset-password', authLimiter, validate(v.resetSchema), auth.resetPassword);
r.post('/auth/verify-email', needAuth, authLimiter, validate(v.verifySchema), auth.verifyEmail);
r.post('/auth/resend-otp', needAuth, authLimiter, auth.resendVerification);

// ---------- me ----------
r.get('/users/me', needAuth, auth.me);
r.patch('/users/me', needAuth, validate(v.profileSchema), auth.updateProfile);
r.post('/users/me/change-password', needAuth, validate(v.changePasswordSchema), auth.changePassword);
r.get('/users/me/sessions', needAuth, auth.sessions);
r.delete('/users/me/sessions/:id', needAuth, auth.revokeSession);

// ---------- market & stocks ----------
r.get('/market/status', needAuth, market.status);
r.get('/market/indices', needAuth, market.indices);
r.get('/market/sectors', needAuth, market.sectors);
r.get('/market/gainers', needAuth, validate(v.stockQuery, 'query'), market.preset('gainers'));
r.get('/market/losers', needAuth, validate(v.stockQuery, 'query'), market.preset('losers'));
r.get('/market/most-active', needAuth, validate(v.stockQuery, 'query'), market.preset('active'));
r.get('/sectors', needAuth, market.sectorList);
r.get('/stocks', needAuth, validate(v.stockQuery, 'query'), market.listStocks);
r.get('/stocks/:id', needAuth, market.getStock);
r.get('/stocks/:id/chart', needAuth, validate(v.chartQuery, 'query'), market.chart);
r.get('/stocks/:id/related', needAuth, market.related);

// ---------- watchlists ----------
r.get('/watchlists', needAuth, wl.list);
r.post('/watchlists', needAuth, validate(v.watchlistName), wl.create);
r.patch('/watchlists/:id', needAuth, validate(v.watchlistName), wl.rename);
r.delete('/watchlists/:id', needAuth, wl.remove);
r.post('/watchlists/:id/items', needAuth, validate(v.addItemSchema), wl.addItem);
r.delete('/watchlists/:id/items/:stockId', needAuth, wl.removeItem);
r.post('/watchlists/items/:id/move', needAuth, validate(v.moveItemSchema), wl.moveItem);
r.patch('/watchlists/items/:id/favorite', needAuth, wl.favorite);

// ---------- orders ----------
r.post('/orders/estimate', needAuth, validate(v.estimateSchema), t.estimate);
r.post('/orders', needAuth, validate(v.orderSchema), t.placeOrder);
r.get('/orders', needAuth, validate(v.orderQuery, 'query'), t.listOrders);
r.get('/orders/:id', needAuth, t.getOrder);
r.patch('/orders/:id', needAuth, validate(v.modifyOrderSchema), t.modifyOrder);
r.delete('/orders/:id', needAuth, t.cancelOrder);

// ---------- portfolio ----------
r.get('/portfolio/summary', needAuth, t.portfolioSummary);
r.get('/portfolio/holdings', needAuth, t.holdings);
r.get('/portfolio/positions', needAuth, t.positions);
r.get('/portfolio/performance', needAuth, validate(v.rangeQuery, 'query'), t.performance);

// ---------- wallet ----------
r.get('/wallet', needAuth, t.getWallet);
r.post('/wallet/deposit', needAuth, validate(v.amountSchema), t.deposit);
r.post('/wallet/withdraw', needAuth, validate(v.amountSchema), t.withdraw);
r.get('/wallet/transactions', needAuth, validate(v.walletTxnQuery, 'query'), t.walletTxns);
r.get('/wallet/statement', needAuth, validate(v.statementQuery, 'query'), t.statement);

// ---------- alerts, notifications, news ----------
r.get('/alerts', needAuth, e.listAlerts);
r.post('/alerts', needAuth, validate(v.alertSchema), e.createAlert);
r.delete('/alerts/:id', needAuth, e.deleteAlert);
r.get('/notifications', needAuth, validate(v.notifQuery, 'query'), e.listNotifs);
r.get('/notifications/preferences', needAuth, e.getPrefs);
r.put('/notifications/preferences', needAuth, validate(v.prefsSchema), e.putPrefs);
r.post('/notifications/read-all', needAuth, e.readAll);
r.patch('/notifications/:id/read', needAuth, e.readNotif);
r.get('/news', needAuth, validate(v.newsQuery, 'query'), e.listNews);
r.get('/news/bookmarks', needAuth, e.bookmarks);
r.get('/news/:id', needAuth, e.getNews);
r.post('/news/:id/bookmark', needAuth, e.bookmark);

// ---------- admin ----------
r.get('/admin/overview', ...adminOnly, a.overview);
r.get('/admin/users', ...adminOnly, validate(v.adminListQuery, 'query'), a.users);
r.patch('/admin/users/:id/status', ...adminOnly, validate(v.userStatusSchema), a.setStatus);
r.patch('/admin/users/:id/role', ...adminOnly, validate(v.userRoleSchema), a.setRole);
r.get('/admin/stocks', ...adminOnly, validate(v.adminListQuery, 'query'), a.stocks);
r.post('/admin/stocks', ...adminOnly, validate(v.stockCreateSchema), a.createStock);
r.patch('/admin/stocks/:id', ...adminOnly, validate(v.stockUpdateSchema), a.updateStock);
r.delete('/admin/stocks/:id', ...adminOnly, a.deleteStock);
r.get('/admin/orders', ...adminOnly, validate(v.adminListQuery, 'query'), a.orders);
r.get('/admin/audit-logs', ...adminOnly, a.audit);
r.post('/admin/square-off', ...superAdminOnly, a.squareOff);
r.post('/admin/news', ...adminOnly, validate(v.newsCreateSchema), a.createNews);
r.post('/admin/news/sync', ...adminOnly, a.syncNews);
r.delete('/admin/news/:id', ...adminOnly, a.deleteNews);

export default r;
