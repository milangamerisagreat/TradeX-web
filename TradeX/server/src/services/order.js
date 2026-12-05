import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { D, round2 } from '../utils/money.js';
import { isMarketOpen, istToday } from '../utils/time.js';
import { applyWallet } from './wallet.js';
import { calcCharges } from './charges.js';
import { notify } from './notification.js';
import { emitToUser } from '../sockets/index.js';
import { getBroker } from './broker/index.js';

/* ------------------------------------------------------------------ *
 *  PAPER TRADING ENGINE
 *  - Orders are created OPEN. MARKET (and marketable LIMIT) orders fill immediately at the
 *    latest price; others wait until the market feed ticks past their price/trigger.
 *  - BUY: cash is reserved (blocked) when the order is placed, and spent when it fills.
 *  - SELL: needs shares (CNC -> holdings, MIS -> today's intraday position). No short selling yet.
 *  - A fill is ONE database transaction: order status + wallet + ledger + trade + holding/position.
 * ------------------------------------------------------------------ */

const MARKET_BUFFER = D(1.02); // reserve 2% extra for market orders so a small price move can't break the fill

export function validateRules({ side, orderType, price, triggerPrice }) {
  const needsPrice = orderType === 'LIMIT' || orderType === 'SL';
  const needsTrigger = orderType === 'SL' || orderType === 'SL_M';
  if (needsPrice && !(price > 0)) throw AppError.badRequest('A limit price is required for this order type');
  if (needsTrigger && !(triggerPrice > 0)) throw AppError.badRequest('A trigger price is required for this order type');
  if (orderType === 'MARKET' && (price || triggerPrice)) throw AppError.badRequest('Market orders do not take a price');
  if (orderType === 'SL') {
    if (side === 'BUY' && triggerPrice > price) throw AppError.badRequest('For a BUY stop-loss, trigger price must be at or below the limit price');
    if (side === 'SELL' && triggerPrice < price) throw AppError.badRequest('For a SELL stop-loss, trigger price must be at or above the limit price');
  }
}

// Does the latest price satisfy this order? (SL is approximated as "trigger reached AND limit satisfied".)
export function shouldFill(o, p) {
  const price = o.price ? D(o.price) : null, trig = o.triggerPrice ? D(o.triggerPrice) : null;
  const buy = o.side === 'BUY';
  switch (o.orderType) {
    case 'MARKET': return true;
    case 'LIMIT': return buy ? p.lte(price) : p.gte(price);
    case 'SL_M': return buy ? p.gte(trig) : p.lte(trig);
    case 'SL': return buy ? p.gte(trig) && p.lte(price) : p.lte(trig) && p.gte(price);
    default: return false;
  }
}

// Cash to reserve for a BUY order (turnover + estimated charges, with a buffer for market-style orders).
function blockFor({ side, orderType, productType, quantity, price, triggerPrice }, last) {
  if (side !== 'BUY') return D(0);
  const marketLike = orderType === 'MARKET' || orderType === 'SL_M';
  const ref = price ? D(price) : orderType === 'SL_M' ? Prisma.Decimal.max(D(triggerPrice), last) : last;
  const turnover = ref.times(quantity);
  const total = turnover.plus(calcCharges({ side, productType, turnover }).total);
  return round2(marketLike ? total.times(MARKET_BUFFER) : total);
}

async function availableToSell(userId, stockId, productType, excludeOrderId) {
  const portfolio = await prisma.portfolio.findUnique({ where: { userId } });
  let owned = 0;
  if (productType === 'CNC') {
    owned = (await prisma.holding.findUnique({ where: { portfolioId_stockId: { portfolioId: portfolio.id, stockId } } }))?.quantity ?? 0;
  } else {
    const pos = await prisma.position.findUnique({
      where: { portfolioId_stockId_productType_tradingDay: { portfolioId: portfolio.id, stockId, productType: 'MIS', tradingDay: istToday() } },
    });
    owned = pos ? pos.buyQty - pos.sellQty : 0;
  }
  const reserved = await prisma.order.aggregate({
    where: { userId, stockId, side: 'SELL', productType, status: 'OPEN', ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}) },
    _sum: { quantity: true },
  });
  return owned - (reserved._sum.quantity ?? 0);
}

const orderInclude = { stock: { select: { symbol: true, name: true, lastPrice: true } } };

async function recordRejected(userId, input, reason) {
  const o = await prisma.order.create({
    data: { userId, stockId: input.stockId, side: input.side, orderType: input.orderType, productType: input.productType, quantity: input.quantity,
      price: input.price ?? null, triggerPrice: input.triggerPrice ?? null, status: 'REJECTED', rejectReason: reason },
    include: orderInclude,
  });
  await notify(userId, 'ORDER', 'Order rejected', `${input.side} ${input.quantity} ${o.stock.symbol}: ${reason}`);
  emitToUser(userId, 'order:update', o);
  return o;
}

