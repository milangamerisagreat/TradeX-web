import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as admin from '../services/admin.js';
import * as news from '../services/news.js';

export const overview = asyncHandler(async (_req, res) => ok(res, await admin.overview()));
export const users = asyncHandler(async (req, res) => ok(res, await admin.listUsers(req.query)));
export const setStatus = asyncHandler(async (req, res) => { await admin.setUserStatus(req.user, req.params.id, req.body.status, req.ip); ok(res, null, 'User updated'); });
export const setRole = asyncHandler(async (req, res) => { await admin.setUserRole(req.user, req.params.id, req.body.role, req.ip); ok(res, null, 'Role updated'); });
export const stocks = asyncHandler(async (req, res) => ok(res, await admin.listStocksAdmin(req.query)));
export const createStock = asyncHandler(async (req, res) => created(res, await admin.createStock(req.user, req.body, req.ip), 'Stock added'));
export const updateStock = asyncHandler(async (req, res) => ok(res, await admin.updateStock(req.user, req.params.id, req.body, req.ip), 'Stock updated'));
export const deleteStock = asyncHandler(async (req, res) => { await admin.deleteStock(req.user, req.params.id, req.ip); ok(res, null, 'Stock deleted'); });
export const orders = asyncHandler(async (req, res) => ok(res, await admin.listOrdersAdmin(req.query)));
export const audit = asyncHandler(async (req, res) => ok(res, await admin.listAuditLogs(req.query)));
export const squareOff = asyncHandler(async (req, res) => ok(res, await admin.manualSquareOff(req.user, req.ip), 'Square-off complete'));
export const createNews = asyncHandler(async (req, res) => created(res, await news.createNews(req.body), 'Article added'));
export const deleteNews = asyncHandler(async (req, res) => { await news.deleteNews(req.params.id); ok(res, null, 'Article deleted'); });
export const syncNews = asyncHandler(async (_req, res) => ok(res, await news.syncFromApi(), 'News synced'));
