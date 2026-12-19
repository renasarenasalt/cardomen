/** The app's colors. Atardecer is the one it starts with; the choice is remembered. */
export type Theme = { id: string; name: string; note: string; dark: boolean; frame: string; bg: string; panel: string; text: string; muted: string; accent: string; grid: string; edge: string;
  /** The one color that marks what is chosen: Vector/Píxeles, the tool, main buttons. Calm, never neon. */ tone: string; onTone: string;
  /** The icons by kind of thing, in this theme's own muted family: canvas, nota, imagen, gif, video, audio, pdf, paleta. */ kinds: [string, string, string, string, string, string, string, string] };

export const THEMES: Theme[] = [
  { id: 'atardecer', name: 'Atardecer', note: 'Gris oscuro con los colores del pez', dark: true, frame: '#19181c', bg: '#1f1e22', panel: '#2b2a30', text: '#f4f1f6', muted: '#b0abb8', accent: '#f7b98f', grid: '#34323a', edge: '#6d6875', tone: '#d99a78', onTone: '#26141a', kinds: ['#d99a78', '#d8bd7c', '#82a8cb', '#c88aa9', '#d98c72', '#a695c9', '#c9776f', '#79b6a7'] },
  { id: 'grafito', name: 'Grafito', note: 'Grises neutros, sin tinte', dark: true, frame: '#141414', bg: '#1d1d1d', panel: '#262626', text: '#ececec', muted: '#9b9b9b', accent: '#d6d6d6', grid: '#2e2e2e', edge: '#3a3a3a', tone: '#c9c9c9', onTone: '#1a1a1a', kinds: ['#c6c6c6', '#cdbd93', '#94a9be', '#bb9cb0', '#c19787', '#a99dbd', '#bd8784', '#8fb4ab'] },
  { id: 'gris', name: 'Gris suave', note: 'Un tono más claro', dark: true, frame: '#242328', bg: '#2c2b31', panel: '#38363e', text: '#f4f1f6', muted: '#bab6c2', accent: '#f7b98f', grid: '#45434c', edge: '#77727f', tone: '#aa9cc6', onTone: '#1f1a2a', kinds: ['#b7a3c8', '#d3bf8f', '#8aaac9', '#c593ae', '#cf9580', '#a99bcf', '#c47f7c', '#82b8aa'] },
  { id: 'oled', name: 'OLED', note: 'Negro puro', dark: true, frame: '#000000', bg: '#000000', panel: '#111114', text: '#f4f5f7', muted: '#959ba6', accent: '#f7b98f', grid: '#1d1d21', edge: '#4a4850', tone: '#e4e4e8', onTone: '#0b0b0d', kinds: ['#d9d9de', '#d6c38f', '#86a9d0', '#c795b1', '#d49480', '#a99bd2', '#c97f7b', '#7fbbac'] },
  { id: 'purgito', name: 'Purgito verde', note: 'El verde de antes', dark: true, frame: '#0c120d', bg: '#111a12', panel: '#1c2a1d', text: '#eff7ea', muted: '#9fb09c', accent: '#b8f36b', grid: '#24352a', edge: '#4d6650', tone: '#93b06d', onTone: '#122014', kinds: ['#93b06d', '#cdb270', '#7fa7b7', '#b98ca1', '#c98c6b', '#9c94bf', '#c1746a', '#72b29c'] },
  { id: 'lienzo', name: 'Lienzo blanco', note: 'Claro, para dibujar de día', dark: false, frame: '#e9e5de', bg: '#f8f6f1', panel: '#ffffff', text: '#24123a', muted: '#6d6579', accent: '#c2416a', grid: '#d8d2c8', edge: '#aaa298', tone: '#c2416a', onTone: '#ffffff', kinds: ['#6c8f3e', '#b5852a', '#3f78ab', '#b4557f', '#c0663c', '#7a66b0', '#b3463f', '#2f8f7e'] },
];

const KEY = 'tema';

export function savedTheme(): Theme {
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
  try { localStorage.setItem(KEY, theme.id); } catch { /* storage unavailable */ }
}
