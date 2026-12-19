/** What is new after an update: the version, the changes and a word from the author. */
import { el } from './dom';
import type { Change } from './changelog';
import { wordmark } from './mark';
import { confetti } from './confetti';

const FISH = () => wordmark().querySelector('.fish')!.cloneNode(true) as SVGElement;

export function showNews(change: Change, closed: () => void) {
  if (document.querySelector('#news')) return;
  const ok = el('button', { type: 'button', className: 'primary', textContent: 'Entendido' });
  const card = el('div', { className: 'news-card', role: 'dialog', 'aria-label': 'Novedades' },
    el('header', {}, el('b', { textContent: `Versión ${change.version}` }), ...(change.launch ? [el('span', { className: 'launch', textContent: 'Estreno' })] : []), el('small', { textContent: change.date })),
    el('h2', { textContent: change.title }),
    el('ul', {}, ...change.items.map(item => el('li', { textContent: item }))),
    ...(change.note ? [el('div', { className: 'note' }, ...change.note.map(t => el('p', { textContent: t })))] : []),
    el('footer', {}, change.note ? el('span', { className: 'sign' }, FISH()) : null, ok));
  const root = el('div', { id: 'news' }, card);
  document.body.append(root);
  const close = () => {
    window.removeEventListener('keydown', keys, true);
    if (document.documentElement.dataset.motion === 'off') { root.remove(); closed(); return; }
    root.classList.add('leaving');
    setTimeout(() => { root.remove(); closed(); }, 160);
  };
  const keys = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } };
  window.addEventListener('keydown', keys, true);
  ok.onclick = close;
  ok.focus({ preventScroll: true });
  if (change.launch) setTimeout(confetti, 350);
}
