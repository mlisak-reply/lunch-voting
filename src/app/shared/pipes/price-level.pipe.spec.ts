import { describe, expect, it } from 'vitest';
import { PriceLevelPipe } from './price-level.pipe';

describe('PriceLevelPipe', () => {
  it.each([
    [1, '$'],
    [2, '$$'],
    [3, '$$$'],
  ] as const)('renders priceLevel %i as %s', (priceLevel, expected) => {
    expect(new PriceLevelPipe().transform(priceLevel)).toBe(expected);
  });
});
