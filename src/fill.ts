/** The bucket: finds the area around a point of a picture and turns it into an outline. */
export type Ring = [number, number][];
export type FillData = { color: string; x: number; y: number; w: number; h: number; rings: Ring[] }; // rings in 0..1 of the box

/** How far a pixel may be from the one clicked and still count as the same area. */
const NEAR = 96;

export function flood(data: Uint8ClampedArray, w: number, h: number, x: number, y: number) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  const at = (y * w + x) * 4;
  const seed = [data[at], data[at + 1], data[at + 2], data[at + 3]];
  const same = (i: number) => {
    const a = data[i * 4 + 3];
    if (seed[3] < 16) return a < NEAR;
    return Math.abs(a - seed[3]) + Math.abs(data[i * 4] - seed[0]) + Math.abs(data[i * 4 + 1] - seed[1]) + Math.abs(data[i * 4 + 2] - seed[2]) <= NEAR;
  };
  const mask = new Uint8Array(w * h);
  const stack = [y * w + x];
  mask[stack[0]] = 1;
  let open = false;
  while (stack.length) {
    const i = stack.pop()!, px = i % w, py = (i / w) | 0;
    if (px === 0 || py === 0 || px === w - 1 || py === h - 1) open = true;
    // Written out by hand: a list built per pixel is most of the time on a big area.
    if (px > 0 && !mask[i - 1] && same(i - 1)) { mask[i - 1] = 1; stack.push(i - 1); }
    if (px < w - 1 && !mask[i + 1] && same(i + 1)) { mask[i + 1] = 1; stack.push(i + 1); }
    if (py > 0 && !mask[i - w] && same(i - w)) { mask[i - w] = 1; stack.push(i - w); }
    if (py < h - 1 && !mask[i + w] && same(i + w)) { mask[i + w] = 1; stack.push(i + w); }
  }
  return { mask, open, empty: seed[3] < 16 };
}

/** Widens the area, so no thin gap is left between it and the lines that hold it. */
export function grow(mask: Uint8Array, w: number, h: number, by: number) {
  let now = mask;
  for (let n = 0; n < by; n++) {
    const next = now.slice();
    for (let i = 0; i < now.length; i++) if (!now[i]) {
      const x = i % w;
      if ((x > 0 && now[i - 1]) || (x < w - 1 && now[i + 1]) || (i >= w && now[i - w]) || (i + w < now.length && now[i + w])) next[i] = 1;
    }
    now = next;
  }
  return now;
}

function distance([px, py]: [number, number], [ax, ay]: [number, number], [bx, by]: [number, number]) {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
/** Drops the points a straight line already covers. */
function simplify(points: Ring, slack: number): Ring {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const todo: [number, number][] = [[0, points.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!;
    let far = 0, at = 0;
    for (let i = a + 1; i < b; i++) { const d = distance(points[i], points[a], points[b]); if (d > far) { far = d; at = i; } }
    if (far > slack) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

/** The borders of the area: its outside and any holes, along pixel edges. */
export function ringsOf(mask: Uint8Array, w: number, h: number, slack = 0.8): Ring[] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  const from = new Map<number, number[]>(); // corner -> corners its edges go to
  const id = (x: number, y: number) => y * (w + 1) + x;
  const edge = (a: number, b: number) => { const list = from.get(a); if (list) list.push(b); else from.set(a, [b]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
    if (!inside(x, y - 1)) edge(id(x, y), id(x + 1, y));
    if (!inside(x + 1, y)) edge(id(x + 1, y), id(x + 1, y + 1));
    if (!inside(x, y + 1)) edge(id(x + 1, y + 1), id(x, y + 1));
    if (!inside(x - 1, y)) edge(id(x, y + 1), id(x, y));
  }
  const rings: Ring[] = [];
  for (const [start, list] of from) while (list.length) {
    const ring: Ring = [[start % (w + 1), (start / (w + 1)) | 0]];
    let now: number | undefined = list.pop();
    while (now !== undefined && now !== start) {
      ring.push([now % (w + 1), (now / (w + 1)) | 0]);
      now = from.get(now)?.pop();
    }
    ring.push(ring[0]);
    const simple = simplify(ring, slack).slice(0, -1);
    if (simple.length > 2) rings.push(simple);
  }
  return rings;
}

export function insideRings(rings: Ring[], x: number, y: number) {
  let inside = false;
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function toFill(rings: Ring[], color: string): FillData | null {
  const all = rings.flat();
  if (!all.length) return null;
  const x = Math.min(...all.map(p => p[0])), y = Math.min(...all.map(p => p[1]));
  const w = Math.max(...all.map(p => p[0])) - x || 1, h = Math.max(...all.map(p => p[1])) - y || 1;
  return { color, x, y, w, h, rings: rings.map(r => r.map(([px, py]): [number, number] => [(px - x) / w, (py - y) / h])) };
}
export const fillHit = (f: FillData, px: number, py: number) => insideRings(f.rings, (px - f.x) / f.w, (py - f.y) / f.h);
