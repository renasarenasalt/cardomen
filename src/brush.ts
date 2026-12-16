/** The brush size, and what each size means for the pixel brush and for outlines. */
export const MIN_SIZE = 1, MAX_SIZE = 64, DEFAULT_SIZE = 8;

export const clampSize = (size: number) =>
  Number.isFinite(size) ? Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(size))) : DEFAULT_SIZE;

/** Straight lines between known points, carried on past the last one. */
function along(points: [number, number][], x: number): number {
  const at = Math.max(1, points.findIndex(p => x <= p[0]) === -1 ? points.length - 1 : points.findIndex(p => x <= p[0]));
  const [x0, y0] = points[at - 1], [x1, y1] = points[at];
  return Math.max(1, Math.round(y0 + ((x - x0) * (y1 - y0)) / (x1 - x0)));
}
export const cellFor = (size: number) => along([[1, 2], [3, 4], [8, 8], [18, 16]], size);
export const outlineFor = (size: number) => along([[1, 1], [3, 2], [8, 3], [18, 7]], size);

export function savedSize(): number {
  try { return clampSize(Number(localStorage.getItem('pincel') ?? DEFAULT_SIZE)); } catch { return DEFAULT_SIZE; }
}
export const saveSize = (size: number) => { try { localStorage.setItem('pincel', String(size)); } catch { /* storage unavailable */ } };
