import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as stocks from '../services/stock.js';
import * as market from '../services/market.js';

export const status = asyncHandler(async (_req, res) => ok(res, market.status()));
export const indices = asyncHandler(async (_req, res) => ok(res, market.indices()));
export const sectors = asyncHandler(async (_req, res) => ok(res, await market.sectorPerformance()));
export const sectorList = asyncHandler(async (_req, res) => ok(res, await stocks.listSectors()));
export const preset = (name) => asyncHandler(async (req, res) => ok(res, await stocks.listStocks({ ...req.query, preset: name, limit: req.query.limit ?? 10 })));
export const listStocks = asyncHandler(async (req, res) => ok(res, await stocks.listStocks(req.query)));
export const getStock = asyncHandler(async (req, res) => ok(res, await stocks.getStock(req.params.id)));
export const related = asyncHandler(async (req, res) => ok(res, await stocks.relatedStocks(req.params.id)));
export const chart = asyncHandler(async (req, res) => ok(res, await stocks.chart(req.params.id, req.query.range)));
