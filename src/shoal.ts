/** The school of fish on the greeting: a ball of them turning on itself. */
import { el } from './dom';

export const W = 420, H = 320, LAP = 8, TAU = Math.PI * 2;
export const BODY = 'M-44-6C-34-11-26-15-16-17L-12-27C-2-27 6-23 12-19C38-18 56-10 67 0C54 12 32 19 8 19L-6 29L-13 18C-27 16-36 11-44 6L-73 21C-66 11-63 5-63 0C-63-5-66-11-73-21Z';
export const GILL = 'M32-15C24-6 24 8 32 17';

export type Swimmer = { phase: number; height: number; reach: number; size: number; wag: number };

/** Always the same school: a tiny seeded generator, not Math.random. */
export function makeSchool(count = 46): Swimmer[] {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => ({
    phase: next() * TAU, height: next() * 2 - 1, reach: .55 + next() * .45, size: .22 + next() * .1, wag: next() * TAU,
  }));
}

/** Where a fish is at a moment. `depth` runs from -1 (back) to 1 (front). */
export function pose(f: Swimmer, t: number) {
  // The inner fish lap twice, so the loop still closes every LAP seconds.
  const turn = f.phase + TAU * t / LAP * (f.reach < .75 ? 2 : 1);
  const depth = Math.sin(turn);
  const radius = 165 * f.reach * Math.sqrt(1 - f.height * f.height * .72);
  return {
    x: W / 2 + radius * Math.cos(turn),
    y: H / 2 + f.height * 112 + radius * .22 * depth,
    depth,
    // Heads left while in front and right while behind, thinning as it comes about.
    left: depth >= 0,
    width: .35 + .65 * Math.abs(depth),
    tilt: Math.cos(turn) * .12,
  };
}

export function shoal(): HTMLElement {
  const canvas = el('canvas');
  const box = el('div', { className: 'shoal', 'aria-hidden': 'true' }, canvas);
  const g = canvas.getContext('2d');
  if (!g) return box;
  const body = new Path2D(BODY), gill = new Path2D(GILL), school = makeSchool();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';

  const draw = (t: number) => {
    const scale = (canvas.clientWidth || W) / W * devicePixelRatio;
    const w = Math.round(W * scale), h = Math.round(H * scale);
    if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, W, H);
    const colors = getComputedStyle(box);
    const ink = colors.getPropertyValue('--ink'), foam = colors.getPropertyValue('--foam');
    // Back to front, so the near fish cover the far ones.
    for (const { f, at } of school.map(f => ({ f, at: pose(f, t) })).sort((a, b) => a.at.depth - b.at.depth)) {
      const size = f.size * (1 + .28 * at.depth), wag = Math.sin(TAU * t * 2 + f.wag);
      g.save();
      g.translate(at.x, at.y);
      g.rotate(at.tilt);
      g.scale((at.left ? -1 : 1) * at.width * size * (1 - .05 * Math.abs(wag)), size);
      g.rotate(wag * .07);
      g.globalAlpha = .6 + .4 * (at.depth + 1) / 2;
      g.translate(2.5, 4); g.fillStyle = foam; g.fill(body); g.translate(-2.5, -4);
      g.fillStyle = ink; g.fill(body);
      g.strokeStyle = foam; g.lineWidth = 4; g.lineCap = 'round'; g.stroke(gill);
      g.beginPath(); g.arc(47, -4, 3.4, 0, TAU); g.fillStyle = foam; g.fill();
      g.restore();
    }
  };

  let start = 0;
  const frame = (now: number) => {
    // Stops on its own once the greeting is gone.
    if (!box.isConnected) return;
    start ||= now;
    draw(still ? 0 : (now - start) / 1000);
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return box;
}
