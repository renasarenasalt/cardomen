/**
 * Pixel layers. Their paint lives in square tiles that exist only where something was painted,
 * so the canvas stays endless. Each tile is a picture kept as a data URL in the drawing, and the
 * canvas it is edited on is kept here, keyed by the tile's id.
 */
import type { Item } from './board';

export const TILE = 512; // world units a tile covers
export const DENSITY = 2; // pixels per world unit
export type RasterItem = Extract<Item, { kind: 'raster' }>;
export type RasterData = { tx: number; ty: number; data: string };
export type Box = { x: number; y: number; w: number; h: number };

type Entry = { data: string; canvas: HTMLCanvasElement };
const cache = new Map<string, Entry>();
const loading = new Map<string, Promise<void>>();
let loaded: (id: string) => void = () => {};
/** Called when a tile's picture has been read, so it can be drawn. */
export const onRasterLoad = (run: (id: string) => void) => { loaded = run; };

export function blankTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = TILE * DENSITY;
  return c;
}

/** Tiles (as grid positions) that a box touches. */
export function tilesIn(box: Box): [number, number][] {
  const x0 = Math.floor(box.x / TILE), x1 = Math.floor((box.x + box.w) / TILE);
  const y0 = Math.floor(box.y / TILE), y1 = Math.floor((box.y + box.h) / TILE);
  const out: [number, number][] = [];
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) out.push([tx, ty]);
  return out;
}
export const tileBox = (tx: number, ty: number): Box => ({ x: tx * TILE, y: ty * TILE, w: TILE, h: TILE });

/** Reads a tile's picture into the cache; resolves when it can be used. */
export function ensure(item: RasterItem): Promise<void> {
  const known = cache.get(item.id);
  if (known?.data === item.data) return Promise.resolve();
  const pending = loading.get(item.id + item.data.length);
  if (pending) return pending;
  const run = new Promise<void>(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = blankTile();
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      cache.set(item.id, { data: item.data, canvas });
      loading.delete(item.id + item.data.length);
      loaded(item.id);
      resolve();
    };
    img.onerror = () => { loading.delete(item.id + item.data.length); resolve(); };
    img.src = item.data;
  });
  loading.set(item.id + item.data.length, run);
  return run;
}

/** The tile's canvas when it is ready; otherwise starts reading it and gives back the last one, if any. */
export function canvasOf(item: RasterItem): HTMLCanvasElement | null {
  const known = cache.get(item.id);
  if (known?.data === item.data) return known.canvas;
  void ensure(item);
  return known?.canvas ?? null;
}

export function keep(id: string, data: string, canvas: HTMLCanvasElement) { cache.set(id, { data, canvas }); }
export const forget = (id: string) => { cache.delete(id); };

/** True when nothing is painted on the canvas. */
export function isBlank(canvas: HTMLCanvasElement): boolean {
  const px = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < px.length; i += 4) if (px[i]) return false;
  return true;
}

/** Sets the transform so that drawing in world units lands on the tile's pixels. */
export function aim(g: CanvasRenderingContext2D, tx: number, ty: number) {
  g.setTransform(DENSITY, 0, 0, DENSITY, -tx * TILE * DENSITY, -ty * TILE * DENSITY);
}
