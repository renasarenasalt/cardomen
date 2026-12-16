import { describe, expect, it } from 'vitest';
import { getStroke } from 'perfect-freehand';
import { uncross } from '../src/outline';

type P = [number, number, number];
const ring: P[] = Array.from({ length: 50 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [200 + 80 * Math.cos(a), 200 + 80 * Math.sin(a), 0.5]; });

describe('strokes that come back on themselves', () => {
  it('leaves a plain line whole', () => {
    const line: P[] = Array.from({ length: 20 }, (_, i) => [i * 10, 0, 0.5]);
    expect(uncross(line, 8)).toEqual([line]);
  });
  it('cuts a closed loop so no piece closes on itself', () => {
    const pieces = uncross(ring, 8);
    expect(pieces.length).toBeGreaterThan(1);
    for (const piece of pieces) expect(Math.hypot(piece[0][0] - piece.at(-1)![0], piece[0][1] - piece.at(-1)![1])).toBeGreaterThan(8);
    // joined end to start, nothing lost
    expect(pieces.flatMap((p, i) => (i ? p.slice(1) : p))).toEqual(ring);
    for (const piece of pieces) expect(getStroke(piece, { size: 8, last: true }).length).toBeGreaterThan(2);
  });
  it('cuts where a fast stroke crosses itself between far apart points', () => {
    const cross: P[] = [[0, 0, 0.5], [100, 100, 0.5], [100, 0, 0.5], [0, 100, 0.5]];
    expect(uncross(cross, 4).length).toBe(2);
  });
});
