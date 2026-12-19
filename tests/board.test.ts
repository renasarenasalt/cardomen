import { describe, it, expect } from 'vitest';
import { Board } from '../src/board';
const line = { color: '#fff', size: 4, pressure: false, points: [[0, 0, 0.5], [100, 0, 0.5]] as [number, number, number][] };
describe('board', () => {
  it('erases a short stroke when the eraser covers it', () => {
    const b = new Board(); b.addStroke({ ...line, points: [[48, 0, 0.5], [52, 0, 0.5]] });
    expect(b.eraseAt({ x: 50, y: 3 }, 6)).toBe(true); expect(b.items).toHaveLength(0);
  });
  it('leaves far strokes alone', () => {
    const b = new Board(); b.addStroke(line);
    expect(b.eraseAt({ x: 50, y: 40 }, 2)).toBe(false); expect(b.items).toHaveLength(1);
  });
  it('erases a single dot', () => {
    const b = new Board(); b.addStroke({ ...line, points: [[5, 5, 0.5]] });
    expect(b.eraseAt({ x: 6, y: 5 }, 2)).toBe(true);
  });
  it('undoes add, erase and move', () => {
    const b = new Board(); b.addStroke(line); const img = b.addImage({ source: { kind: 'file', name: 'a' }, x: 0, y: 0, w: 10, h: 10 });
    b.checkpoint(); b.update(img.id, { x: 40, y: 50 }); b.undo();
    expect(b.items.find(i => i.id === img.id)).toMatchObject({ x: 0, y: 0 });
    b.eraseAt({ x: 50, y: 0 }, 2); b.undo(); expect(b.items).toHaveLength(2);
    b.undo(); b.undo(); b.undo(); expect(b.items).toHaveLength(0);
  });
  it('finds the topmost image under a point', () => {
    const b = new Board(); b.addImage({ source: { kind: 'file', name: 'a' }, x: 0, y: 0, w: 10, h: 10 });
    const top = b.addImage({ source: { kind: 'file', name: 'b' }, x: 0, y: 0, w: 10, h: 10 });
    expect(b.imageAt({ x: 5, y: 5 })?.id).toBe(top.id); expect(b.imageAt({ x: 50, y: 5 })).toBeUndefined();
  });
});
describe('board persistence', () => {
  it('removes an item and undoes it', () => {
    const b = new Board(); const i = b.addImage({ source: { kind: 'file', name: 'a.png' }, x: 0, y: 0, w: 1, h: 1 });
    b.remove(i.id); expect(b.items).toHaveLength(0); b.undo(); expect(b.items).toHaveLength(1);
  });
  it('round-trips through text', () => {
    const b = new Board(); b.addStroke(line);
    const other = new Board(); other.load(b.serialize()); expect(other.items).toEqual(b.items);
  });
  it('refuses a damaged file and keeps what it had', () => {
    const b = new Board(); b.addStroke(line);
    expect(() => b.load('{"items":[{"kind":"nope"}]}')).toThrow(); expect(() => b.load('{')).toThrow();
    expect(b.items).toHaveLength(1);
  });
});

describe('eraser cuts strokes', () => {
  const line = (): any => ({ color: '#fff', size: 4, pressure: false, points: [[0, 0, 0.5], [100, 0, 0.5]] });
  it('leaves both ends of a stroke it crosses in the middle', () => {
    const b = new Board(); b.addStroke(line());
    expect(b.eraseAt({ x: 50, y: 0 }, 5)).toBe(true);
    const parts = b.items.filter(i => i.kind === 'stroke') as any[];
    expect(parts).toHaveLength(2);
    const xs = parts.map(p => p.points.map((q: number[]) => q[0]));
    expect(Math.max(...xs[0])).toBeLessThan(50); expect(Math.min(...xs[1])).toBeGreaterThan(50);
    expect(Math.max(...xs[0])).toBeGreaterThan(35); expect(Math.min(...xs[1])).toBeLessThan(65);
  });
  it('shortens a stroke touched at its end and keeps it as one', () => {
    const b = new Board(); b.addStroke(line());
    b.eraseAt({ x: 100, y: 0 }, 10);
    expect(b.items).toHaveLength(1);
    expect(Math.max(...(b.items[0] as any).points.map((q: number[]) => q[0]))).toBeLessThan(90);
  });
  it('removes a stroke that is entirely under the eraser, and a whole drag is one undo', () => {
    const b = new Board(); b.addStroke(line());
    expect(b.eraseAt({ x: 20, y: 0 }, 10)).toBe(true);
    expect(b.eraseAt({ x: 40, y: 0 }, 10, false)).toBe(true);
    b.undo(); expect(b.items).toHaveLength(1); expect((b.items[0] as any).points).toHaveLength(2);
  });
});
