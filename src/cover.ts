/** The banner on top of Inicio. Its words and background are the user's to change. */
import type { Source } from './board';

export type Cover = { title: string; text: string; look: string; image: Source | null; hidden: boolean; todo: boolean };

/** `art` looks are drawn and move; the rest are plain gradients. */
export type Art = 'swirl' | 'line' | 'fish';
export const LOOKS: { id: string; name: string; css: string; ink: string; art?: Art; fish?: string; shine?: string }[] = [
  { id: 'cardumen', name: 'Cardumen', art: 'swirl', ink: '#0b2630', fish: '#0b3b4a', shine: '#d9f6ee', css: 'radial-gradient(60% 90% at 8% 0%,#f6e3b0,transparent 70%),linear-gradient(110deg,#d9f6ee,#8fdccd 35%,#55c2b4 65%,#2f6f8f)' },
  { id: 'linea', name: 'Cardumen en línea', art: 'line', ink: '#fff4e6', fish: '#f7b98f', shine: '#0b2630', css: 'linear-gradient(110deg,#0b2630,#134457 50%,#1f6f78)' },
  { id: 'pez', name: 'Pez que respira', art: 'fish', ink: '#2a1220', fish: '#2a1a4a', shine: '#f9d9a8', css: 'linear-gradient(110deg,#f9d9a8,#f7b98f 35%,#f09fbd 68%,#b7a4f7)' },
  { id: 'laguna', name: 'Laguna', ink: '#0b2630', css: 'radial-gradient(60% 90% at 8% 0%,#f6e3b0,transparent 70%),linear-gradient(110deg,#d9f6ee,#8fdccd 35%,#55c2b4 65%,#2f6f8f)' },
  { id: 'atardecer', name: 'Atardecer', ink: '#2a1220', css: 'linear-gradient(110deg,#f9d9a8,#f7b98f 35%,#f09fbd 68%,#b7a4f7)' },
  { id: 'fondo', name: 'Fondo del mar', ink: '#e0fff6', css: 'linear-gradient(110deg,#0b2630,#134457 45%,#1f6f78)' },
  { id: 'grafito', name: 'Grafito', ink: '#f2f2f2', css: 'linear-gradient(110deg,#2a2a2a,#1f1f1f)' },
];

const KEY = 'portada';
const fresh = (): Cover => ({ title: '', text: '', look: LOOKS[0].id, image: null, hidden: false, todo: true });

export const lookOf = (cover: Cover) => LOOKS.find(l => l.id === cover.look) ?? LOOKS[0];

/** An empty title or text means the app's own wording. */
export function loadCover(): Cover {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { ...fresh(), ...(saved && typeof saved === 'object' ? saved : {}) };
  } catch { return fresh(); }
}

export function saveCover(cover: Cover) {
  try { localStorage.setItem(KEY, JSON.stringify(cover)); } catch { /* storage unavailable */ }
}
