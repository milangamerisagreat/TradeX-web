import { describe, it, expect } from 'vitest';
import { calcCharges } from '../src/services/charges.js';

describe('calcCharges', () => {
  it('caps brokerage at INR 20 on large turnover', () => {
    const c = calcCharges({ side: 'BUY', productType: 'CNC', turnover: 1_000_000 });
    expect(c.brokerage.toNumber()).toBe(20);
  });
  it('charges proportional brokerage on small turnover', () => {
    const c = calcCharges({ side: 'BUY', productType: 'CNC', turnover: 10_000 });
    expect(c.brokerage.toNumber()).toBe(3); // 0.03% of 10,000
  });
  it('applies stamp duty only on the buy side', () => {
    const buy = calcCharges({ side: 'BUY', productType: 'CNC', turnover: 100_000 });
    const sell = calcCharges({ side: 'SELL', productType: 'CNC', turnover: 100_000 });
    expect(buy.breakdown.stamp.toNumber()).toBeGreaterThan(0);
    expect(sell.breakdown.stamp.toNumber()).toBe(0);
  });
  it('intraday STT applies only on the sell side', () => {
    expect(calcCharges({ side: 'BUY', productType: 'MIS', turnover: 100_000 }).breakdown.stt.toNumber()).toBe(0);
    expect(calcCharges({ side: 'SELL', productType: 'MIS', turnover: 100_000 }).breakdown.stt.toNumber()).toBeGreaterThan(0);
  });
});
