/** The eraser takes away only what it touches: a stroke is cut, and what is left stays. */
import type { Point } from './camera';
import { insideRings } from './fill';
import type { StrokeData } from './board';

type Pt = StrokeData['points'][number];

/** Adds points along long gaps, so a cut can land anywhere and not only on a recorded point. */
export function densify(points: Pt[], step: number): Pt[] {
  const out: Pt[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let k = 1; k < n; k++) { const t = k / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
    out.push(b);
  }
  return out;
}

/**
 * What is left of a stroke after the eraser, a circle of `radius` at `p`, passes over it.
 * Null when the eraser does not touch it; an empty list when nothing is left.
 */
export function eraseStroke(s: StrokeData, p: Point, radius: number): StrokeData[] | null {
  // Paint held to a zone is not there outside it.
  if (s.clip && !insideRings(s.clip, p.x, p.y)) return null;
  const reach = radius + s.size / 2;
  const near = (q: Pt) => Math.hypot(q[0] - p.x, q[1] - p.y) <= reach;
  // Cheap test first: a stroke far away is left alone without being rebuilt.
  let touched = false;
  for (let i = 0; i < s.points.length && !touched; i++) {
    const a = s.points[i], b = s.points[i + 1] ?? a;
    const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / len)) : 0;
    touched = Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * dy) <= reach;
  }
  if (!touched) return null;
  const points = densify(s.points, Math.max(reach / 4, 0.25));
  const pieces: StrokeData[] = [];
  let run: Pt[] = [];
  const close = () => { if (run.length > 1) pieces.push({ ...s, points: run }); run = []; };
  for (const q of points) { if (near(q)) close(); else run.push(q); }
  close();
  return pieces;
}
