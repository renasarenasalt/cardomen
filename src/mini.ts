/** The small floating window: one picture, always on top, no buttons. Everything is on the right click. */
import './styles.css';
import { closeMenu, showMenu } from './menu';
import { readImage } from './store';
import { desktop } from './store';

const pic = document.querySelector<HTMLElement>('#pic')!;
const img = document.querySelector<HTMLImageElement>('#img')!;
const menu = document.querySelector<HTMLElement>('#menu')!;
const params = new URLSearchParams(location.search);

let zoom = 1, x = 0, y = 0, pinned = true, pan: { px: number; py: number } | null = null;
const apply = () => { img.style.transform = `translate(${x}px,${y}px) scale(${zoom})`; };
const reset = () => { zoom = 1; x = 0; y = 0; apply(); };

async function load() {
  const name = params.get('n'), url = params.get('u');
  if (url) img.src = url;
  else if (name) img.src = URL.createObjectURL(await readImage({ kind: 'file', name }));
}
void load();

async function windowOf() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}
const close = async () => { if (desktop) await (await windowOf()).close(); else window.close(); };
async function setPinned(on: boolean) { pinned = on; if (desktop) await (await windowOf()).setAlwaysOnTop(on); }

// Wheel and pinch zoom around the pointer.
pic.addEventListener('wheel', e => {
  e.preventDefault();
  const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
  const next = Math.min(12, Math.max(0.2, zoom * factor));
  const r = pic.getBoundingClientRect(), cx = e.clientX - r.left - r.width / 2, cy = e.clientY - r.top - r.height / 2;
  x = cx - (cx - x) * (next / zoom);
  y = cy - (cy - y) * (next / zoom);
  zoom = next;
  apply();
}, { passive: false });

// Plain drag moves the window; middle button or Shift+drag moves the picture inside it.
pic.addEventListener('pointerdown', e => {
  closeMenu(menu);
  if (e.button === 1 || (e.button === 0 && e.shiftKey)) { e.preventDefault(); pan = { px: e.clientX - x, py: e.clientY - y }; pic.setPointerCapture(e.pointerId); }
  else if (e.button === 0 && desktop) void windowOf().then(w => w.startDragging());
});
pic.addEventListener('pointermove', e => { if (pan) { x = e.clientX - pan.px; y = e.clientY - pan.py; apply(); } });
pic.addEventListener('pointerup', () => { pan = null; });
pic.addEventListener('dblclick', reset);

pic.addEventListener('contextmenu', e => {
  e.preventDefault();
  showMenu(menu, e.clientX, e.clientY, [
    { label: 'Restablecer vista', run: reset },
    { label: 'Acercar', run: () => { zoom = Math.min(12, zoom * 1.25); apply(); } },
    { label: 'Alejar', run: () => { zoom = Math.max(0.2, zoom / 1.25); apply(); } },
    { label: pinned ? 'Quitar de encima' : 'Fijar encima de todo', run: () => void setPinned(!pinned) },
    null,
    { label: 'Cerrar', run: () => void close() },
  ]);
});
addEventListener('keydown', e => { if (e.key === 'Escape') void close(); });
