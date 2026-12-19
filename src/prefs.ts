/** Small choices about how the app looks, kept on this PC. */
export type IconStyle = 'color' | 'blanco' | 'vivo';

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } };

export const sidebarFolded = () => read('barra') === 'plegada';
export const foldSidebar = (on: boolean) => write('barra', on ? 'plegada' : 'abierta');

export const monoIcons = () => read('iconos') === 'uno';
export function setMonoIcons(on: boolean) {
  write('iconos', on ? 'uno' : 'colores');
  document.documentElement.dataset.mono = String(on);
}

export const savedIconStyle = (): IconStyle => {
  const value = read('icono-app');
  return value === 'blanco' || value === 'vivo' ? value : 'color';
};
export const saveIconStyle = (style: IconStyle) => write('icono-app', style);

// ---- the colors at hand in the bottom bar ----

/** The one that is white on dark themes and dark on the light one. */
export const INK = 'tinta';
/** Pantone Yellow C, 485 C and 2935 C, and the ink. */
export const DEFAULT_COLORS = ['#fedd00', '#da291c', '#0057b8', INK];
const PASTELS = ['#b7a4f7', '#f2766a', '#f5883f', INK].join(); // what the bar started with before
export const MAX_COLORS = 10;

const isColor = (c: unknown): c is string => typeof c === 'string' && (c === INK || /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(c));

export function parseColors(text: string | null): string[] {
  try {
    const list: unknown = JSON.parse(text ?? '');
    const good = Array.isArray(list) ? list.filter(isColor).map(c => c.toLowerCase()).slice(0, MAX_COLORS) : [];
    return good.length && good.join() !== PASTELS ? good : [...DEFAULT_COLORS];
  } catch { return [...DEFAULT_COLORS]; }
}
export const addColor = (list: string[], color: string) =>
  list.includes(color.toLowerCase()) || list.length >= MAX_COLORS ? list : [...list, color.toLowerCase()];
export const replaceColor = (list: string[], at: number, color: string) => list.map((c, i) => (i === at ? color.toLowerCase() : c));
export const removeColor = (list: string[], at: number) => (list.length > 1 ? list.filter((_, i) => i !== at) : list);

export const barColors = () => parseColors(read('colores-barra'));
export const saveBarColors = (list: string[]) => write('colores-barra', JSON.stringify(list));

// ---- animations: on by default; off saves memory on modest PCs ----
export const motionOn = () => read('animaciones') !== 'no';
export function setMotion(on: boolean) {
  write('animaciones', on ? 'si' : 'no');
  document.documentElement.dataset.motion = on ? 'on' : 'off';
}
// ---- window transparency: the effect the system gave the window, and whether the person wants it ----
let nativeEffect = 'none';
export const windowEffect = () => nativeEffect;
export const glassOn = () => read('transparencia') !== 'no';
function paintWindow() {
  const solid = nativeEffect === 'none' || !glassOn();
  document.body.classList.toggle('solid', solid);
  document.body.dataset.effect = solid ? 'none' : nativeEffect;
}
export function setWindowEffect(effect: string) { nativeEffect = effect; paintWindow(); }
export function setGlass(on: boolean) { write('transparencia', on ? 'si' : 'no'); paintWindow(); }
export const tourSeen = () => read('tour') === 'visto';
export const markTourSeen = () => write('tour', 'visto');
export const newsSeen = () => read('novedades');
export const markNewsSeen = (version: string) => write('novedades', version);
