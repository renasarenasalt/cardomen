import { describe, it, expect } from 'vitest';
import { fromHsv, toHsv, parseHex, wheelAt, wheelSpot, withAlpha, splitAlpha, gray, triangleAt, triangleSpot, TRIANGLE } from '../src/color';

describe('typed hex', () => {
  it('accepts six or three digits, with or without the mark', () => {
    expect(parseHex('#F5883F')).toBe('#f5883f');
    expect(parseHex(' f5883f ')).toBe('#f5883f');
    expect(parseHex('#abc')).toBe('#aabbcc');
  });
  it('rejects anything else', () => {
    for (const bad of ['', '#12', '#1234', 'rojo', '#gggggg', '#1234567']) expect(parseHex(bad)).toBeNull();
  });
});
describe('wheel', () => {
  it('goes to hsv and back without drift', () => {
    for (const color of ['#000000', '#ffffff', '#f5883f', '#b7a4f7', '#072a3c']) expect(fromHsv(toHsv(color))).toBe(color);
  });
  it('reads hue from the angle and saturation from the radius', () => {
    expect(wheelAt(1, 0)).toEqual({ h: 0, s: 1 });
    expect(wheelAt(0, 1)).toEqual({ h: 90, s: 1 });
    expect(wheelAt(-3, 0)).toEqual({ h: 180, s: 1 });
    expect(wheelAt(0, 0).s).toBe(0);
  });
  it('puts the marker back where the color was read', () => {
    const spot = wheelSpot({ h: 90, s: 0.5 });
    expect(spot.x).toBeCloseTo(0); expect(spot.y).toBeCloseTo(0.5);
  });
});

describe('opacity', () => {
  it('is written only when the color is not solid', () => {
    expect(withAlpha('#f5883f', 1)).toBe('#f5883f');
    expect(withAlpha('#f5883f', 0.5)).toBe('#f5883f80');
    expect(splitAlpha('#f5883f80').base).toBe('#f5883f');
    expect(splitAlpha('#f5883f80').a).toBeCloseTo(0.5, 2);
    expect(splitAlpha('#f5883f').a).toBe(1);
  });
  it('survives turning a layer gray', () => { expect(gray('#ff000080')).toBe('#36363680'); });
});
describe('triangle', () => {
  it('has the pure hue, white and black at its corners', () => {
    const at = (i: number) => triangleAt(...TRIANGLE[i]);
    expect(at(0)).toEqual({ s: 1, v: 1 });
    expect(at(1).s).toBeCloseTo(0); expect(at(1).v).toBeCloseTo(1);
    expect(at(2).v).toBeCloseTo(0);
  });
  it('keeps a point outside on the triangle', () => {
    const out = triangleAt(3, 0);
    expect(out.s).toBeCloseTo(1); expect(out.v).toBeCloseTo(1);
  });
  it('puts the marker back where the color was read', () => {
    const spot = triangleSpot({ s: 0.4, v: 0.8 });
    const read = triangleAt(spot.x, spot.y);
    expect(read.s).toBeCloseTo(0.4); expect(read.v).toBeCloseTo(0.8);
  });
});
