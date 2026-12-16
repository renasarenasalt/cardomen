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
