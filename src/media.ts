/** What kind of file something is, judged by its name. Links are pictures. */
import type { Source } from './board';

export type Kind = 'imagen' | 'gif' | 'video' | 'audio' | 'pdf';

const BY_EXT: Record<string, Kind> = {
  png: 'imagen', jpg: 'imagen', jpeg: 'imagen', webp: 'imagen', gif: 'gif',
  mp4: 'video', webm: 'video', mov: 'video',
  mp3: 'audio', wav: 'audio', ogg: 'audio', flac: 'audio', m4a: 'audio',
  pdf: 'pdf',
};

export function kindOf(source: Source): Kind {
  const text = source.kind === 'file' ? source.name : source.url.split(/[?#]/)[0];
  return BY_EXT[text.slice(text.lastIndexOf('.') + 1).toLowerCase()] ?? 'imagen';
}

export const isPicture = (source: Source) => ['imagen', 'gif'].includes(kindOf(source));

export const extOf = (name: string) => {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  return ext in BY_EXT ? ext : null;
};

/** Files the app accepts from a drop, a paste or the file picker. */
export const accepts = (file: { name: string; type: string }) =>
  /^image\/(png|jpeg|webp|gif)$|^video\/(mp4|webm|quicktime)$|^audio\/|^application\/pdf$/.test(file.type) || extOf(file.name) !== null;

export const MIME: Record<string, string> = {
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav',
  ogg: 'audio/ogg', flac: 'audio/flac', m4a: 'audio/mp4', pdf: 'application/pdf',
};

/** Outline icons, 24x24 paths, one per kind of thing. */
export const ICONS: Record<string, string> = {
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  todo: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  canvas: 'M4 5h16v14H4zM8 14c2-5 4 1 6-2s2-2 2-2',
  imagen: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  gif: 'M4 5h16v14H4zM10 10H8v4h2v-2M13 10v4M16 14v-4h2M16 12h1.5',
  video: 'M4 6h11v12H4zM15 10l5-3v10l-5-3',
  audio: 'M9 18V6l10-2v12M9 18a3 2.5 0 11-6 0 3 2.5 0 016 0zM19 16a3 2.5 0 11-6 0 3 2.5 0 016 0z',
  pdf: 'M6 3h9l4 4v14H6zM15 3v4h4M9 13h7M9 16h7',
  nota: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12h5',
  paleta: 'M12 3a9 9 0 100 18c2 0 2-1.500 1.500-3s0-2.500 2-2.500H18a3 3 0 003-3c0-5-4-9.500-9-9.500zM7.500 11h.01M10 7.500h.01M15 7.500h.01',
  carpeta: 'M4 5h6l2 2h8v12H4z',
};

export const icon = (name: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
