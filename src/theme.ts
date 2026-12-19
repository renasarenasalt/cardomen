/** The app's colors. Atardecer is the one it starts with; the choice is remembered. */
export type Theme = { id: string; name: string; note: string; dark: boolean; frame: string; bg: string; panel: string; text: string; muted: string; accent: string; grid: string; edge: string;
  /** The one color that marks what is chosen: Vector/Píxeles, the tool, main buttons. Calm, never neon. */ tone: string; onTone: string;
  /** The icons by kind of thing, in this theme's own muted family: canvas, nota, imagen, gif, video, audio, pdf, paleta. */ kinds: [string, string, string, string, string, string, string, string] };

export const THEMES: Theme[] = [
  { id: 'atardecer', name: 'Atardecer', note: 'Gris oscuro con los colores del pez', dark: true, frame: '#19181c', bg: '#1f1e22', panel: '#2b2a30', text: '#f4f1f6', muted: '#b0abb8', accent: '#f7b98f', grid: '#34323a', edge: '#6d6875', tone: '#d99a78', onTone: '#26141a', kinds: ['#e8a77f','#e9c58b','#f0a99a','#d98fa8','#e08d78','#c39bb8','#d4806f','#e3b896'] },
  { id: 'grafito', name: 'Grafito', note: 'Grises neutros, sin tinte', dark: true, frame: '#141414', bg: '#1d1d1d', panel: '#262626', text: '#ececec', muted: '#9b9b9b', accent: '#d6d6d6', grid: '#2e2e2e', edge: '#3a3a3a', tone: '#c9c9c9', onTone: '#1a1a1a', kinds: ['#e2e2e2','#cbcbcb','#b4b4b4','#9f9f9f','#8c8c8c','#797979','#c2c2c2','#a8a8a8'] },
  { id: 'gris', name: 'Gris suave', note: 'Un tono más claro', dark: true, frame: '#242328', bg: '#2c2b31', panel: '#38363e', text: '#f4f1f6', muted: '#bab6c2', accent: '#f7b98f', grid: '#45434c', edge: '#77727f', tone: '#aa9cc6', onTone: '#1f1a2a', kinds: ['#b7a3d6','#9db0e0','#a8b8d6','#c7a1cc','#b496c9','#8fa5cf','#cfaed6','#98bccb'] },
  { id: 'oled', name: 'OLED', note: 'Negro puro', dark: true, frame: '#000000', bg: '#000000', panel: '#111114', text: '#f4f5f7', muted: '#959ba6', accent: '#f7b98f', grid: '#1d1d21', edge: '#4a4850', tone: '#e4e4e8', onTone: '#0b0b0d', kinds: ['#e6e8ee','#cdd6e6','#b2c3de','#9fb4d4','#8ba4c9','#c3cad8','#aab5ca','#d6dde8'] },
  { id: 'purgito', name: 'Purgito verde', note: 'El verde de antes', dark: true, frame: '#0c120d', bg: '#111a12', panel: '#1c2a1d', text: '#eff7ea', muted: '#9fb09c', accent: '#b8f36b', grid: '#24352a', edge: '#4d6650', tone: '#93b06d', onTone: '#122014', kinds: ['#a3c27a','#c4cf82','#86b58a','#b5cc9a','#7fa879','#9bbf92','#c0c98e','#6fa58c'] },
  { id: 'lienzo', name: 'Lienzo blanco', note: 'Claro, para dibujar de día', dark: false, frame: '#e9e5de', bg: '#f8f6f1', panel: '#ffffff', text: '#24123a', muted: '#6d6579', accent: '#c2416a', grid: '#d8d2c8', edge: '#aaa298', tone: '#c2416a', onTone: '#ffffff', kinds: ['#c2416a','#a8456f','#8f4a7a','#d0607f','#b5546a','#9b4f86','#c9766f','#7d4d8c'] },
  { id: 'oceano', name: 'Océano', note: 'Verde azulado profundo', dark: true, frame: '#0b1519', bg: '#101d22', panel: '#182a31', text: '#e9f3f4', muted: '#97b0b5', accent: '#7fc4cf', grid: '#1f343b', edge: '#46666e', tone: '#6fb0bd', onTone: '#0c1a1e', kinds: ['#6fb0bd','#8cc2c2','#7aa9cf','#95b8d6','#68a3a8','#a3c9c4','#5f9eb4','#86bdb0'] },
  { id: 'vino', name: 'Vino', note: 'Burdeos oscuro y cálido', dark: true, frame: '#150c0f', bg: '#1d1115', panel: '#2a1a1f', text: '#f6eaec', muted: '#b9a0a6', accent: '#e0a3ad', grid: '#35212a', edge: '#6d4a55', tone: '#d08c98', onTone: '#220f14', kinds: ['#d08c98','#d9a98a','#c98aa8','#e0a3a0','#bf7a86','#b98ab5','#d49a7e','#c9a0a8'] },
  { id: 'arena', name: 'Arena', note: 'Claro y cálido, como papel', dark: false, frame: '#e6dccb', bg: '#f4ede0', panel: '#fffaf0', text: '#3a2a1c', muted: '#7d6b58', accent: '#b0703c', grid: '#ddd2bf', edge: '#b3a48d', tone: '#a8683a', onTone: '#ffffff', kinds: ['#a8683a','#b58a3a','#8a7a4c','#b0705a','#9a6b4a','#8d6a7a','#a65a44','#6f8068'] },
  { id: 'niebla', name: 'Niebla', note: 'Claro y frío, azul grisáceo', dark: false, frame: '#dde3ea', bg: '#eef2f6', panel: '#ffffff', text: '#1d2733', muted: '#5f6e7e', accent: '#4a6fa5', grid: '#d0d8e1', edge: '#9aa8b8', tone: '#4f6f9f', onTone: '#ffffff', kinds: ['#4f6f9f','#5f86a8','#6a7fb0','#7d6fa8','#4f8a94','#5a7a8c','#6a6fa0','#4a8f84'] },
];

