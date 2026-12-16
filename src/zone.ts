/** A zone: the part of the canvas the brushes are held to while it is on. */
import { insideRings, type Ring } from './fill';
import type { Cell } from './pixels';

export const cellsInside = (cells: Cell[], size: number, zone: Ring[]) =>
  cells.filter(([x, y]) => insideRings(zone, (x + 0.5) * size, (y + 0.5) * size));

export const mapRings = (rings: Ring[], f: (x: number, y: number) => [number, number]) => rings.map(r => r.map(([x, y]) => f(x, y)));

/** The border cut into dashes, as [fromX, fromY, toX, toY]. */
export function dashes(rings: Ring[], on: number, off: number) {
  const parts: [number, number, number, number][] = [];
  for (const ring of rings) {
    let run = 0; // how far into the dash and gap we are
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
      const length = Math.hypot(bx - ax, by - ay);
      for (let at = 0; at < length;) {
        const step = Math.min(length - at, (run < on ? on : on + off) - run);
        if (run < on) parts.push([ax + ((bx - ax) * at) / length, ay + ((by - ay) * at) / length, ax + ((bx - ax) * (at + step)) / length, ay + ((by - ay) * (at + step)) / length]);
        at += step;
        run = (run + step) % (on + off);
        if (step <= 1e-9) break;
      }
    }
  }
  return parts;
}
