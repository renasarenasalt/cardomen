import { invoke } from '@tauri-apps/api/core';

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

// ---- the shell: platform, Lite mode and the material behind the window ----
// Rust is the source of truth on the desktop (it also owns the window material); the browser keeps Lite in storage.
let nativeEffect = 'none';
let lite = read('lite') === 'si';
/** Outside Lite: the person's own choices, or everything turned up. */
let maxed = read('modo') === 'max';
let platform = navigator.userAgent.includes('Macintosh') ? 'macos' : navigator.userAgent.includes('Windows') ? 'windows' : 'linux';
export const windowEffect = () => nativeEffect;
export const liteOn = () => lite;
export type PerfMode = 'lite' | 'custom' | 'max';
export const perfMode = (): PerfMode => (lite ? 'lite' : maxed ? 'max' : 'custom');
export const glassOn = () => read('transparencia') !== 'no';
/** Animations: on by default, off in Lite. A person who turned them off keeps them off. */
export const motionOn = () => !lite && (maxed || read('animaciones') !== 'no');
export function setMotion(on: boolean) { write('animaciones', on ? 'si' : 'no'); paint(); }
function paint() {
  const root = document.documentElement;
  root.dataset.platform = platform;
  root.dataset.lite = String(lite);
  root.dataset.mode = perfMode();
  root.dataset.motion = motionOn() ? 'on' : 'off';
  const solid = lite || nativeEffect === 'none' || (!maxed && !glassOn());
  document.body.classList.toggle('solid', solid);
  document.body.dataset.effect = solid ? 'none' : nativeEffect;
}
/** What Rust says about the shell, once at start; without it (the browser) the page works out its own. */
export function initShell(state?: { platform: string; lite: boolean; effect: string }) {
  if (state) { platform = state.platform; lite = state.lite; nativeEffect = state.effect; write('lite', lite ? 'si' : 'no'); }
  paint();
}
export function setWindowEffect(effect: string) { nativeEffect = effect; paint(); }
export function setGlass(on: boolean) { write('transparencia', on ? 'si' : 'no'); paint(); }
/** Picks Lite, custom or maximum. Lite also takes the material off the window (Rust); the others put it back. */
export async function setMode(mode: PerfMode, native = false) {
  maxed = mode === 'max';
  write('modo', mode === 'max' ? 'max' : 'custom');
  await setLite(mode === 'lite', native);
}
/** Lite: the page cuts blur, shadows and motion at once and Rust takes the material off the window. */
export async function setLite(on: boolean, native = false) {
  lite = on; write('lite', on ? 'si' : 'no'); paint();
  if (!native) return;
  const state = await invoke<{ effect: string }>('set_lite', { on }).catch(() => undefined);
  if (state) { nativeEffect = state.effect; paint(); }
}
export const tourSeen = () => read('tour') === 'visto';
export const markTourSeen = () => write('tour', 'visto');
export const newsSeen = () => read('novedades');
export const markNewsSeen = (version: string) => write('novedades', version);