export async function placeOrder(userId, input, { system = false } = {}) {
  // Part 2 switch: in live mode the licensed broker handles the order, not the simulator.
  if (getBroker().isLive) return getBroker().placeOrder(userId, input, { system });
  if (input.idempotencyKey) {
    const dup = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: orderInclude });
    if (dup) return dup; // double-click / retry: return the original order instead of creating another
  }
  validateRules(input);
  const stock = await prisma.stock.findUnique({ where: { id: input.stockId } });
  if (!stock || !stock.isActive) throw AppError.notFound('Stock not found');
  if (!stock.lastPrice) throw AppError.badRequest('No price available for this stock yet');
  if (!system && !isMarketOpen()) return recordRejected(userId, input, 'Market is closed (Mon-Fri 09:15-15:30 IST)');

  if (input.side === 'SELL') {
    const free = await availableToSell(userId, input.stockId, input.productType);
    if (free < input.quantity) {
      return recordRejected(userId, input, `Insufficient ${input.productType === 'CNC' ? 'holdings' : 'intraday position'}: you can sell ${Math.max(free, 0)}`);
    }
  }

  const blocked = blockFor(input, D(stock.lastPrice));
  let order;
  try {
    order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.create({
        data: { userId, stockId: input.stockId, side: input.side, orderType: input.orderType, productType: input.productType, quantity: input.quantity,
          price: input.price ?? null, triggerPrice: input.triggerPrice ?? null, blockedAmount: blocked, idempotencyKey: input.idempotencyKey ?? null },
      });
      if (blocked.gt(0)) await applyWallet(tx, userId, { direction: 'DEBIT', type: 'ORDER_BUY', amount: 0, blockDelta: blocked });
      return o;
    });
  } catch (e) {
    if (e.code === 'INSUFFICIENT_FUNDS') return recordRejected(userId, input, 'Insufficient funds');
    throw e;
  }

  await tryExecute(order.id); // fills right away if the price condition is already met
  const fresh = await prisma.order.findUnique({ where: { id: order.id }, include: orderInclude });
  emitToUser(userId, 'order:update', fresh);
  return fresh;
}

// Loads an OPEN order, checks it against the latest price and fills it when the condition is met.
export async function tryExecute(orderId, preloaded) {
  const order = preloaded ?? (await prisma.order.findUnique({ where: { id: orderId }, include: { stock: true } }));
  if (!order || order.status !== 'OPEN' || !order.stock.lastPrice) return null;
  const p = D(order.stock.lastPrice);
  if (!shouldFill(order, p)) return null;

  try {
    const filled = await executeOrder(order, p);
    if (filled) {
      const f = await prisma.order.findUnique({ where: { id: order.id }, include: orderInclude });
      emitToUser(order.userId, 'order:update', f);
      await notify(order.userId, 'ORDER', 'Order executed', `${order.side} ${order.quantity} ${order.stock.symbol} @ ${p.toFixed(2)}`);
    }
    return filled;
  } catch (e) {
    if (e.status === 409) return null; // wallet busy: try again on the next tick
    if (e.code === 'INSUFFICIENT_FUNDS' || e.code === 'INSUFFICIENT_HOLDINGS') {
      await rejectOpenOrder(order, e.message);
      return null;
    }
    throw e;
  }
}

