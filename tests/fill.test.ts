import { describe, expect, it } from 'vitest';
import { flood, insideRings, ringsOf, toFill } from '../src/fill';

/** A picture from rows of text: '#' is ink, '.' is empty. */
function picture(rows: string[]) {
  const w = rows[0].length, h = rows.length, data = new Uint8ClampedArray(w * h * 4);
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') data.set([255, 0, 0, 255], (y * w + x) * 4); }));
  return { data, w, h };
}
const box = ['.........', '.#######.', '.#.....#.', '.#.###.#.', '.#.###.#.', '.#.###.#.', '.#.....#.', '.#######.', '.........'];

describe('the bucket', () => {
  it('floods a closed area and stops at the ink', () => {
    const p = picture(box), found = flood(p.data, p.w, p.h, 2, 2)!;
    expect(found.open).toBe(false);
    expect(found.mask.reduce((a, b) => a + b, 0)).toBe(16);
  });
  it('says when the area runs off the picture', () => {
    const p = picture(box);
    expect(flood(p.data, p.w, p.h, 0, 0)!.open).toBe(true);
    expect(flood(p.data, p.w, p.h, -1, 0)).toBeNull();
  });
  it('outlines the area with its holes', () => {
    const p = picture(box), rings = ringsOf(flood(p.data, p.w, p.h, 2, 2)!.mask, p.w, p.h);
    expect(rings).toHaveLength(2);
    expect(insideRings(rings, 2.5, 2.5)).toBe(true);
    expect(insideRings(rings, 4.5, 4.5)).toBe(false); // the ink in the middle
    expect(insideRings(rings, 0.5, 0.5)).toBe(false);
  });
  it('keeps the outline as a box and points inside it', () => {
    const made = toFill([[[10, 20], [30, 20], [30, 60]]], '#da291c')!;
    expect(made).toMatchObject({ x: 10, y: 20, w: 20, h: 40, color: '#da291c' });
    expect(made.rings[0]).toEqual([[0, 0], [1, 0], [1, 1]]);
  });
});
