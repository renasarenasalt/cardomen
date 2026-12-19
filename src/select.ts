/** Picking, measuring and transforming any mix of images and strokes. */
import { shapeHit, strokeHit, type Item } from './board';
import type { Point } from './camera';
import { isLine } from './shapes';
import { fillHit } from './fill';
import { mapRings } from './zone';
import { contains, corners } from './transform';
import { TILE } from './raster';

export type Rect = { x: number; y: number; w: number; h: number };

function itemBounds(item: Item): Rect {
  if (item.kind === 'raster') return { x: item.tx * TILE, y: item.ty * TILE, w: TILE, h: TILE };
  const reach = item.kind === 'stroke' || isLine(item) ? item.size / 2 : 0;
  const points: number[][] = item.kind === 'stroke' ? item.points
    : item.kind === 'pixels' ? item.cells.flatMap(([cx, cy]) => [
      [item.x + cx * item.cell, item.y + cy * item.cell], [item.x + (cx + 1) * item.cell, item.y + (cy + 1) * item.cell]])
    : isLine(item) ? [[item.x, item.y], [item.x + item.w, item.y + item.h]]
    : corners(item).map(p => [p.x, p.y]);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const [x, y] of points) { left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y); }
  return { x: left - reach, y: top - reach, w: right - left + 2 * reach, h: bottom - top + 2 * reach };
}

export function boundsOf(items: Item[]): Rect | undefined {
  if (!items.length) return;
  const boxes = items.map(itemBounds);
  const left = Math.min(...boxes.map(b => b.x)), top = Math.min(...boxes.map(b => b.y));
  return { x: left, y: top, w: Math.max(...boxes.map(b => b.x + b.w)) - left, h: Math.max(...boxes.map(b => b.y + b.h)) - top };
}

/** Ids of everything a dragged rectangle touches. Width and height may be negative. */
export function itemsIn(items: Item[], drag: Rect): string[] {
  const left = Math.min(drag.x, drag.x + drag.w), right = Math.max(drag.x, drag.x + drag.w);
  const top = Math.min(drag.y, drag.y + drag.h), bottom = Math.max(drag.y, drag.y + drag.h);
  return items.filter(item => {
    const b = itemBounds(item);
    return b.x <= right && b.x + b.w >= left && b.y <= bottom && b.y + b.h >= top;
  }).map(i => i.id);
}

function touches(item: Item, p: Point, reach: number): boolean {
  if (item.kind === 'image' || item.kind === 'card') return contains(item, p);
  if (item.kind === 'stroke') return strokeHit(item, p, reach);
  if (item.kind === 'pixels') return item.cells.some(([cx, cy]) =>
    p.x >= item.x + cx * item.cell - reach && p.x <= item.x + (cx + 1) * item.cell + reach &&
    p.y >= item.y + cy * item.cell - reach && p.y <= item.y + (cy + 1) * item.cell + reach);
  if (item.kind === 'fill') return fillHit(item, p.x, p.y);
  if (item.kind === 'raster') return false;
  // A click inside a box selects it, so its label is easy to reach.
  return (!isLine(item) && contains(item, p)) || shapeHit(item, p, reach);
}

export const hit = (items: Item[], p: Point, reach: number): Item | undefined =>
  [...items].reverse().find(i => touches(i, p, reach));

export function translate(item: Item, dx: number, dy: number): Item {
  if (item.kind === 'raster') return item;
  if (item.kind !== 'stroke') return { ...item, x: item.x + dx, y: item.y + dy };
  const clip = item.clip && mapRings(item.clip, (x, y) => [x + dx, y + dy]);
  return { ...item, clip, points: item.points.map(([x, y, p]) => [x + dx, y + dy, p]) };
}

export function scaleItem(item: Item, anchor: Point, k: number): Item {
  if (item.kind === 'raster') return item;
  const sx = (x: number) => anchor.x + (x - anchor.x) * k;
  const sy = (y: number) => anchor.y + (y - anchor.y) * k;
  if (item.kind === 'stroke') {
    const clip = item.clip && mapRings(item.clip, (x, y) => [sx(x), sy(y)]);
    return { ...item, clip, size: item.size * k, points: item.points.map(([x, y, p]) => [sx(x), sy(y), p]) };
  }
  if (item.kind === 'pixels') return { ...item, x: sx(item.x), y: sy(item.y), cell: item.cell * k };
  const moved = { ...item, x: sx(item.x), y: sy(item.y), w: item.w * k, h: item.h * k };
  return moved.kind === 'shape' ? { ...moved, size: moved.size * k, font: moved.font * k } : moved;
}

/** The part two touching rectangles share. */
export function overlap(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y };
}