async function executeOrder(order, p) {
  const qty = order.quantity;
  const turnover = round2(p.times(qty));
  const ch = calcCharges({ side: order.side, productType: order.productType, turnover });

  return prisma.$transaction(async (tx) => {
    // Claim the order. If another tick already filled it, count is 0 and we stop (prevents double fills).
    const claim = await tx.order.updateMany({
      where: { id: order.id, status: 'OPEN' },
      data: { status: 'EXECUTED', filledQuantity: qty, avgFillPrice: p, charges: ch.total, executedAt: new Date() },
    });
    if (claim.count !== 1) return false;

    const portfolio = await tx.portfolio.findUnique({ where: { userId: order.userId } });
    const ref = { refType: 'ORDER', refId: order.id };
    const label = `${order.side} ${qty} ${order.stock.symbol} @ ${p.toFixed(2)}`;
    let realized = null;

    if (order.side === 'BUY') {
      await applyWallet(tx, order.userId, { direction: 'DEBIT', type: 'ORDER_BUY', amount: turnover, blockDelta: D(order.blockedAmount).negated(), description: label, ...ref });
      if (order.productType === 'CNC') {
        const h = await tx.holding.findUnique({ where: { portfolioId_stockId: { portfolioId: portfolio.id, stockId: order.stockId } } });
        if (h) {
          const newQty = h.quantity + qty;
          const newAvg = round2(h.avgPrice.times(h.quantity).plus(turnover).div(newQty)); // weighted average cost
          await tx.holding.update({ where: { id: h.id }, data: { quantity: newQty, avgPrice: newAvg } });
        } else {
          await tx.holding.create({ data: { portfolioId: portfolio.id, stockId: order.stockId, quantity: qty, avgPrice: p } });
        }
      } else {
        const key = { portfolioId: portfolio.id, stockId: order.stockId, productType: 'MIS', tradingDay: istToday() };
        const pos = await tx.position.findUnique({ where: { portfolioId_stockId_productType_tradingDay: key } });
        if (pos) {
          const newQty = pos.buyQty + qty;
          await tx.position.update({ where: { id: pos.id }, data: { buyQty: newQty, buyAvg: round2(pos.buyAvg.times(pos.buyQty).plus(turnover).div(newQty)) } });
        } else {
          await tx.position.create({ data: { ...key, buyQty: qty, buyAvg: p } });
        }
      }
    } else {
      let avg;
      if (order.productType === 'CNC') {
        const h = await tx.holding.findUnique({ where: { portfolioId_stockId: { portfolioId: portfolio.id, stockId: order.stockId } } });
        if (!h || h.quantity < qty) throw new AppError(400, 'INSUFFICIENT_HOLDINGS', 'Not enough shares to sell');
        avg = h.avgPrice;
        if (h.quantity === qty) await tx.holding.delete({ where: { id: h.id } });
        else await tx.holding.update({ where: { id: h.id }, data: { quantity: h.quantity - qty } });
        realized = round2(p.minus(avg).times(qty).minus(ch.total));
      } else {
        const key = { portfolioId: portfolio.id, stockId: order.stockId, productType: 'MIS', tradingDay: istToday() };
        const pos = await tx.position.findUnique({ where: { portfolioId_stockId_productType_tradingDay: key } });
        if (!pos || pos.buyQty - pos.sellQty < qty) throw new AppError(400, 'INSUFFICIENT_HOLDINGS', 'Not enough intraday position to sell');
        avg = pos.buyAvg;
        realized = round2(p.minus(avg).times(qty).minus(ch.total));
        const newSold = pos.sellQty + qty;
        await tx.position.update({
          where: { id: pos.id },
          data: { sellQty: newSold, sellAvg: round2(pos.sellAvg.times(pos.sellQty).plus(turnover).div(newSold)), realizedPnl: pos.realizedPnl.plus(realized) },
        });
      }
      await applyWallet(tx, order.userId, { direction: 'CREDIT', type: 'ORDER_SELL', amount: turnover, description: label, ...ref });
    }

    if (ch.total.gt(0)) await applyWallet(tx, order.userId, { direction: 'DEBIT', type: 'CHARGES', amount: ch.total, description: `Charges: ${label}`, ...ref });
    await tx.trade.create({ data: { orderId: order.id, quantity: qty, price: p, brokerage: ch.brokerage, taxes: ch.taxes, realizedPnl: realized } });
    await tx.transactionHistory.create({ data: { userId: order.userId, kind: 'ORDER', title: label, amount: turnover, refType: 'ORDER', refId: order.id } });
    return true;
  }, { timeout: 15000 });
}

async function rejectOpenOrder(order, reason) {
  await prisma.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id: order.id, status: 'OPEN' }, data: { status: 'REJECTED', rejectReason: reason } });
    if (r.count === 1 && D(order.blockedAmount).gt(0)) {
      await applyWallet(tx, order.userId, { direction: 'CREDIT', type: 'ADJUSTMENT', amount: 0, blockDelta: D(order.blockedAmount).negated() });
    }
  });
  await notify(order.userId, 'ORDER', 'Order rejected', `${order.side} ${order.quantity} ${order.stock.symbol}: ${reason}`);
  emitToUser(order.userId, 'order:update', { id: order.id, status: 'REJECTED', rejectReason: reason });
}

export async function cancelOrder(userId, orderId) {
  if (getBroker().isLive) return getBroker().cancelOrder(userId, orderId);
  const order = await prisma.order.findFirst({ where: { id: orderId, userId } });
  if (!order) throw AppError.notFound('Order not found');
  await prisma.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id: orderId, status: 'OPEN' }, data: { status: 'CANCELLED' } });
    if (r.count !== 1) throw AppError.badRequest('Only open orders can be cancelled');
    if (D(order.blockedAmount).gt(0)) await applyWallet(tx, userId, { direction: 'CREDIT', type: 'ADJUSTMENT', amount: 0, blockDelta: D(order.blockedAmount).negated() });
  });
  const fresh = await prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
  emitToUser(userId, 'order:update', fresh);
  return fresh;
}

