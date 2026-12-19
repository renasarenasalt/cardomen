/** The moving backgrounds of the banner on Inicio: drawn on a canvas, still when animations are off. */
import { BODY, GILL, makeSchool, pose, W, H } from './shoal';
import type { Art } from './cover';

const TAU = Math.PI * 2;
const body = new Path2D(BODY), gill = new Path2D(GILL);
const school = makeSchool(40);
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

type Colors = { fish: string; shine: string };

function fish(g: CanvasRenderingContext2D, x: number, y: number, size: number, left: boolean, c: Colors, alpha = 1, tilt = 0, squash = 1) {
  g.save();
  g.translate(x, y); g.rotate(tilt); g.scale((left ? -1 : 1) * size * squash, size);
  g.globalAlpha = alpha;
  g.fillStyle = c.fish; g.fill(body);
  g.strokeStyle = c.shine; g.lineWidth = 4; g.lineCap = 'round'; g.stroke(gill);
  g.beginPath(); g.arc(47, -4, 3.4, 0, TAU); g.fillStyle = c.shine; g.fill();
  g.restore();
}

function swirl(g: CanvasRenderingContext2D, w: number, h: number, t: number, c: Colors) {
  const s = h / H * 1.3;
  g.save();
  g.translate(w * 0.7 - (W / 2) * s, h / 2 - (H / 2) * s);
  g.scale(s, s);
  for (const f of [...school].sort((a, b) => Math.sin(a.phase + TAU * t / 8) - Math.sin(b.phase + TAU * t / 8))) {
    const at = pose(f, t);
    fish(g, at.x, at.y, f.size * 1.15, at.left, c, .55 + .45 * (at.depth + 1) / 2, at.tilt, at.width * (1 - .05 * Math.abs(Math.sin(t * 5 + f.wag))));
  }
  g.restore();
}

/** Fish all heading right in straight lanes. */
function line(g: CanvasRenderingContext2D, w: number, h: number, t: number, c: Colors) {
  const lanes = 4, gap = Math.max(130, w / 7), size = h / 560 * 1.5;
  for (let lane = 0; lane < lanes; lane++) {
    const y = h * (0.2 + 0.2 * lane), speed = 38 + lane * 9, count = Math.ceil(w / gap) + 2;
    for (let i = 0; i < count; i++) {
      const x = ((i * gap + t * speed + lane * 47) % (count * gap)) - gap;
      fish(g, x, y + Math.sin(t * 1.6 + i + lane) * 3, size * (0.8 + lane * 0.12), false, c, .75);
    }
  }
}

/** One big fish arrives from the left edge, then rests on the right, breathing. */
function lone(g: CanvasRenderingContext2D, w: number, h: number, t: number, c: Colors) {
  const size = h / 150, rest = w * 0.72;
  const x = -120 * size + (rest + 120 * size) * ease(t / 3);
  const breathe = Math.sin(t * 1.9);
  const arrived = ease((t - 2.2) / 1.5);
  fish(g, x, h * 0.52 + Math.sin(t * 1.1) * 4 * arrived, size * (1 + breathe * 0.025 * arrived), false, c, 1, Math.sin(t * 1.1) * 0.03 * arrived, 1 + breathe * 0.02 * arrived);
  // Bubbles rise from its gills once it is there.
  g.save();
  g.strokeStyle = c.fish; g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const age = ((t * 0.35 + i / 6) % 1);
    g.globalAlpha = arrived * (1 - age) * .7;
    g.beginPath(); g.arc(rest + 20 * size + Math.sin(age * 9 + i) * 8, h * 0.45 - age * h * 0.4, 2 + (i % 3) * 1.6, 0, TAU); g.stroke();
  }
  g.restore();
}

const PAINT = { swirl, line, fish: lone };

/** Draws `art` on a canvas that fills its parent. Stops by itself when the canvas leaves the page. */
export function paintArt(canvas: HTMLCanvasElement, art: Art, colors: Colors) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const draw = (t: number) => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    PAINT[art](g, w, h, t, colors);
  };
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
  let start = 0;
  const frame = (now: number) => {
    if (!canvas.isConnected) return;
    start ||= now;
    if (still()) draw(art === 'fish' ? 6 : 1.5); else draw((now - start) / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
