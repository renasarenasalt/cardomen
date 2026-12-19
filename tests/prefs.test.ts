import { describe, expect, it } from 'vitest';
import { addColor, DEFAULT_COLORS, INK, MAX_COLORS, parseColors, removeColor, replaceColor } from '../src/prefs';
import { CHANGES } from '../src/changelog';

describe('the colors of the bottom bar', () => {
  it('starts with the four it had, and survives bad storage', () => {
    expect(parseColors(null)).toEqual(DEFAULT_COLORS);
    expect(parseColors('nope')).toEqual(DEFAULT_COLORS);
    expect(parseColors('[1,"red"]')).toEqual(DEFAULT_COLORS);
    expect(parseColors(JSON.stringify(['#AABBCC', INK]))).toEqual(['#aabbcc', INK]);
  });
  it('starts in solid yellow, red and blue, also for who had kept the old pastels', () => {
    expect(DEFAULT_COLORS).toEqual(['#fedd00', '#da291c', '#0057b8', INK]);
    expect(parseColors(JSON.stringify(['#b7a4f7', '#f2766a', '#f5883f', INK]))).toEqual(DEFAULT_COLORS);
  });
  it('adds once, up to a limit', () => {
    expect(addColor(['#000000'], '#FFFFFF')).toEqual(['#000000', '#ffffff']);
    expect(addColor(['#000000'], '#000000')).toEqual(['#000000']);
    const full = Array.from({ length: MAX_COLORS }, (_, i) => `#0000${String(i).padStart(2, '0')}`);
    expect(addColor(full, '#ffffff')).toEqual(full);
  });
  it('replaces one in place and keeps at least one', () => {
    expect(replaceColor(['#000000', '#111111'], 1, '#222222')).toEqual(['#000000', '#222222']);
    expect(removeColor(['#000000', '#111111'], 0)).toEqual(['#111111']);
    expect(removeColor(['#000000'], 0)).toEqual(['#000000']);
  });
});

describe('what changed in each version', () => {
  it('lists the newest first, each with something to say', () => {
    const key = (v: string) => v.split('.').map(Number).reduce((n, x) => n * 1000 + x, 0);
    const numbers = CHANGES.map(c => key(c.version));
    expect(numbers).toEqual([...numbers].sort((a, b) => b - a));
    expect(CHANGES.every(c => c.items.length > 0 && c.title)).toBe(true);
  });
});
