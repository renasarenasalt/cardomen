/** The search icon and the floating panel it opens. */
import { toAddress } from './address';
import { el } from './dom';

const RECENT = 'busquedas';
type Scope = 'web' | 'pinterest' | 'library';

export function setupSearch(openPage: (url: string) => void, inLibrary: (query: string) => void) {
  const toggle = document.querySelector<HTMLButtonElement>('#open-search')!;
  const panel = document.querySelector<HTMLFormElement>('#search')!;
  const query = panel.querySelector<HTMLInputElement>('#query')!;
  const list = panel.querySelector<HTMLElement>('#recent')!;
  let scope: Scope = 'web';

  const read = (): string[] => {
    try { const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]'); return Array.isArray(v) ? v : []; }
    catch { return []; }
  };
  const remember = (text: string) => {
    try { localStorage.setItem(RECENT, JSON.stringify([text, ...read().filter(t => t !== text)].slice(0, 6))); }
    catch { /* storage unavailable */ }
  };
  const open = (on: boolean) => {
    panel.hidden = !on;
    toggle.setAttribute('aria-pressed', String(!!on));
    if (!on) return;
    list.replaceChildren(...read().map(text => {
      const b = el('button', { type: 'button', textContent: text });
      b.onclick = () => { query.value = text; run(); };
      return b;
    }));
    query.select();
  };
  const choose = (next: Scope) => {
    scope = next;
    panel.querySelectorAll<HTMLElement>('[data-scope]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scope === next)));
  };
  function run() {
    const text = query.value.trim();
    if (scope === 'library') { open(false); return inLibrary(text); }
    if (!text) return;
    remember(text);
    open(false);
    openPage(toAddress(text, scope));
  }

  toggle.onclick = () => open(!!panel.hidden);
  panel.onsubmit = e => { e.preventDefault(); run(); };
  panel.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') open(false); };
  panel.querySelectorAll<HTMLButtonElement>('[data-scope]').forEach(b => (b.onclick = () => { choose(b.dataset.scope as Scope); query.focus(); }));
  const site = (id: string, kind: 'web' | 'pinterest', home: string) => {
    panel.querySelector<HTMLButtonElement>(id)!.onclick = () => {
      const text = query.value.trim();
      if (text) remember(text);
      open(false);
      openPage(text ? toAddress(text, kind) : home);
    };
  };
  site('#site-pinterest', 'pinterest', 'https://www.pinterest.com/');
  site('#site-google', 'web', 'https://images.google.com/');
  addEventListener('pointerdown', e => { if (!(e.target as Element).closest('#search, #open-search')) open(false); }, true);
  choose('web');
  return { open };
}
