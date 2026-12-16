/** Copy and paste of what is on a canvas. */
import type { Item } from './board';
import type { Point } from './camera';
import { boundsOf, translate } from './select';

/** New items like these, centred on a point. Arrows stay stuck only to what was copied with them. */
export function copies(items: Item[], at: Point): Item[] {
  const bounds = boundsOf(items);
  if (!bounds) return [];
  const ids = new Map(items.map(i => [i.id, crypto.randomUUID() as string]));
  const dx = at.x - bounds.x - bounds.w / 2, dy = at.y - bounds.y - bounds.h / 2;
  return items.map(item => {
    const made = { ...translate(item, dx, dy), id: ids.get(item.id)! };
    if (made.kind !== 'shape') return made;
    if (made.from) made.from = ids.get(made.from);
    if (made.to) made.to = ids.get(made.to);
    if (!made.from) delete made.from;
    if (!made.to) delete made.to;
    return made;
  });
}

const SHAPE_NAMES = { rect: 'Rectángulo', ellipse: 'Óvalo', diamond: 'Rombo', line: 'Línea', arrow: 'Flecha', text: 'Texto' };

/** What other programs receive as text, and how the app knows the clipboard still holds its copy. */
export function textOf(items: Item[]): string {
  return items.map(i => {
    if (i.kind === 'image') return i.source.kind === 'link' ? i.source.url : i.source.name;
    if (i.kind === 'shape') return i.text || SHAPE_NAMES[i.shape];
    if (i.kind === 'card') return i.text || i.title || 'Archivo';
    return i.kind === 'fill' ? 'Relleno' : i.kind === 'stroke' ? 'Trazo' : 'Píxeles';
  }).join('\n');
}
