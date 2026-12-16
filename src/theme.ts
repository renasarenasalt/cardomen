/** The app's colors. Atardecer is the one it starts with; the choice is remembered. */
export type Theme = { id: string; name: string; note: string; dark: boolean; frame: string; bg: string; panel: string; text: string; muted: string; accent: string; grid: string; edge: string };

export const THEMES: Theme[] = [
  { id: 'atardecer', name: 'Atardecer', note: 'Gris oscuro con los colores del pez', dark: true, frame: '#19181c', bg: '#1f1e22', panel: '#2b2a30', text: '#f4f1f6', muted: '#b0abb8', accent: '#f7b98f', grid: '#34323a', edge: '#6d6875' },
  { id: 'grafito', name: 'Grafito', note: 'Grises neutros, sin tinte', dark: true, frame: '#141414', bg: '#1d1d1d', panel: '#262626', text: '#ececec', muted: '#9b9b9b', accent: '#d6d6d6', grid: '#2e2e2e', edge: '#3a3a3a' },
  { id: 'gris', name: 'Gris suave', note: 'Un tono más claro', dark: true, frame: '#242328', bg: '#2c2b31', panel: '#38363e', text: '#f4f1f6', muted: '#bab6c2', accent: '#f7b98f', grid: '#45434c', edge: '#77727f' },
  { id: 'oled', name: 'OLED', note: 'Negro puro', dark: true, frame: '#000000', bg: '#000000', panel: '#111114', text: '#f4f5f7', muted: '#959ba6', accent: '#f7b98f', grid: '#1d1d21', edge: '#4a4850' },
  { id: 'purgito', name: 'Purgito verde', note: 'El verde de antes', dark: true, frame: '#0c120d', bg: '#111a12', panel: '#1c2a1d', text: '#eff7ea', muted: '#9fb09c', accent: '#b8f36b', grid: '#24352a', edge: '#4d6650' },
  { id: 'lienzo', name: 'Lienzo blanco', note: 'Claro, para dibujar de día', dark: false, frame: '#e9e5de', bg: '#f8f6f1', panel: '#ffffff', text: '#24123a', muted: '#6d6579', accent: '#c2416a', grid: '#d8d2c8', edge: '#aaa298' },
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
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  root.dataset.theme = theme.id;
  try { localStorage.setItem(KEY, theme.id); } catch { /* storage unavailable */ }
}
