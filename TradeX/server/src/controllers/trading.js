import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as orders from '../services/order.js';
import * as wallet from '../services/wallet.js';
import * as portfolio from '../services/portfolio.js';

// ---- orders ----
export const placeOrder = asyncHandler(async (req, res) => {
  const o = await orders.placeOrder(req.user.id, req.body);
  created(res, o, o.status === 'REJECTED' ? `Order rejected: ${o.rejectReason}` : o.status === 'EXECUTED' ? 'Order executed' : 'Order placed');
});
export const estimate = asyncHandler(async (req, res) => ok(res, await orders.estimate(req.body)));
export const listOrders = asyncHandler(async (req, res) => ok(res, await orders.listOrders(req.user.id, req.query)));
export const getOrder = asyncHandler(async (req, res) => ok(res, await orders.getOrder(req.user.id, req.params.id)));
export const modifyOrder = asyncHandler(async (req, res) => ok(res, await orders.modifyOrder(req.user.id, req.params.id, req.body), 'Order modified'));
export const cancelOrder = asyncHandler(async (req, res) => ok(res, await orders.cancelOrder(req.user.id, req.params.id), 'Order cancelled'));

// ---- wallet ----
export const getWallet = asyncHandler(async (req, res) => ok(res, await wallet.getWallet(req.user.id)));
export const deposit = asyncHandler(async (req, res) => ok(res, await wallet.deposit(req.user.id, req.body.amount, req.body.idempotencyKey), 'Virtual funds added'));
export const withdraw = asyncHandler(async (req, res) => ok(res, await wallet.withdraw(req.user.id, req.body.amount, req.body.idempotencyKey), 'Virtual funds withdrawn'));
export const walletTxns = asyncHandler(async (req, res) => ok(res, await wallet.transactions(req.user.id, req.query)));
export const statement = asyncHandler(async (req, res) => ok(res, await wallet.statement(req.user.id, req.query)));

// ---- portfolio ----
export const portfolioSummary = asyncHandler(async (req, res) => ok(res, await portfolio.summary(req.user.id)));
export const holdings = asyncHandler(async (req, res) => ok(res, await portfolio.getHoldings(req.user.id)));
export const positions = asyncHandler(async (req, res) => ok(res, await portfolio.getPositions(req.user.id)));
export const performance = asyncHandler(async (req, res) => ok(res, await portfolio.performance(req.user.id, req.query.range)));
