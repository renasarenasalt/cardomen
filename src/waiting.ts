/** What shows while something takes a while: the fish of the chosen mode, for as long as it takes. */
import { el } from './dom';
import { fishFor, type Fish } from './fish-loaders';
import { perfMode } from './prefs';

/** Quick loads never flash a fish; slow ones get it after this long. */
const LATE = 350;
/** Canvases are costly, and a library page can hold hundreds of tiles: only a few swim at once. */
const MOST = 4;
let swimming = 0;

function start(): { node: HTMLElement; stop: () => void } {
  const fish: Fish = fishFor(perfMode());
  swimming++;
  let over = false;
  return { node: el('span', { className: 'fish-wait', role: 'status', 'aria-label': 'Cargando' }, fish.el), stop: () => { if (!over) { over = true; swimming--; fish.stop(); } } };
}

/** While `job` runs, the fish takes the place of `target` (a picture or player that has nothing to show yet). */
export function waiting<T>(target: HTMLElement, job: Promise<T>, big = false): Promise<T> {
  let fish: ReturnType<typeof start> | null = null;
  const timer = window.setTimeout(() => {
    if (!target.isConnected || swimming >= MOST) return;
    fish = start();
    // A picture with a known shape keeps its place and the fish sits on it; without one, the fish brings its own room.
    const held = target.style.aspectRatio !== '';
    fish.node.classList.toggle('on-picture', held);
    fish.node.classList.toggle('roomy', big);
    if (held) { const host = target.parentElement; if (host && getComputedStyle(host).position === 'static') host.style.position = 'relative'; }
    target.before(fish.node);
  }, LATE);
  const done = () => { clearTimeout(timer); fish?.node.remove(); fish?.stop(); fish = null; };
  job.then(done, done);
  return job;
}

/** The start of the app: nothing until it is plainly slow, then the fish covers the window until `done`. */
export function bootScreen(): () => void {
  let fish: ReturnType<typeof start> | null = null;
  let ended = false;
  const cover = el('div', { className: 'boot-screen' });
  const timer = window.setTimeout(() => {
    if (ended) return;
    fish = start();
    cover.append(fish.node);
    document.body.append(cover);
  }, 500);
  return () => {
    ended = true;
    clearTimeout(timer);
    if (!cover.isConnected) return;
    cover.classList.add('leaving');
    setTimeout(() => { fish?.stop(); cover.remove(); }, 160);
  };
}
