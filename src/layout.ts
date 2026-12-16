import type { Box } from './transform';

/** Equal-width columns; each picture goes to the shortest one. */
export function masonry(sizes: { w: number; h: number }[], colW: number, cols: number, gap: number): Box[] {
  const heights = new Array(Math.max(1, cols)).fill(0);
  return sizes.map(s => {
    const col = heights.indexOf(Math.min(...heights));
    const h = (s.h * colW) / s.w;
    const box = { x: col * (colW + gap), y: heights[col], w: colW, h };
    heights[col] += h + gap;
    return box;
  });
}
