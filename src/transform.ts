import type { Point } from './camera';

export type Box = { x: number; y: number; w: number; h: number; rot?: number };
export const MIN_SIZE = 16;

const turn = (p: Point, a: number): Point => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });
export const center = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const fromCenter = (b: Box, dx: number, dy: number): Point => {
  const c = center(b), r = turn({ x: dx, y: dy }, b.rot ?? 0);
  return { x: c.x + r.x, y: c.y + r.y };
};

/** Corner directions, clockwise from top left. */
const DIRS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
export const corners = (b: Box): Point[] => DIRS.map(([sx, sy]) => fromCenter(b, (sx * b.w) / 2, (sy * b.h) / 2));
export const rotateHandle = (b: Box, gap: number): Point => fromCenter(b, 0, -b.h / 2 - gap);

export function contains(b: Box, p: Point): boolean {
  const c = center(b), l = turn({ x: p.x - c.x, y: p.y - c.y }, -(b.rot ?? 0));
  return Math.abs(l.x) <= b.w / 2 && Math.abs(l.y) <= b.h / 2;
}

export function resizeFromCorner<T extends Box>(b: T, corner: number, p: Point, keepRatio: boolean): T {
  const [sx, sy] = DIRS[corner];
  const anchor = corners(b)[(corner + 2) % 4];
  const local = turn({ x: p.x - anchor.x, y: p.y - anchor.y }, -(b.rot ?? 0));
  let w = local.x * sx, h = local.y * sy;
  if (keepRatio) {
    const scale = Math.max(w / b.w, h / b.h, MIN_SIZE / Math.max(b.w, b.h));
    w = b.w * scale; h = b.h * scale;
  } else { w = Math.max(MIN_SIZE, w); h = Math.max(MIN_SIZE, h); }
  const half = turn({ x: (sx * w) / 2, y: (sy * h) / 2 }, b.rot ?? 0);
  return { ...b, w, h, x: anchor.x + half.x - w / 2, y: anchor.y + half.y - h / 2 };
}

export function rotationTo(b: Box, p: Point, snap: boolean): number {
  const c = center(b);
  const angle = Math.atan2(p.y - c.y, p.x - c.x) + Math.PI / 2;
  const step = Math.PI / 12;
  return snap ? Math.round(angle / step) * step : angle;
}
