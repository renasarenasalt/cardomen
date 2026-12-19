/** How a free text looks: the family, size, weight and alignment the person chose. */
import { FONT } from './draw-shapes';

export type Align = 'left' | 'center' | 'right';
export type TextStyle = { family: string; size: number; bold: boolean; italic: boolean; align: Align };
export type Look = { font: number; family?: string; bold?: boolean; italic?: boolean };

export const SIZES = [9, 10, 11, 12, 14, 18, 24, 36, 48, 64, 72, 96, 144];
export const DEFAULT_TEXT: TextStyle = { family: '', size: 18, bold: false, italic: false, align: 'center' };
const KEY = 'texto';

export function savedText(): TextStyle {
  try { return { ...DEFAULT_TEXT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...DEFAULT_TEXT }; }
}
export function saveText(style: TextStyle) {
  try { localStorage.setItem(KEY, JSON.stringify(style)); } catch { /* storage unavailable */ }
}

const stack = (family?: string) => (family ? `"${family}", ${FONT}` : FONT);
/** CSS font shorthand for a size in pixels. */
export const fontCss = (look: Look, px = look.font) => `${look.italic ? 'italic ' : ''}${look.bold ? '700 ' : '400 '}${px}px ${stack(look.family)}`;
export const familyCss = stack;

/** Is this family installed? A font that is missing falls back to the same widths as the fallback. */
const probe = document.createElement('canvas').getContext('2d');
function installed(name: string) {
  if (!probe) return false;
  const width = (family: string) => { probe.font = `72px ${family}`; return probe.measureText('mmmmmmmmmmlli').width; };
  return width(`"${name}", monospace`) !== width('monospace') || width(`"${name}", serif`) !== width('serif');
}

const CANDIDATES: Record<'mac' | 'win' | 'linux', string[]> = {
  mac: ['Helvetica Neue', 'Avenir Next', 'Futura', 'Gill Sans', 'Optima', 'Georgia', 'Times New Roman', 'Palatino', 'Baskerville', 'Menlo', 'Courier New', 'Marker Felt', 'Chalkboard SE', 'Snell Roundhand'],
  win: ['Segoe UI', 'Calibri', 'Arial', 'Verdana', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Cambria', 'Consolas', 'Courier New', 'Comic Sans MS', 'Segoe Print', 'Impact'],
  linux: ['DejaVu Sans', 'DejaVu Serif', 'DejaVu Sans Mono', 'Liberation Sans', 'Liberation Serif', 'Liberation Mono', 'Ubuntu', 'Noto Sans', 'Noto Serif', 'Cantarell', 'Fira Sans'],
};
const platform = (): 'mac' | 'win' | 'linux' => {
  const ua = navigator.userAgent;
  return ua.includes('Macintosh') ? 'mac' : ua.includes('Windows') ? 'win' : 'linux';
};

let cached: { name: string; family: string }[] | null = null;
/** The system font first, then the ones this computer has, then the one that comes with the app. */
export function fontList() {
  cached ??= [{ name: 'Sistema', family: '' }, ...CANDIDATES[platform()].filter(installed).map(name => ({ name, family: name })), { name: 'Outfit', family: 'Outfit' }];
  return cached;
}
