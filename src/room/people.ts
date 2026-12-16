/** Who is in a room, and what of a visitor's greeting can be trusted. */
export type Avatar = { figure: string; photo?: undefined } | { photo: string; figure?: undefined };
export type Person = { id: number; name: string; avatar: Avatar; color: string };

export const COLORS = ['#ff8a7a', '#ffa85c', '#f0c868', '#8fd46f', '#6fe0d0', '#7fb2ff', '#9fb0ff', '#c99bff', '#ff9fd0', '#f2f3f5'];

/** Figures to use instead of a photo, drawn in a 36x36 box. */
export const FIGURES: Record<string, { name: string; color: string; path: string; lines?: boolean }> = {
  corazon: { name: 'Corazón', color: '#ff8a7a', path: 'M22 31C13 25 12 20 13 17c2-4 7-4 9 0 2-4 7-4 9 0 1 3 0 8-9 14z' },
  gato: { name: 'Gato', color: '#ffa85c', path: 'M13 14l5 4h8l5-4v11c0 8-18 8-18 0zM18 23h.1M26 23h.1' },
  cometa: { name: 'Cometa', color: '#ff9fd0', lines: true, path: 'M25 18a6.5 6.5 0 11-.1 0zM13 13l7 7M19 12l4 6M12 19l6 4' },
  gota: { name: 'Gota', color: '#c99bff', path: 'M22 13c5 7 9 10 9 14a9 9 0 01-18 0c0-4 4-7 9-14z' },
  estrella: { name: 'Estrella', color: '#f0c868', path: 'M22 12l3 7 8 .6-6 5 2 8-7-4.3-7 4.3 2-8-6-5 8-.6z' },
  rayo: { name: 'Rayo', color: '#6fe0d0', path: 'M23 11L13 24h7l-2 9 13-15h-8z' },
  hoja: { name: 'Hoja', color: '#8fd46f', path: 'M13 31c-1-12 6-18 19-18 0 13-6 19-19 18zM13 31l11-11' },
  fantasma: { name: 'Fantasma', color: '#f2f3f5', path: 'M13 33V21a9 9 0 0118 0v12l-4.5-3-4.5 3-4.5-3zM19 21h.1M25 21h.1' },
  pez: { name: 'Pez', color: '#7fb2ff', path: 'M12 23c4-9 13-9 17-1l4-5v12l-4-5c-4 8-13 8-17-1zM17 21h.1' },
  luna: { name: 'Luna', color: '#9fb0ff', path: 'M26 12a11 11 0 107 16 9 9 0 01-7-16z' },
};

export const MAX_PHOTO = 150_000;
const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function cleanAvatar(a: any): Avatar {
  if (typeof a?.photo === 'string' && a.photo.length <= MAX_PHOTO && PHOTO.test(a.photo)) return { photo: a.photo };
  return { figure: typeof a?.figure === 'string' && Object.hasOwn(FIGURES, a.figure) ? a.figure : 'gota' };
}
export const cleanName = (n: unknown) => (typeof n === 'string' ? n.trim().slice(0, 30) : '') || 'Invitado';
