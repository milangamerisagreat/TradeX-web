import { describe, it, expect } from 'vitest';
import { validateRules, shouldFill } from '../src/services/order.js';
import { D } from '../src/utils/money.js';

describe('validateRules', () => {
  it('requires a price for LIMIT', () => {
    expect(() => validateRules({ side: 'BUY', orderType: 'LIMIT' })).toThrow();
  });
  it('rejects a price on MARKET', () => {
    expect(() => validateRules({ side: 'BUY', orderType: 'MARKET', price: 100 })).toThrow();
  });
  it('BUY stop-loss needs trigger <= limit', () => {
    expect(() => validateRules({ side: 'BUY', orderType: 'SL', price: 100, triggerPrice: 110 })).toThrow();
    expect(() => validateRules({ side: 'BUY', orderType: 'SL', price: 110, triggerPrice: 100 })).not.toThrow();
  });
});

describe('shouldFill', () => {
  const o = (x) => ({ side: 'BUY', orderType: 'LIMIT', price: 100, triggerPrice: null, ...x });
  it('LIMIT BUY fills at or below the limit', () => {
    expect(shouldFill(o({}), D(99.5))).toBe(true);
    expect(shouldFill(o({}), D(100.5))).toBe(false);
  });
  it('LIMIT SELL fills at or above the limit', () => {
    expect(shouldFill(o({ side: 'SELL' }), D(101))).toBe(true);
    expect(shouldFill(o({ side: 'SELL' }), D(99))).toBe(false);
  });
  it('SL-M SELL triggers when price falls to the trigger', () => {
    expect(shouldFill(o({ side: 'SELL', orderType: 'SL_M', price: null, triggerPrice: 95 }), D(94))).toBe(true);
    expect(shouldFill(o({ side: 'SELL', orderType: 'SL_M', price: null, triggerPrice: 95 }), D(96))).toBe(false);
  });
});