const KEY = 'tema';
const AUTO_KEY = 'tema-auto';

/** True when the colors follow the system's light or dark appearance. On a Mac that is the starting choice. */
export function autoTheme(): boolean {
  try {
    const saved = localStorage.getItem(AUTO_KEY);
    if (saved !== null) return saved === '1';
    return !localStorage.getItem(KEY) && /Mac/i.test(navigator.platform);
  } catch { return false; }
}

export function setAutoTheme(on: boolean) {
  try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch { /* storage unavailable */ }
}

/** The theme that matches the system right now: Atardecer in dark mode, Niebla in light mode. */
export function systemTheme(): Theme {
  const dark = !window.matchMedia || window.matchMedia('(prefers-color-scheme: dark)').matches;
  return THEMES.find(t => t.id === (dark ? 'atardecer' : 'niebla')) ?? THEMES[0];
}

export function savedTheme(): Theme {
  if (autoTheme()) return systemTheme();
  let id = '';
  try { id = localStorage.getItem(KEY) ?? ''; } catch { /* storage unavailable */ }
  return THEMES.find(t => t.id === id) ?? THEMES[0];
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  for (const name of ['frame', 'bg', 'panel', 'text', 'muted', 'accent', 'grid', 'edge'] as const) root.style.setProperty(`--${name}`, theme[name]);
  root.style.setProperty('--tone', theme.tone);
  root.style.setProperty('--sys', theme.tone);
  root.style.setProperty('--on-tone', theme.onTone);
  ['canvas', 'nota', 'imagen', 'gif', 'video', 'audio', 'pdf', 'paleta'].forEach((kind, n) => root.style.setProperty(`--k-${kind}`, theme.kinds[n]));
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  root.dataset.theme = theme.id;
  if (theme.dark) delete root.dataset.light; else root.dataset.light = '1';
  if (!autoTheme()) try { localStorage.setItem(KEY, theme.id); } catch { /* storage unavailable */ }
}
