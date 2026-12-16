/** Where on a canvas the time went, so its thumbnail can show that place. */
import type { Point } from './camera';
import type { Rect } from './select';

export type Activity = Record<string, number>; // "column,row" -> milliseconds
export const CELL = 600;

export function addActivity(a: Activity, p: Point, ms: number): Activity {
  const key = `${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`;
  return { ...a, [key]: (a[key] ?? 0) + ms };
}

export function hotRegion(a: Activity): Rect | null {
  const top = Object.entries(a).sort((x, y) => y[1] - x[1])[0];
  if (!top) return null;
  const [col, row] = top[0].split(',').map(Number);
  const w = 960, h = 540;
  return { x: (col + 0.5) * CELL - w / 2, y: (row + 0.5) * CELL - h / 2, w, h };
}
