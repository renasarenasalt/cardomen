import { describe, expect, it } from 'vitest';
import { Board, type Item, type ShapeData } from '../src/board';
import { linePixels } from '../src/pixels';
import { boundsOf, hit, scaleItem, translate } from '../src/select';
import { bindableAt, edgePoint, makeBox, release, snap45 } from '../src/shapes';

const data = (shape: ShapeData['shape'], x: number, y: number, w: number, h: number, more: Partial<ShapeData> = {}): ShapeData =>
  ({ shape, x, y, w, h, color: '#fff', size: 4, font: 18, ...more });
const item = (id: string, d: ShapeData) => ({ kind: 'shape' as const, id, ...d });

describe('formas', () => {
  it('arrastrar en cualquier direccion da una caja positiva', () => {
    expect(makeBox({ x: 100, y: 100 }, { x: 40, y: 160 }, false)).toEqual({ x: 40, y: 100, w: 60, h: 60 });
    expect(makeBox({ x: 0, y: 0 }, { x: 80, y: -20 }, true)).toEqual({ x: 0, y: -80, w: 80, h: 80 });
  });
  it('Shift deja las lineas cada 45 grados', () => {
    const p = snap45({ x: 0, y: 0 }, { x: 100, y: 8 });
    expect(p.y).toBeCloseTo(0);
    expect(p.x).toBeCloseTo(Math.hypot(100, 8));
  });
  it('el borde de cada forma es donde llega la flecha', () => {
    const toward = { x: 500, y: 50 };
    expect(edgePoint(item('a', data('rect', 0, 0, 100, 100)), toward, 0)).toEqual({ x: 100, y: 50 });
    expect(edgePoint(item('a', data('ellipse', 0, 0, 100, 100)), { x: 500, y: 500 }, 0).x).toBeCloseTo(50 + 50 / Math.SQRT2);
    expect(edgePoint(item('a', data('diamond', 0, 0, 100, 100)), { x: 500, y: 500 }, 0).x).toBeCloseTo(75);
  });
});

describe('flechas que se ajustan', () => {
  const make = () => {
    const b = new Board();
    const a = b.addShape(data('rect', 0, 0, 100, 100));
    const c = b.addShape(data('rect', 300, 0, 100, 100));
    const arrow = b.addShape(data('arrow', 50, 50, 300, 0, { from: a.id, to: c.id }));
    return { b, a, c, arrow: () => b.items.find(i => i.id === arrow.id) as Extract<Item, { kind: 'shape' }> };
  };
  it('salen del borde y siguen a las formas al moverlas', () => {
    const { b, c, arrow } = make();
    expect([arrow().x, arrow().w]).toEqual([106, 188]);
    b.patch([translate(c, 0, 300)]);
    expect(arrow().w).toBeGreaterThan(50);
    expect(arrow().h).toBeGreaterThan(150);
  });
  it('si se borra una forma la flecha se queda donde estaba', () => {
    const { b, c, arrow } = make();
    const before = { ...arrow() };
    b.remove(c.id);
    expect(arrow()).toMatchObject({ x: before.x, w: before.w, from: before.from });
    expect(arrow().to).toBeUndefined();
  });
  it('al duplicar todo junto las copias se unen entre si', () => {
    const { b } = make();
    const copies = b.duplicateMany(b.items.map(i => i.id)) as Extract<Item, { kind: 'shape' }>[];
    expect(copies[2].from).toBe(copies[0].id);
    expect(copies[2].to).toBe(copies[1].id);
  });
  it('mover solo la flecha la suelta', () => {
    const { b, arrow } = make();
    const [loose] = release([arrow()], new Set([arrow().id])) as ReturnType<typeof arrow>[];
    expect(loose.from).toBeUndefined();
    expect(loose.x).toBe(arrow().x);
    expect(bindableAt(b.items, { x: 50, y: 50 })?.kind).toBe('shape');
  });
  it('se guardan y vuelven a abrir', () => {
    const { b } = make();
    const copy = new Board();
    copy.load(b.serialize());
    expect(copy.items).toEqual(b.items);
  });
});

describe('pixeles', () => {
  it('une dos puntos sin huecos', () => {
    expect(linePixels([0, 0], [3, 1])).toEqual([[0, 0], [1, 0], [2, 1], [3, 1]]);
    expect(linePixels([2, 2], [2, 2])).toEqual([[2, 2]]);
  });
  it('se seleccionan, escalan y el borrador quita pixel por pixel', () => {
    const b = new Board();
    const p = b.addPixels({ color: '#fff', x: 0, y: 0, cell: 10, cells: [[0, 0], [1, 0], [2, 0]] });
    expect(boundsOf([p])).toEqual({ x: 0, y: 0, w: 30, h: 10 });
    expect(hit(b.items, { x: 15, y: 5 }, 0)?.id).toBe(p.id);
    expect(hit(b.items, { x: 15, y: 40 }, 0)).toBeUndefined();
    expect(scaleItem(p, { x: 0, y: 0 }, 2)).toMatchObject({ cell: 20 });
    b.eraseAt({ x: 15, y: 5 }, 2);
    expect(b.items[0]).toMatchObject({ cells: [[0, 0], [2, 0]] });
    b.eraseAt({ x: 5, y: 5 }, 30);
    expect(b.items).toEqual([]);
  });
});
