import { describe, expect, it } from 'vitest';
import { makeSchool, pose } from '../src/shoal';

describe('the school on the greeting', () => {
  const school = makeSchool();

  it('is the same school every time', () => {
    expect(makeSchool()).toEqual(school);
    expect(school).toHaveLength(46);
  });

  it('stays inside its box', () => {
    for (let t = 0; t < 8; t += .1) for (const f of school) {
      const { x, y } = pose(f, t);
      expect(x).toBeGreaterThan(30);
      expect(x).toBeLessThan(390);
      expect(y).toBeGreaterThan(10);
      expect(y).toBeLessThan(310);
    }
  });

  it('closes its loop, so the motion never jumps', () => {
    for (const f of school) {
      expect(pose(f, 8).x).toBeCloseTo(pose(f, 0).x);
      expect(pose(f, 8).y).toBeCloseTo(pose(f, 0).y);
    }
  });
});
