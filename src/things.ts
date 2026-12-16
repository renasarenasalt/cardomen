/** Everything the app holds, seen as one list: what Inicio shows and drags around. */
import { addFolder, entryKey, moveEntries, removeEntries, removeNote, removePalette, type Entry, type Library, type Note, type Palette } from './library';
import { kindOf, type Kind } from './media';
import { fileCanvases, type Session, type Tab } from './session';

export type ThingType = Kind | 'canvas' | 'nota' | 'paleta';
/** `key` is e:, n:, c: or p: followed by the id of an entry, note, canvas or palette. */
export type Thing = {
  key: string; type: ThingType; name: string; folder: string; date: number;
  entry?: Entry; note?: Note; tab?: Tab; palette?: Palette;
};
export const DRAG_TYPE = 'application/x-ref-keys';

export const TYPE_NAMES: Record<ThingType, string> = {
  canvas: 'Canvas', imagen: 'Imagen', gif: 'GIF', video: 'Video', audio: 'Audio', pdf: 'PDF', nota: 'Nota', paleta: 'Paleta',
};

export function allThings(library: Library, session: Session): Thing[] {
  const seen = new Set<string>();
  const files: Thing[] = [];
  for (const e of library.entries) {
    const id = entryKey(e.source);
    if (seen.has(id)) continue;
    seen.add(id);
    files.push({ key: `e:${id}`, type: kindOf(e.source), name: e.title || 'Sin nombre', folder: e.folder, date: e.added ?? 0, entry: e });
  }
  return [
    ...[...session.tabs, ...session.closed].map((t): Thing => ({ key: `c:${t.id}`, type: 'canvas', name: t.name, folder: t.folder ?? 'General', date: t.updated ?? 0, tab: t })),
    ...library.notes.map((n): Thing => ({ key: `n:${n.id}`, type: 'nota', name: n.title || n.text.split('\n')[0].slice(0, 60) || 'Nota vacia', folder: n.folder, date: n.updated, note: n })),
    ...library.palettes.map((p): Thing => ({ key: `p:${p.id}`, type: 'paleta', name: p.name, folder: p.folder, date: p.updated, palette: p })),
    ...files,
  ];
}

export type Filter = { type: ThingType | null; folder: string | null; query: string; sort: 'date' | 'name' | 'type' };

const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function listThings(library: Library, session: Session, filter: Filter): Thing[] {
  const wanted = plain(filter.query.trim());
  const inFolder = new Set(filter.folder ? library.entries.filter(e => e.folder === filter.folder).map(e => `e:${entryKey(e.source)}`) : []);
  return allThings(library, session)
    .filter(t => (!filter.type || t.type === filter.type)
      && (!filter.folder || (t.entry ? inFolder.has(t.key) : t.folder === filter.folder))
      && plain(`${t.name} ${(t.entry?.tags ?? []).join(' ')} ${t.note?.text ?? ''}`).includes(wanted))
    .sort((a, b) => filter.sort === 'name' ? a.name.localeCompare(b.name, 'es')
      : filter.sort === 'type' ? a.type.localeCompare(b.type) || b.date - a.date : b.date - a.date);
}

const ids = (keys: string[], prefix: string) => keys.filter(k => k.startsWith(`${prefix}:`)).map(k => k.slice(2));

export type State = { library: Library; session: Session };

/** `from` is the folder being looked at, or null for everything. */
export function moveThings({ library, session }: State, keys: string[], to: string, from: string | null = null): State {
  if (!library.folders.includes(to)) return { library, session };
  const notes = new Set(ids(keys, 'n')), palettes = new Set(ids(keys, 'p'));
  const moved = moveEntries(library, ids(keys, 'e'), from, to);
  return {
    library: {
      ...moved,
      notes: moved.notes.map(n => (notes.has(n.id) ? { ...n, folder: to } : n)),
      palettes: moved.palettes.map(p => (palettes.has(p.id) ? { ...p, folder: to } : p)),
    },
    session: fileCanvases(session, ids(keys, 'c'), to),
  };
}

/** Dropping one thing on another puts them together in a new folder. */
export function groupThings(state: State, keys: string[]): State & { folder: string } {
  let n = 1;
  while (state.library.folders.includes(`Carpeta ${n}`)) n++;
  const folder = `Carpeta ${n}`;
  const library = { ...addFolder(state.library, folder), selected: state.library.selected };
  return { ...moveThings({ ...state, library }, keys, folder), folder };
}

/** Removes files, notes and palettes. Canvases have files of their own and are handled apart. */
export function removeThings(library: Library, keys: string[], folder: string | null): Library {
  let next = removeEntries(library, ids(keys, 'e'), folder);
  for (const id of ids(keys, 'n')) next = removeNote(next, id);
  for (const id of ids(keys, 'p')) next = removePalette(next, id);
  return next;
}

export const canvasIds = (keys: string[]) => ids(keys, 'c');
