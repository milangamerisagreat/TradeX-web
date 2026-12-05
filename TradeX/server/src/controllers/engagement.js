import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as alerts from '../services/alert.js';
import * as notif from '../services/notification.js';
import * as news from '../services/news.js';

export const listAlerts = asyncHandler(async (req, res) => ok(res, await alerts.listAlerts(req.user.id)));
export const createAlert = asyncHandler(async (req, res) => created(res, await alerts.createAlert(req.user.id, req.body), 'Alert created'));
export const deleteAlert = asyncHandler(async (req, res) => { await alerts.deleteAlert(req.user.id, req.params.id); ok(res, null, 'Alert deleted'); });

export const listNotifs = asyncHandler(async (req, res) => ok(res, await notif.listNotifications(req.user.id, req.query)));
export const readNotif = asyncHandler(async (req, res) => { await notif.markRead(req.user.id, req.params.id); ok(res, null); });
export const readAll = asyncHandler(async (req, res) => { await notif.markAllRead(req.user.id); ok(res, null); });
export const getPrefs = asyncHandler(async (req, res) => ok(res, await notif.getPreferences(req.user.id)));
export const putPrefs = asyncHandler(async (req, res) => ok(res, await notif.savePreferences(req.user.id, req.body)));

export const listNews = asyncHandler(async (req, res) => ok(res, await news.listNews(req.query)));
export const getNews = asyncHandler(async (req, res) => ok(res, await news.getNews(req.params.id)));
export const bookmark = asyncHandler(async (req, res) => ok(res, await news.toggleBookmark(req.user.id, req.params.id)));
export const bookmarks = asyncHandler(async (req, res) => ok(res, await news.listBookmarks(req.user.id)));