export async function modifyOrder(userId, orderId, patch) {
  if (getBroker().isLive) return getBroker().modifyOrder(userId, orderId, patch);
  const order = await prisma.order.findFirst({ where: { id: orderId, userId }, include: { stock: true } });
  if (!order) throw AppError.notFound('Order not found');
  if (order.status !== 'OPEN') throw AppError.badRequest('Only open orders can be modified');

  const next = {
    side: order.side, orderType: order.orderType, productType: order.productType,
    quantity: patch.quantity ?? order.quantity,
    price: patch.price ?? (order.price ? Number(order.price) : undefined),
    triggerPrice: patch.triggerPrice ?? (order.triggerPrice ? Number(order.triggerPrice) : undefined),
  };
  validateRules(next);
  if (order.side === 'SELL' && (await availableToSell(userId, order.stockId, order.productType, orderId)) < next.quantity) {
    throw AppError.badRequest('Insufficient shares for the new quantity');
  }
  const newBlock = blockFor(next, D(order.stock.lastPrice));
  try {
    await prisma.$transaction(async (tx) => {
      const r = await tx.order.updateMany({
        where: { id: orderId, status: 'OPEN' },
        data: { quantity: next.quantity, price: next.price ?? null, triggerPrice: next.triggerPrice ?? null, blockedAmount: newBlock },
      });
      if (r.count !== 1) throw AppError.badRequest('Order is no longer open');
      const delta = newBlock.minus(order.blockedAmount);
      if (!delta.isZero()) await applyWallet(tx, userId, { direction: 'DEBIT', type: 'ORDER_BUY', amount: 0, blockDelta: delta });
    });
  } catch (e) {
    if (e.code === 'INSUFFICIENT_FUNDS') throw AppError.badRequest('Insufficient funds for the modified order');
    throw e;
  }
  await tryExecute(orderId);
  return prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
}

const STATUS_FILTER = { open: 'OPEN', executed: 'EXECUTED', cancelled: 'CANCELLED', rejected: 'REJECTED' };
export async function listOrders(userId, { status, page = 1, limit = 20 } = {}) {
  const where = { userId, ...(STATUS_FILTER[status] ? { status: STATUS_FILTER[status] } : {}) };
  const [items, total] = await Promise.all([
    prisma.order.findMany({ where, orderBy: { placedAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: orderInclude }),
    prisma.order.count({ where }),
  ]);
  return { items, total, page, limit };
}

export async function getOrder(userId, id) {
  const o = await prisma.order.findFirst({ where: { id, userId }, include: { ...orderInclude, trades: true } });
  if (!o) throw AppError.notFound('Order not found');
  return o;
}

// Charges preview shown on the order form BEFORE placing.
export async function estimate(input) {
  const stock = await prisma.stock.findUnique({ where: { id: input.stockId } });
  if (!stock?.lastPrice) throw AppError.notFound('Stock not found');
  const ref = D(input.price ?? input.triggerPrice ?? stock.lastPrice);
  const turnover = round2(ref.times(input.quantity));
  const ch = calcCharges({ side: input.side, productType: input.productType, turnover });
  return {
    referencePrice: ref, turnover, brokerage: ch.brokerage, taxes: ch.taxes, totalCharges: ch.total, breakdown: ch.breakdown,
    requiredFunds: input.side === 'BUY' ? blockFor(input, D(stock.lastPrice)) : D(0),
    note: 'Charges are illustrative for paper trading.',
  };
}

// Run by the market feed on every tick: tries every resting (non-market) OPEN order.
export async function matchOpenOrders() {
  const open = await prisma.order.findMany({ where: { status: 'OPEN' }, include: { stock: true }, orderBy: { placedAt: 'asc' } });
  for (const o of open) await tryExecute(o.id, o);
}

// Intraday auto square-off: cancel open MIS orders and sell any remaining MIS long positions at market.
export async function squareOffAll() {
  const positions = await prisma.position.findMany({ where: { productType: 'MIS', tradingDay: istToday() }, include: { portfolio: true } });
  let count = 0;
  for (const pos of positions) {
    const net = pos.buyQty - pos.sellQty;
    if (net <= 0) continue;
    const userId = pos.portfolio.userId;
    const resting = await prisma.order.findMany({ where: { userId, stockId: pos.stockId, productType: 'MIS', status: 'OPEN' } });
    for (const r of resting) await cancelOrder(userId, r.id);
    await placeOrder(userId, { stockId: pos.stockId, side: 'SELL', orderType: 'MARKET', productType: 'MIS', quantity: net }, { system: true });
    await notify(userId, 'ORDER', 'Intraday position squared off', `Your MIS position was closed automatically (${net} shares).`);
    count += 1;
  }
  return count;
}
