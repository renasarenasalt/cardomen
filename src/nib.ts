/**
 * Brushes that are not solid: the soft one, and the one with a hard side and a soft side that
 * gives depth. Both are built from see-through layers, so they look the same on screen and in a file.
 */
import { getStroke, getStrokePoints } from 'perfect-freehand';
import type { StrokeData } from './board';
import { oneCap, STREAMLINE } from './outline';

export type Wash = { width: number; alpha: number }; // width as a part of the brush size

/** How solid a spot is once all the layers are on it. */
export const total = (washes: Wash[]) => 1 - washes.reduce((left, w) => left * (1 - w.alpha), 1);

/** Layers from the widest to the narrowest, so that together they reach `cover(part of the way in)`. */
function washes(n: number, cover: (t: number) => number): Wash[] {
  return Array.from({ length: n }, (_, i) => {
    const before = cover(i / n), now = cover((i + 1) / n);
    return { width: (n - i) / n, alpha: before >= 1 ? 1 : 1 - (1 - now) / (1 - before) };
  });
}
export const SOFT = washes(24, t => 0.92 * t * t * (3 - 2 * t));
export const SIDE = washes(32, t => t);

type Point = [number, number];
/** The hard and soft edges along a stroke; the hard one is on the left of where it goes. */
export function sideEdges(points: StrokeData['points'], size: number, pressure: boolean): { hard: Point; soft: Point }[] {
  const path = getStrokePoints(points, { size, streamline: STREAMLINE, last: true });
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 2)].point, b = path[Math.min(path.length - 1, i + 2)].point;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / length, ny = -(b[0] - a[0]) / length;
    const half = (size * (pressure ? 0.3 + 1.4 * p.pressure : 1)) / 2;
    return { hard: [p.point[0] + nx * half, p.point[1] + ny * half], soft: [p.point[0] - nx * half, p.point[1] - ny * half] };
  });
}

const trace = (g: CanvasRenderingContext2D, shape: number[][]) => {
  g.beginPath();
  shape.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
};

/** Paints a soft or one-sided stroke in an opaque color; the caller sets how see-through it all is. */
export function paintNib(g: CanvasRenderingContext2D, s: StrokeData) {
  const base = g.globalAlpha;
  g.fillStyle = s.color.slice(0, 7);
  if (s.nib === 'side') {
    const edges = sideEdges(s.points, s.size, s.pressure);
    if (edges.length > 1) for (const w of SIDE) {
      g.globalAlpha = base * w.alpha;
      const inner = edges.map(({ hard, soft }) => [hard[0] + (soft[0] - hard[0]) * w.width, hard[1] + (soft[1] - hard[1]) * w.width]);
      trace(g, [...edges.map(e => e.hard), ...inner.reverse()]);
    }
  } else for (const w of SOFT) {
    g.globalAlpha = base * w.alpha;
    const options = { size: s.size * w.width, thinning: s.pressure ? 0.7 : 0, smoothing: 0.5, streamline: STREAMLINE, simulatePressure: false, last: true };
    const shape = getStroke(s.points, options);
    if (shape.length > 2) trace(g, oneCap(shape, getStrokePoints(s.points, options).at(-1)!.point as Point));
    else { g.beginPath(); g.arc(s.points[0][0], s.points[0][1], (s.size * w.width) / 2, 0, 7); g.fill(); }
  }
  g.globalAlpha = base;
}
/** The see-through part of a #rrggbbaa color. */
export const alphaOf = (color: string) => (color.length > 7 ? parseInt(color.slice(7, 9), 16) / 255 : 1);
