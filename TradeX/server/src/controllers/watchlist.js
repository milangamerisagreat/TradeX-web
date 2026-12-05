import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as w from '../services/watchlist.js';

export const list = asyncHandler(async (req, res) => ok(res, await w.listWatchlists(req.user.id)));
export const create = asyncHandler(async (req, res) => created(res, await w.createWatchlist(req.user.id, req.body.name)));
export const rename = asyncHandler(async (req, res) => ok(res, await w.renameWatchlist(req.user.id, req.params.id, req.body.name)));
export const remove = asyncHandler(async (req, res) => { await w.deleteWatchlist(req.user.id, req.params.id); ok(res, null, 'Watchlist deleted'); });
export const addItem = asyncHandler(async (req, res) => created(res, await w.addItem(req.user.id, req.params.id, req.body.stockId)));
export const removeItem = asyncHandler(async (req, res) => { await w.removeItem(req.user.id, req.params.id, req.params.stockId); ok(res, null, 'Removed'); });
export const moveItem = asyncHandler(async (req, res) => ok(res, await w.moveItem(req.user.id, req.params.id, req.body.targetWatchlistId)));
export const favorite = asyncHandler(async (req, res) => ok(res, await w.toggleFavorite(req.user.id, req.params.id)));
