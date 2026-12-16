import { describe, it, expect } from 'vitest';
import type { Item } from '../src/board';
import { Board } from '../src/board';
import { copies, textOf } from '../src/clipboard';

const box = (id: string, x: number): Item => ({ id, kind: 'shape', shape: 'rect', x, y: 0, w: 100, h: 100, color: '#fff', size: 2, font: 18 });
const arrow: Item = { id: 'a', kind: 'shape', shape: 'arrow', x: 100, y: 50, w: 100, h: 0, color: '#fff', size: 2, font: 18, from: 'l', to: 'r' };

describe('copies', () => {
  it('centres the copy on the point, with new ids', () => {
    const [c] = copies([box('l', 0)], { x: 500, y: 300 });
    expect(c).toMatchObject({ x: 450, y: 250, w: 100 });
    expect(c.id).not.toBe('l');
  });
  it('keeps arrows stuck to the copies, not to the originals', () => {
    const [l, a, r] = copies([box('l', 0), arrow, box('r', 200)], { x: 1000, y: 1000 });
    expect(a).toMatchObject({ from: l.id, to: r.id });
  });
  it('lets go of what was not copied', () => {
    const [a] = copies([arrow], { x: 0, y: 0 });
    expect(a).not.toHaveProperty('from', 'l');
    expect((a as { to?: string }).to).toBeUndefined();
  });
  it('pastes into the active layer as one undo step', () => {
    const b = new Board();
    const layer = b.addLayer();
    const before = b.items.length;
    const added = b.paste(copies([box('l', 0), box('r', 200)], { x: 0, y: 0 }));
    expect(added.every(i => i.layer === layer.id)).toBe(true);
    b.undo();
    expect(b.items.length).toBe(before);
  });
});

describe('textOf', () => {
  it('is what another program would want: links and written text', () => {
    const image: Item = { id: 'i', kind: 'image', source: { kind: 'link', url: 'https://x/y.jpg', page: 'https://x', title: '' }, x: 0, y: 0, w: 1, h: 1 };
    expect(textOf([image, { ...box('t', 0), text: 'hola' } as Item])).toBe('https://x/y.jpg\nhola');
  });
  it('is never empty, so the app can recognise its own copy', () => {
    expect(textOf([box('l', 0)]).length).toBeGreaterThan(0);
  });
});
