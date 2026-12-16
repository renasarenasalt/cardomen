import { describe, expect, it } from 'vitest';
import { cellFor, clampSize, DEFAULT_SIZE, MAX_SIZE, MIN_SIZE, outlineFor } from '../src/brush';

describe('the brush size slider', () => {
  it('keeps the size inside its range', () => {
    expect(clampSize(0)).toBe(MIN_SIZE);
    expect(clampSize(999)).toBe(MAX_SIZE);
    expect(clampSize(12.4)).toBe(12);
    expect(clampSize(Number.NaN)).toBe(DEFAULT_SIZE);
  });
  it('gives the three old sizes the same pixel cell and outline as before', () => {
    expect([3, 8, 18].map(cellFor)).toEqual([4, 8, 16]);
    expect([3, 8, 18].map(outlineFor)).toEqual([2, 3, 7]);
  });
  it('grows with the slider and never vanishes', () => {
    for (const of of [cellFor, outlineFor]) {
      const all = Array.from({ length: MAX_SIZE }, (_, i) => of(i + 1));
      expect(all.every((v, i) => v >= 1 && (i === 0 || v >= all[i - 1]))).toBe(true);
    }
  });
});
