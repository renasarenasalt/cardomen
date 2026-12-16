import { describe, expect, it } from 'vitest';
import { cellsInside, dashes } from '../src/zone';
import { Board, type StrokeData } from '../src/board';
import { hit, scaleItem, translate } from '../src/select';
import type { Ring } from '../src/fill';

const square: Ring[] = [[[0, 0], [100, 0], [100, 100], [0, 100]]];
const stroke: StrokeData = { color: '#da291c', size: 8, pressure: false, points: [[-50, 50, 0.5], [150, 50, 0.5]], clip: square };

describe('painting inside a zone', () => {
  const board = new Board();
  board.addStroke(stroke);
  const item = board.items[0];

  it('only counts the painted part as there to be clicked or erased', () => {
    expect(hit([item], { x: 50, y: 50 }, 0)).toBeDefined();
    expect(hit([item], { x: -40, y: 50 }, 0)).toBeUndefined();
  });
  it('takes the zone along when the stroke moves or grows', () => {
    expect((translate(item, 10, 5) as typeof stroke).clip![0][0]).toEqual([10, 5]);
    expect((scaleItem(item, { x: 0, y: 0 }, 2) as typeof stroke).clip![0][2]).toEqual([200, 200]);
  });
  it('is kept in the saved canvas', () => {
    const again = new Board();
    again.load(board.serialize());
    expect((again.items[0] as typeof stroke).clip).toEqual(square);
  });
  it('keeps the pixels whose middle is inside', () => {
    expect(cellsInside([[0, 0], [9, 9], [10, 0], [-1, 3]], 10, square)).toEqual([[0, 0], [9, 9]]);
  });
  it('draws the border as dashes of one length', () => {
    const parts = dashes([[[0, 0], [30, 0], [30, 30], [0, 30]]], 6, 4);
    expect(parts.length).toBeGreaterThanOrEqual(12);
    expect(parts.every(([ax, ay, bx, by]) => Math.hypot(bx - ax, by - ay) <= 6.001)).toBe(true);
  });
});
