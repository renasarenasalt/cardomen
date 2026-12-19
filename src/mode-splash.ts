/** After a mode is picked, its fish swims for a moment over the screen, then leaves. */
import { el } from './dom';
import { fishFor, type FishMode } from './fish-loaders';

const NAMES: Record<FishMode, string> = { lite: 'Modo Lite', custom: 'Modo Personalizado', max: 'Modo Máximo' };
const SHOWN = 2600;

export function modeSplash(mode: FishMode) {
  document.querySelector('.mode-splash')?.remove();
  const fish = fishFor(mode);
  const box = el('div', { className: 'mode-splash', role: 'status' }, fish.el, el('b', { textContent: NAMES[mode] }));
  const close = () => { box.classList.add('leaving'); setTimeout(() => { fish.stop(); box.remove(); }, 160); };
  box.onclick = close;
  document.body.append(box);
  setTimeout(() => box.isConnected && close(), SHOWN);
}
