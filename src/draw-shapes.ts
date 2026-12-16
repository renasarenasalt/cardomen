/** The outline of each shape, shared by the canvas and the thumbnails. */
import type { PixelData, ShapeData } from './board';
import { runs } from './pixels';

/** The calls both Pixi's Graphics and a 2D context understand. */
type Pen = { moveTo(x: number, y: number): unknown; lineTo(x: number, y: number): unknown };
export type ShapePen = Pen & {
  ellipse: (x: number, y: number, rx: number, ry: number) => void;
  box: (x: number, y: number, w: number, h: number, r: number) => void;
};

export function outline(pen: ShapePen, s: ShapeData) {
  const { x, y, w, h } = s, cx = x + w / 2, cy = y + h / 2;
  if (s.shape === 'rect') pen.box(x, y, w, h, Math.min(s.size * 3, w / 4, h / 4));
  else if (s.shape === 'ellipse') pen.ellipse(cx, cy, w / 2, h / 2);
  else if (s.shape === 'diamond') { pen.moveTo(cx, y); pen.lineTo(x + w, cy); pen.lineTo(cx, y + h); pen.lineTo(x, cy); pen.lineTo(cx, y); }
  else if (s.shape === 'line' || s.shape === 'arrow') {
    const tip = [x + w, y + h];
    pen.moveTo(x, y);
    pen.lineTo(tip[0], tip[1]);
    if (s.shape !== 'arrow') return;
    const angle = Math.atan2(h, w), head = Math.min(8 + s.size * 3, Math.hypot(w, h) / 2);
    for (const side of [-0.5, 0.5]) {
      pen.moveTo(tip[0], tip[1]);
      pen.lineTo(tip[0] - head * Math.cos(angle + side), tip[1] - head * Math.sin(angle + side));
    }
  }
}

/** Where a label sits: the middle of the box, or of the line. */
export const labelAt = (s: ShapeData) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });
export const FONT = 'system-ui, "Segoe UI", sans-serif';

export function pixelRects(p: PixelData, fill: (x: number, y: number, w: number, h: number) => void) {
  // A hair of overlap avoids seams between neighbouring cells.
  for (const r of runs(p.cells)) fill(p.x + r.x * p.cell, p.y + r.y * p.cell, r.n * p.cell * 1.001, p.cell * 1.02);
}
