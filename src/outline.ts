/**
 * perfect-freehand sweeps the end cap one and a half turns. A solid fill hides it,
 * a see-through one shows a darker dot: keep only the first half turn.
 */
export function oneCap(outline: number[][], end: [number, number]): number[][] {
  const radius = outline.map(p => Math.hypot(p[0] - end[0], p[1] - end[1]));
  // The cap is the long run of points at one same distance from the end.
  let from = 0, to = 0;
  for (let i = 0, j = 1; j <= outline.length; j++) {
    if (j < outline.length && Math.abs(radius[j] - radius[i]) < 1e-3) continue;
    if (j - i > to - from) [from, to] = [i, j];
    i = j;
  }
  if (to - from < 8) return outline;
  const angle = (p: number[]) => Math.atan2(p[1] - end[1], p[0] - end[0]);
  let swept = 0, keep = from + 1;
  for (; keep < to; keep++) {
    const step = angle(outline[keep]) - angle(outline[keep - 1]);
    swept += Math.abs(Math.atan2(Math.sin(step), Math.cos(step)));
    if (swept > Math.PI + 0.05) break;
  }
  return [...outline.slice(0, keep), ...outline.slice(to)];
}

/**
 * How much the line trails the pointer. More feels like jelly: the tip lags and the whole
 * line shifts when you let go. Every painter uses this one value so they all draw the same line.
 */
export const STREAMLINE = 0.08;

type P = number[];
const side = (a: P, b: P, c: P) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const crosses = (a: P, b: P, c: P, d: P) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
function near(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
/**
 * The screen renderer cannot fill an outline that loops over itself (a circle shows as a disc),
 * so a stroke is cut just before it touches its own earlier part. Pieces share their end points.
 */
export function uncross<T extends P>(points: T[], size: number): T[][] {
  const pieces: T[][] = [];
  const length = [0];
  for (let i = 1; i < points.length; i++) length[i] = length[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  let start = 0;
  for (let i = 2; i < points.length; i++) {
    for (let j = start; j < i - 2; j++) {
      const back = length[i] - length[j + 1];
      if (crosses(points[i - 1], points[i], points[j], points[j + 1]) || (back > size * 2 && near(points[i], points[j], points[j + 1]) < size * 1.2)) {
        pieces.push(points.slice(start, i));
        start = i - 1;
        break;
      }
    }
  }
  pieces.push(start ? points.slice(start) : points);
  return pieces;
}
