import { AppError } from '../../utils/AppError.js';

/**
 * ============================================================================
 *  PART 2: LIVE BROKER ADAPTER (TEMPLATE, NOT IMPLEMENTED)
 * ============================================================================
 *  Activated only when BROKER_MODE=live AND the licence + broker API values in
 *  server/.env are real (see config/env.js safety gate).
 *
 *  Every method below is a contract the order service already calls when
 *  getBroker().isLive is true. Implement them against your licensed broker's API
 *  using these placeholders from .env:
 *      BROKER_API_KEY, BROKER_API_SECRET, BROKER_BASE_URL
 *
 *  Things Part 2 must add around these calls (see docs/PART-1-AND-PART-2.md):
 *   - KYC-verified users only; funds and holdings come from the broker/DP, not our wallet
 *   - risk checks before sending (limits, margin, price bands, circuit limits)
 *   - order status via the broker's webhook or polling, mapped to OPEN/EXECUTED/CANCELLED/REJECTED
 *   - store brokerOrderId / exchangeOrderId on Order; reconcile trades and charges
 *   - idempotency, retries and an audit trail for every outbound request
 * ============================================================================
 */
const notReady = () => {
  throw new AppError(501, 'BROKER_NOT_READY', 'Live trading is not available yet.');
};

export const liveBroker = {
  name: 'live',
  isLive: true,
  async placeOrder(/* userId, input, opts */) { return notReady(); },
  async cancelOrder(/* userId, orderId */) { return notReady(); },
  async modifyOrder(/* userId, orderId, patch */) { return notReady(); },
  async syncOrderStatus(/* brokerOrderId */) { return notReady(); },
  async getFunds(/* userId */) { return notReady(); },
  async getHoldings(/* userId */) { return notReady(); },
};
