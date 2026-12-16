import { describe, expect, it } from 'vitest';
import { BLENDS, blendOf } from '../src/blend';
import { Board } from '../src/board';

describe('blend modes of a layer', () => {
  it('offers each one once, under the name the 2D canvas knows', () => {
    const ids = BLENDS.map(b => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('multiply');
  });
  it('treats an unknown mode from a file or a room as normal', () => {
    expect(blendOf({ id: 'a', name: 'A', blend: 'nope' as never })).toBeUndefined();
    expect(blendOf({ id: 'a', name: 'A', blend: 'screen' })).toBe('screen');
  });
  it('is saved, copied with the layer and undone', () => {
    const board = new Board();
    const layer = board.layers[0];
    board.setLayer(layer.id, { blend: 'multiply' });
    const again = new Board();
    again.load(board.serialize());
    expect(again.layers[0].blend).toBe('multiply');
    expect(board.duplicateLayer(layer.id)!.id).not.toBe(layer.id);
    expect(board.layers.at(-1)!.blend).toBe('multiply');
    board.undo(); board.undo(); board.undo();
    expect(board.layers[0].blend).toBeUndefined();
  });
});
