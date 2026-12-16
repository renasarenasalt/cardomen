/** Pixel art: cells on a grid. */
export type Cell = [number, number];

/** Every cell between two, so a fast stroke has no gaps. */
export function linePixels([x0, y0]: Cell, [x1, y1]: Cell): Cell[] {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  const out: Cell[] = [];
  for (let err = dx + dy; ;) {
    out.push([x0, y0]);
    if (x0 === x1 && y0 === y1) return out;
    const twice = 2 * err;
    if (twice >= dy) { err += dy; x0 += sx; }
    if (twice <= dx) { err += dx; y0 += sy; }
  }
}

/** Cells joined into horizontal bars, so drawing them is cheap. */
export function runs(cells: Cell[]): { x: number; y: number; n: number }[] {
  const out: { x: number; y: number; n: number }[] = [];
  for (const [x, y] of [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && last.y === y && last.x + last.n === x) last.n++;
    else out.push({ x, y, n: 1 });
  }
  return out;
}

/** The square a brush of `n` cells leaves around a cell. */
export function stamp([x, y]: Cell, n: number): Cell[] {
  const start = -Math.floor((n - 1) / 2);
  const out: Cell[] = [];
  for (let dy = start; dy < start + n; dy++) for (let dx = start; dx < start + n; dx++) out.push([x + dx, y + dy]);
  return out;
}

/** A stylus presses from one to four cells; a mouse stays at one. */
export const brushCells = (stylus: boolean, pressure: number) => (stylus ? 1 + Math.round(Math.max(0, Math.min(1, pressure)) * 3) : 1);
