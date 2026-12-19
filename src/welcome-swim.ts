/** A fish that crosses the whole window while the welcome changes step behind it. */
import { BODY } from './shoal';

const FISH = `<svg viewBox="-80 -32 160 64" aria-hidden="true"><g class="tail"><path d="M-44-6L-73-21C-66-11-63-5-63 0C-63 5-66 11-73 21L-44 6Z"/></g><path d="${BODY.replace(/L-73 21.*$/, 'Z')}"/><circle class="eye" cx="46" cy="-4" r="3.2"/></svg>`;

/** `mid` runs when the big one is in front of everything. Forward goes left to right; back turns around. */
export function swim(back: boolean, mid: () => void) {
  const W = innerWidth, H = innerHeight;
  const run = [{ w: Math.max(W * 1.5, 1500), y: .5, d: 0 }, { w: 150, y: .3, d: .16 }, { w: 100, y: .7, d: .26 }, { w: 70, y: .55, d: .34 }];
  run.forEach((f, i) => {
    const e = document.createElement('div');
    e.className = 'welcome-swim';
    e.style.width = `${f.w}px`;
    e.style.height = `${f.w * .4}px`;
    e.innerHTML = FISH;
    if (back) e.querySelector<SVGElement>('svg')!.style.transform = 'scaleX(-1)';
    document.body.append(e);
    const y = H * f.y - f.w * .2, from = back ? W + f.w * .1 : -f.w * 1.1, to = back ? -f.w * 1.1 : W + f.w * .1;
    const a = e.animate([
      { transform: `translate(${from}px,${y + 20}px) rotate(${back ? 4 : -4}deg)` },
      { transform: `translate(${(from + to) / 2}px,${y - 14}px) rotate(0deg)`, offset: .5 },
      { transform: `translate(${to}px,${y + 16}px) rotate(${back ? -4 : 4}deg)` },
    ], { duration: i ? 1500 : 1250, delay: f.d * 1000, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });
    a.onfinish = () => e.remove();
    if (!i) setTimeout(mid, 625);
  });
}

export const SWIM_MS = 1300;
