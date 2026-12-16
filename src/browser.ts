import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { DEFAULT_WIDTH, clampPanel, toggleWidth } from './panel';
import { desktop } from './store';

export type Capture = { urls: string[]; page: string; title: string };

export function setupBrowser(onCapture: (list: Capture[]) => void, notice: (text: string) => void) {
  const panel = document.querySelector<HTMLElement>('#browser')!;
  const area = panel.querySelector<HTMLElement>('#page-area')!;
  // The web page is a second webview placed exactly over this area.
  const bounds = () => {
    const r = area.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  };
  const relayout = () => dispatchEvent(new Event('resize'));
  const action = async (name: string) => { if (desktop) await invoke('browser_action', { action: name }); };

  let wanted = DEFAULT_WIDTH, previous = DEFAULT_WIDTH;
  try { wanted = Number(localStorage.getItem('ancho-navegador')) || DEFAULT_WIDTH; } catch { /* storage unavailable */ }
  const room = () => panel.parentElement!.clientWidth - (document.querySelector<HTMLElement>('#shelf')?.offsetWidth ?? 0);
  const fit = () => { if (!panel.hidden) panel.style.width = `${clampPanel(wanted, room())}px`; };
  const setWidth = (width: number) => {
    wanted = clampPanel(width, room());
    try { localStorage.setItem('ancho-navegador', String(wanted)); } catch { /* storage unavailable */ }
    relayout();
  };
  // Registered first so the width is settled before anything measures it.
  addEventListener('resize', () => { fit(); if (desktop && !panel.hidden) void invoke('browser_bounds', { bounds: bounds() }); });

  const resizer = panel.querySelector<HTMLElement>('#resizer')!;
  const widen = () => {
    const current = panel.offsetWidth;
    const next = toggleWidth(current, previous, room());
    if (next > current) previous = current;
    setWidth(next);
  };
  resizer.onpointerdown = e => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection while dragging
    resizer.setPointerCapture(e.pointerId);
    resizer.classList.add('dragging');
    const startX = e.clientX, start = panel.offsetWidth;
    let moved = false;
    resizer.onpointermove = m => {
      // The web page sits above this document and would swallow the pointer: hide it while dragging.
      if (!moved) { moved = true; void action('hide'); }
      setWidth(start + startX - m.clientX);
    };
    resizer.onlostpointercapture = () => {
      resizer.onpointermove = resizer.onlostpointercapture = null;
      resizer.classList.remove('dragging');
      if (moved) void action('show');
    };
  };
  resizer.ondblclick = widen;
  resizer.onkeydown = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    setWidth(panel.offsetWidth + (e.key === 'ArrowLeft' ? 40 : -40));
  };
  panel.querySelector<HTMLButtonElement>('#widen')!.onclick = widen;
  panel.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(b => (b.onclick = () => void invoke('browser_action', { action: b.dataset.nav })));
  panel.querySelector<HTMLButtonElement>('#close-browser')!.onclick = () => {
    panel.hidden = true;
    relayout();
    void invoke('browser_action', { action: 'hide' });
  };
  if (desktop) void listen<Capture[]>('capture', e => onCapture(e.payload));
  // After a reload of this screen the page view may still be showing with no panel around it.
  if (desktop) void action('hide');

  /** The page is a native view, so it must be hidden along with its panel. */
  let parked = false;
  const park = (away: boolean) => {
    if (away && !panel.hidden) { parked = true; panel.hidden = true; void action('hide'); }
    else if (!away && parked) { parked = false; panel.hidden = false; relayout(); void action('show'); }
  };

  const open = async function (url: string) {
    if (!desktop) return notice('El navegador solo funciona en la app de escritorio');
    panel.hidden = false;
    parked = false;
    relayout();
    try { await invoke('browser_open', { url, bounds: bounds() }); }
    catch (error) { notice(`No se pudo abrir: ${error}`); }
  };
  /** Hides only the page, keeping the panel, while a menu or window is over it. */
  let covered = false;
  const cover = (on: boolean) => {
    if (on === covered) return;
    covered = on;
    if (!panel.hidden) void action(on ? 'hide' : 'show');
  };
  return { open, park, cover };
}
