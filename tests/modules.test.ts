import { describe, it, expect } from 'vitest';
import { contains, corners, resizeFromCorner, rotationTo } from '../src/transform';
import { masonry } from '../src/layout';
import { newSession, newTab, closeTab, reopenTab } from '../src/session';
import { emptyLibrary, addFolder, addEntry, listEntries } from '../src/library';
import { Board } from '../src/board';

const box = { x: 0, y: 0, w: 100, h: 50, rot: 0 };
describe('transform', () => {
  it('hit-tests a rotated box', () => {
    expect(contains(box, { x: 90, y: 25 })).toBe(true);
    expect(contains({ ...box, rot: Math.PI / 2 }, { x: 90, y: 25 })).toBe(false);
    expect(contains({ ...box, rot: Math.PI / 2 }, { x: 50, y: 70 })).toBe(true);
  });
  it('resizes from a corner keeping ratio and the opposite corner', () => {
    for (const rot of [0, 0.7]) {
      const b = { ...box, rot };
      const fixed = corners(b)[0];
      const out = resizeFromCorner(b, 2, { x: 300, y: 200 }, true);
      expect(out.w / out.h).toBeCloseTo(2);
      expect(corners(out)[0].x).toBeCloseTo(fixed.x); expect(corners(out)[0].y).toBeCloseTo(fixed.y);
    }
  });
  it('never shrinks to nothing or flips', () => {
    const out = resizeFromCorner(box, 2, { x: -500, y: -500 }, true);
    expect(out.w).toBeGreaterThanOrEqual(16); expect(out.h).toBeGreaterThanOrEqual(8);
  });
  it('snaps rotation to 15 degrees', () => {
    expect(rotationTo(box, { x: 150, y: 27 }, true)).toBeCloseTo(Math.PI / 2);
  });
});
describe('layout', () => {
  it('stacks into the shortest column without overlap', () => {
    const out = masonry([{ w: 100, h: 200 }, { w: 100, h: 50 }, { w: 200, h: 100 }], 100, 2, 10);
    expect(out).toEqual([{ x: 0, y: 0, w: 100, h: 200 }, { x: 110, y: 0, w: 100, h: 50 }, { x: 110, y: 60, w: 100, h: 50 }]);
  });
});
describe('session', () => {
  it('keeps closed tabs for reopening and never runs out of tabs', () => {
    let s = newSession(); s = newTab(s, 'b');
    expect(s.active).toBe('b'); s = closeTab(s, 'b'); expect(s.active).toBe('principal');
    s = closeTab(s, 'principal', 'c'); expect(s.tabs.map(t => t.id)).toEqual(['c']);
    expect(s.idle).toBe(true);
    s = reopenTab(s); expect(s.active).toBe('principal'); expect(s.tabs.map(t => t.id)).toEqual(['principal']); expect(s.idle).toBeFalsy();
  });
  it('a new canvas after closing the last one reuses the waiting blank one', () => {
    let s = closeTab(newSession(), 'principal', 'c');
    s = newTab(s, 'd');
    expect(s.tabs.map(t => t.id)).toEqual(['c']);
    expect(s.idle).toBe(false);
  });
});
describe('library', () => {
  it('files entries once per folder and searches by title', () => {
    let l = addFolder(emptyLibrary(), 'Armaduras');
    const source = { kind: 'link' as const, url: 'https://a.com/1.jpg', page: 'p', title: 'Caballero Negro' };
    l = addEntry(l, source); l = addEntry(l, source);
    expect(listEntries(l, 'Armaduras', 'negro')).toHaveLength(1);
    expect(listEntries(l, 'General', '')).toHaveLength(0);
    expect(addFolder(l, '  ').folders).toEqual(l.folders);
  });
});
describe('board editing', () => {
  const img = { source: { kind: 'file' as const, name: 'a' }, x: 0, y: 0, w: 10, h: 10 };
  it('reorders, duplicates and redoes', () => {
    const b = new Board(); const a = b.addImage(img); b.addImage(img);
    b.reorder(a.id, 'front'); expect(b.items[1].id).toBe(a.id);
    b.duplicate(a.id); expect(b.items).toHaveLength(3);
    b.undo(); b.redo(); expect(b.items).toHaveLength(3);
  });
});
