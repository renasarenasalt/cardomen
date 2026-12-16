import { describe, it, expect } from 'vitest';
import getStroke, { getStrokePoints } from 'perfect-freehand';
import { oneCap } from '../src/outline';

const options = { size: 8, thinning: 0, smoothing: 0.5, streamline: 0.4, simulatePressure: false, last: true };
const points = Array.from({ length: 21 }, (_, i) => [350 + i * 12.5, 300, 0.5]);
const end = getStrokePoints(points, options).at(-1)!.point as [number, number];

/** How far round the end the outline goes, in half turns. */
function swept(outline: number[][]) {
  const near = outline.filter(p => Math.abs(Math.hypot(p[0] - end[0], p[1] - end[1]) - 4) < 0.01);
  let total = 0;
  for (let i = 1; i < near.length; i++) {
    let d = Math.atan2(near[i][1] - end[1], near[i][0] - end[0]) - Math.atan2(near[i - 1][1] - end[1], near[i - 1][0] - end[0]);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    total += Math.abs(d);
  }
  return total / Math.PI;
}

describe('oneCap', () => {
  it('rounds the end once, so a see-through stroke is not painted twice there', () => {
    const outline = getStroke(points, options);
    expect(swept(outline)).toBeGreaterThan(2);
    expect(swept(oneCap(outline, end))).toBeLessThan(1.2);
    expect(swept(oneCap(outline, end))).toBeGreaterThan(0.8);
  });
  it('leaves an outline without such a cap alone', () => {
    const square = [[0, 0], [1, 0], [1, 1], [0, 1]];
    expect(oneCap(square, [5, 5])).toEqual(square);
  });
});
