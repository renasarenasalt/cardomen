/** A small picture of a canvas, framed on where the most work happened. */
import { hotRegion } from './activity';
import type { Board } from './board';
import { cardInfo, cardSource } from './cards';
import { emptyLibrary, type Library } from './library';
import { paintItem } from './paint';
import { boundsOf, itemsIn, overlap } from './select';
import { loadImage, loadPoster } from './thumbs';

export async function drawThumbnail(canvas: HTMLCanvasElement, board: Board, library: Library = emptyLibrary()) {
  const all = board.visible();
  const hot = hotRegion(board.activity);
  // Fall back to everything when nothing is left where the work was.
  const inside = new Set(hot ? itemsIn(all, hot) : []);
  const near = boundsOf(all.filter(i => inside.has(i.id)));
  // Centred on what is inside the zone, not on the zone's grid cell.
  const region = hot && near ? overlap(hot, near) : boundsOf(all);
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!region) return;
  const zoom = Math.min(1, canvas.width / (region.w * 1.08), canvas.height / (region.h * 1.08));
  const visible = new Set(itemsIn(all, {
    x: region.x + region.w / 2 - canvas.width / zoom / 2, y: region.y + region.h / 2 - canvas.height / zoom / 2,
    w: canvas.width / zoom, h: canvas.height / zoom,
  }));
  const items = all.filter(i => visible.has(i.id));
  // Load first so everything is painted in its stacking order.
  const pictures = new Map<string, CanvasImageSource | null>();
  const stills = new Map<string, HTMLImageElement>();
  await Promise.all(items.map(async i => {
    if (i.kind === 'image') pictures.set(i.id, await loadImage(i.source).catch(() => null));
    else if (i.kind === 'card' && i.card === 'video') await loadPoster(cardSource(i, library)).then(p => stills.set(i.id, p), () => {});
  }));
  g.save();
  g.translate(canvas.width / 2, canvas.height / 2);
  g.scale(zoom, zoom);
  g.translate(-region.x - region.w / 2, -region.y - region.h / 2);
  for (const item of items) paintItem(g, item, { picture: i => pictures.get(i.id) ?? null, card: i => cardInfo(i, library), still: i => stills.get(i.id) ?? null, mono: i => board.isMono(i) });
  g.restore();
}
