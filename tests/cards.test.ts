import { describe, expect, it } from 'vitest';
import { cardInfo, cardSource, pictureOf, videoSize, type CardItem } from '../src/cards';
import { emptyLibrary } from '../src/library';

const video = (w: number, h: number): CardItem => ({ id: 'v', kind: 'card', card: 'video', ref: 'clip.mp4', title: 'clip', x: 0, y: 0, w, h });

describe('video cards', () => {
  it('takes the shape of its video, inside a 300 square', () => {
    expect(videoSize(1920, 1080)).toEqual([300, 169]);
    expect(videoSize(1080, 1920)).toEqual([169, 300]);
  });

  it('is drawn without squashing whatever its size', () => {
    const info = cardInfo(video(300, 169), emptyLibrary());
    expect(info.w / info.h).toBeCloseTo(300 / 169);
  });

  it('finds its file, even one no longer in the library', () => {
    expect(cardSource(video(300, 169), emptyLibrary())).toEqual({ kind: 'file', name: 'clip.mp4' });
  });

  it('needs a picture loaded, unlike a note', () => {
    expect(pictureOf(video(300, 169), emptyLibrary())).not.toBeNull();
    expect(pictureOf({ ...video(240, 200), card: 'note' }, emptyLibrary())).toBeNull();
  });
});
