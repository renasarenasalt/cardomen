/** Geometry of shapes, and of the arrows that stick to them. */
import type { Item } from './board';
import type { Point } from './camera';
import { center, contains, type Box } from './transform';

export type Shape = Extract<Item, { kind: 'shape' }>;
const GAP = 6;

/** Lines and arrows run from (x, y) to (x + w, y + h). */
export const isLine = (item: Item): item is Shape & { shape: 'line' | 'arrow' } => item.kind === 'shape' && (item.shape === 'line' || item.shape === 'arrow');

export function makeBox(a: Point, b: Point, square: boolean) {
  let dx = b.x - a.x, dy = b.y - a.y;
  if (square) {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * side;
    dy = Math.sign(dy || 1) * side;
  }
  return { x: Math.min(a.x, a.x + dx), y: Math.min(a.y, a.y + dy), w: Math.abs(dx), h: Math.abs(dy) };
}

export function snap45(from: Point, to: Point): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y), step = Math.PI / 4;
  const angle = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / step) * step;
  return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
}

/** What an arrow end can stick to: the topmost shape or picture under a point. */
export const bindableAt = (items: Item[], p: Point): Item | undefined =>
  [...items].reverse().find(i => (i.kind === 'image' || i.kind === 'card' || (i.kind === 'shape' && !isLine(i))) && contains(i as Box, p));

/** Where a line from the middle of `target` toward `toward` leaves its outline. */
export function edgePoint(target: Item, toward: Point, gap = GAP): Point {
  const box = target as Box;
  const c = center(box), rot = target.kind === 'image' ? target.rot ?? 0 : 0;
  const dx = toward.x - c.x, dy = toward.y - c.y;
  const length = Math.hypot(dx, dy);
  if (!length) return c;
  // Measured in the box's own axes, so turned pictures work too.
  const lx = Math.abs(dx * Math.cos(rot) + dy * Math.sin(rot)), ly = Math.abs(dy * Math.cos(rot) - dx * Math.sin(rot));
  const rx = box.w / 2 || 1, ry = box.h / 2 || 1;
  const kind = target.kind === 'shape' ? target.shape : 'rect';
  const t = kind === 'ellipse' ? 1 / Math.hypot(lx / rx, ly / ry)
    : kind === 'diamond' ? 1 / (lx / rx + ly / ry)
    : 1 / Math.max(lx / rx, ly / ry);
  const k = t + gap / length;
  return { x: c.x + dx * k, y: c.y + dy * k };
}

const round = (v: number) => Math.round(v * 100) / 100;

/** Recomputes every arrow that is stuck to something. Unchanged items keep their identity. */
export function reroute(items: Item[]): Item[] {
  const byId = new Map(items.map(i => [i.id, i]));
  return items.map(item => {
    if (!isLine(item) || (!item.from && !item.to)) return item;
    const from = item.from ? byId.get(item.from) : undefined, to = item.to ? byId.get(item.to) : undefined;
    const start = from ? center(from as Box) : { x: item.x, y: item.y };
    const end = to ? center(to as Box) : { x: item.x + item.w, y: item.y + item.h };
    const a = from ? edgePoint(from, end) : start, b = to ? edgePoint(to, start) : end;
    const next = { x: round(a.x), y: round(a.y), w: round(b.x - a.x), h: round(b.y - a.y), from: from?.id, to: to?.id };
    const same = (['x', 'y', 'w', 'h', 'from', 'to'] as const).every(k => item[k] === next[k]);
    if (same) return item;
    const out: Shape = { ...item, ...next };
    if (!out.from) delete out.from;
    if (!out.to) delete out.to;
    return out;
  });
}

/** Lets go of anything that is not moving along, so moving an arrow detaches it. */
export function release(list: Item[], moving: Set<string>): Item[] {
  return list.map(item => {
    if (!isLine(item)) return item;
    const out = { ...item };
    if (out.from && !moving.has(out.from)) delete out.from;
    if (out.to && !moving.has(out.to)) delete out.to;
    return out;
  });
}
