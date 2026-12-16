/** Turns canvas items into a picture: for exports and for flattening. */
import type { Item } from './board';
import { cardInfo, cardSource } from './cards';
import type { Library } from './library';
import { paintItem } from './paint';
import { boundsOf, type Rect } from './select';
import { readImage } from './store';
import { loadPoster } from './thumbs';

const MAX_SIDE = 8000, MAX_PIXELS = 32e6;

export async function renderItems(items: Item[], library: Library, opts: { background?: string; pad?: number; scale?: number; mono?: (i: Item) => boolean }) {
  const bounds = boundsOf(items);
  if (!bounds) return null;
  const pad = opts.pad ?? 24;
  const region: Rect = { x: bounds.x - pad, y: bounds.y - pad, w: bounds.w + 2 * pad, h: bounds.h + 2 * pad };
  const scale = Math.min(opts.scale ?? 2, MAX_SIDE / Math.max(region.w, region.h), Math.sqrt(MAX_PIXELS / (region.w * region.h)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(region.w * scale));
  canvas.height = Math.max(1, Math.round(region.h * scale));
  const g = canvas.getContext('2d')!;
  if (opts.background) { g.fillStyle = opts.background; g.fillRect(0, 0, canvas.width, canvas.height); }
  // Originals, not thumbnails; each one is let go after it is painted.
  const pictures = new Map<string, ImageBitmap | null>();
  for (const i of items) if (i.kind === 'image') pictures.set(i.id, await readImage(i.source).then(b => createImageBitmap(b)).catch(() => null));
  const stills = new Map<string, HTMLImageElement>();
  for (const i of items) if (i.kind === 'card' && i.card === 'video') await loadPoster(cardSource(i, library)).then(p => stills.set(i.id, p), () => {});
  g.scale(canvas.width / region.w, canvas.height / region.h);
  g.translate(-region.x, -region.y);
  for (const item of items) paintItem(g, item, { picture: i => pictures.get(i.id) ?? null, card: i => cardInfo(i, library), still: i => stills.get(i.id) ?? null, mono: opts.mono });
  pictures.forEach(p => p?.close());
  return { canvas, region };
}

export const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('no se pudo generar la imagen'))), type, quality));
