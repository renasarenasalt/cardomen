import { describe, expect, it } from 'vitest';
import { Board } from '../src/board';
import { TILE, tilesIn, tileBox } from '../src/raster';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('raster tiles', () => {
  it('lists the tiles a box touches', () => {
    expect(tilesIn({ x: 10, y: 10, w: 20, h: 20 })).toEqual([[0, 0]]);
    expect(tilesIn({ x: TILE - 5, y: 0, w: 10, h: 10 })).toEqual([[0, 0], [1, 0]]);
    expect(tilesIn({ x: -1, y: -1, w: 2, h: 2 }).length).toBe(4);
  });
  it('knows where a tile sits', () => {
    expect(tileBox(2, -1)).toEqual({ x: 2 * TILE, y: -TILE, w: TILE, h: TILE });
  });
  it('adds, replaces and removes tiles in one undo step each', () => {
    const b = new Board();
    b.addLayer('Px', true);
    const layer = b.active;
    b.setTiles(layer, [{ id: 't1', tx: 0, ty: 0, data: PNG }]);
    expect(b.tiles().length).toBe(1);
    b.setTiles(layer, [{ id: 't1', tx: 0, ty: 0, data: null }]);
    expect(b.tiles().length).toBe(0);
    b.undo();
    expect(b.tiles().length).toBe(1);
  });
  it('converts a layer to pixels in one undo step', () => {
    const b = new Board();
    const layer = b.active;
    b.addStroke({ color: '#fff', size: 4, pressure: false, points: [[0, 0], [30, 30]] } as never);
    const id = b.items[0].id;
    b.checkpoint();
    b.convertLayer(layer, [id], [{ id: 'p', tx: 0, ty: 0, data: PNG }]);
    expect(b.layers.find(l => l.id === layer)?.raster).toBe(true);
    expect(b.items.some(i => i.kind === 'stroke')).toBe(false);
    b.undo();
    expect(b.items.some(i => i.kind === 'stroke')).toBe(true);
  });
});
