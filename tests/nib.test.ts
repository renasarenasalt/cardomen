import { describe, expect, it } from 'vitest';
import { SIDE, SOFT, sideEdges, total } from '../src/nib';

describe('the soft brush', () => {
  it('builds up toward the middle without ever jumping', () => {
    let seen = 0;
    const steps = SOFT.map(l => { const next = 1 - (1 - seen) * (1 - l.alpha); const d = next - seen; seen = next; return d; });
    expect(SOFT.every((l, i) => i === 0 || l.width < SOFT[i - 1].width)).toBe(true);
    expect(Math.max(...steps)).toBeLessThan(0.08);
    expect(total(SOFT)).toBeGreaterThan(0.85);
  });
});
describe('the brush with one hard side', () => {
  it('is solid on one edge and fades evenly to the other', () => {
    const half = SIDE.slice(0, SIDE.length / 2);
    expect(total(SIDE)).toBeCloseTo(1);
    expect(total(half)).toBeCloseTo(0.5);
  });
  it('keeps the hard edge at half the width to the left of where it goes', () => {
    const edges = sideEdges([[0, 0, 0.5], [50, 0, 0.5], [100, 0, 0.5]], 20, false);
    expect(edges.every(e => Math.abs(e.hard[1] + 10) < 0.5 && Math.abs(e.soft[1] - 10) < 0.5)).toBe(true);
  });
});
