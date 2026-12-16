import { describe, expect, it } from 'vitest';
import { Board, type Item } from '../src/board';
import { boundsOf, hit, itemsIn, scaleItem, translate } from '../src/select';

const image = (id: string, x: number, y: number, rot = 0): Item => ({ kind: 'image', id, source: { kind: 'file', name: id }, x, y, w: 100, h: 50, rot });
const stroke: Item = { kind: 'stroke', id: 's', color: '#fff', size: 10, pressure: false, points: [[0, 200, 0.5], [100, 200, 0.5]] };

describe('seleccion', () => {
  it('el recuadro toma todo lo que toca, imagenes y trazos', () => {
    const items = [image('a', 0, 0), image('b', 300, 0), stroke];
    expect(itemsIn(items, { x: 90, y: 40, w: -60, h: 180 })).toEqual(['a', 's']);
    expect(itemsIn(items, { x: 600, y: 600, w: 5, h: 5 })).toEqual([]);
  });
  it('un clic toma lo de mas arriba', () => {
    const items = [image('a', 0, 0), image('b', 20, 0), stroke];
    expect(hit(items, { x: 50, y: 25 }, 4)?.id).toBe('b');
    expect(hit(items, { x: 50, y: 206 }, 4)?.id).toBe('s');
    expect(hit(items, { x: 50, y: 400 }, 4)).toBeUndefined();
  });
  it('la caja del grupo cuenta el giro y el grosor', () => {
    const b = boundsOf([image('a', 0, 0, Math.PI / 2)])!;
    expect([b.x, b.y, b.w, b.h].map(Math.round)).toEqual([25, -25, 50, 100]);
    expect(boundsOf([stroke])).toEqual({ x: -5, y: 195, w: 110, h: 10 });
    expect(boundsOf([])).toBeUndefined();
  });
  it('mueve y escala imagenes y trazos', () => {
    expect(translate(image('a', 1, 2), 10, 20)).toMatchObject({ x: 11, y: 22 });
    expect(translate(stroke, 10, 20)).toMatchObject({ points: [[10, 220, 0.5], [110, 220, 0.5]] });
    expect(scaleItem(image('a', 10, 10), { x: 0, y: 0 }, 2)).toMatchObject({ x: 20, y: 20, w: 200, h: 100 });
    expect(scaleItem(stroke, { x: 0, y: 200 }, 0.5)).toMatchObject({ size: 5, points: [[0, 200, 0.5], [50, 200, 0.5]] });
  });
});

describe('cambios en grupo', () => {
  const make = () => {
    const b = new Board();
    const ids = ['a', 'b', 'c'].map(name => b.addImage({ source: { kind: 'file', name }, x: 0, y: 0, w: 10, h: 10 }).id);
    return { b, ids };
  };
  const names = (b: Board) => b.items.map(i => (i.kind === 'image' && i.source.kind === 'file' ? i.source.name : i.kind));

  it('elimina varios y vuelve con un solo deshacer', () => {
    const { b, ids } = make();
    b.remove([ids[0], ids[2]]);
    expect(names(b)).toEqual(['b']);
    b.undo();
    expect(names(b)).toEqual(['a', 'b', 'c']);
  });
  it('duplica varios, incluidos trazos, en un solo paso', () => {
    const { b, ids } = make();
    const s = b.addStroke({ color: '#fff', size: 2, pressure: false, points: [[0, 0, 0.5]] });
    const copies = b.duplicateMany([ids[0], s.id]);
    expect(copies).toHaveLength(2);
    expect(b.items).toHaveLength(6);
    expect(copies[1]).toMatchObject({ kind: 'stroke', points: [[24, 24, 0.5]] });
    b.undo();
    expect(b.items).toHaveLength(4);
  });
  it('ordena varios conservando su orden entre ellos', () => {
    const { b, ids } = make();
    b.reorder([ids[1], ids[0]], 'front');
    expect(names(b)).toEqual(['c', 'a', 'b']);
    b.reorder([ids[1]], 'back');
    expect(names(b)).toEqual(['b', 'c', 'a']);
  });
  it('patch cambia solo lo indicado, sin crear pasos de deshacer', () => {
    const { b } = make();
    b.checkpoint();
    b.patch([translate(b.items[1], 5, 5)]);
    expect(b.items[1]).toMatchObject({ x: 5, y: 5 });
    b.undo();
    expect(b.items[1]).toMatchObject({ x: 0, y: 0 });
  });
});
