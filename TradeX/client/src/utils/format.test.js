import { describe, it, expect } from 'vitest';
import { crore, inr, pct, tone } from './format.js';

describe('format helpers', () => {
  it('formats rupees in the Indian grouping', () => { expect(inr(1234567.5)).toBe('₹12,34,567.50'); });
  it('shows a dash for missing values', () => { expect(inr(null)).toBe('—'); });
  it('adds a plus sign to positive percentages', () => { expect(pct(1.234)).toBe('+1.23%'); expect(pct(-2)).toBe('-2.00%'); });
  it('picks a colour class by sign', () => { expect(tone(5)).toContain('profit'); expect(tone(-5)).toContain('loss'); });
  it('formats market cap in crore', () => { expect(crore(5e10)).toBe('₹5,000 Cr'); });
});
