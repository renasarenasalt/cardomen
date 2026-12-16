import type { Source } from './board';
import { colorFamily, type Family } from './palette';

export type Info = { tags?: string[]; colors?: string[]; w?: number; h?: number };
export type Entry = { folder: string; source: Source; title: string; added?: number } & Info;
export type Note = { id: string; title: string; text: string; folder: string; updated: number };
export type Palette = { id: string; name: string; colors: string[]; folder: string; updated: number };
export type Library = { folders: string[]; selected: string; entries: Entry[]; notes: Note[]; palettes: Palette[] };

export const emptyLibrary = (): Library => ({ folders: ['General'], selected: 'General', entries: [], notes: [], palettes: [] });
/** Libraries saved by earlier versions have no notes or palettes. */
export const upgrade = (saved: Partial<Library>): Library => ({ ...emptyLibrary(), ...saved });
export const entryKey = (s: Source) => (s.kind === 'file' ? s.name : s.url);
const clean = (name: string) => name.trim().slice(0, 60);

export function addFolder(l: Library, name: string): Library {
  const n = clean(name);
  if (!n) return l;
  return { ...l, folders: l.folders.includes(n) ? l.folders : [...l.folders, n], selected: n };
}

export function addEntry(l: Library, source: Source, title = source.kind === 'link' ? source.title : '', folder = l.selected): Library {
  if (l.entries.some(e => e.folder === folder && entryKey(e.source) === entryKey(source))) return l;
  // The same picture filed elsewhere already has its colors and tags.
  const { tags, colors, w, h } = l.entries.find(e => entryKey(e.source) === entryKey(source)) ?? {};
  return { ...l, entries: [{ folder, source, title, added: Date.now(), tags, colors, w, h }, ...l.entries] };
}

const plain = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** `folder` null means everything, each picture once. */
export function listEntries(l: Library, folder: string | null, query = '', family: Family | null = null): Entry[] {
  const seen = new Set<string>();
  const wanted = plain(query.trim());
  return l.entries.filter(e => {
    if (folder !== null && e.folder !== folder) return false;
    const text = `${e.title} ${(e.tags ?? []).join(' ')} ${e.source.kind === 'link' ? e.source.page : ''}`;
    if (!plain(text).includes(wanted)) return false;
    if (family && !e.colors?.some(c => colorFamily(c) === family)) return false;
    if (seen.has(entryKey(e.source))) return false;
    seen.add(entryKey(e.source));
    return true;
  });
}

/** Drops pictures from the library only; canvases and files are untouched. */
export function removeEntries(l: Library, keys: string[], folder: string | null): Library {
  const gone = new Set(keys);
  return { ...l, entries: l.entries.filter(e => !(gone.has(entryKey(e.source)) && (folder === null || e.folder === folder))) };
}

export function moveEntries(l: Library, keys: string[], from: string | null, to: string): Library {
  const moving = new Set(keys);
  const there = new Set(l.entries.filter(e => e.folder === to).map(e => entryKey(e.source)));
  const entries: Entry[] = [];
  for (const e of l.entries) {
    const key = entryKey(e.source);
    if (!moving.has(key) || e.folder === to || (from !== null && e.folder !== from)) entries.push(e);
    else if (!there.has(key)) { entries.push({ ...e, folder: to }); there.add(key); }
  }
  return { ...l, entries };
}

/** Moves whatever lives in a folder, of any sort. */
const refile = <T extends { folder: string }>(list: T[], from: string, to: string) => list.map(i => (i.folder === from ? { ...i, folder: to } : i));

export function renameFolder(l: Library, from: string, to: string): Library {
  const n = clean(to);
  if (!n || from === 'General' || l.folders.includes(n)) return l;
  return {
    folders: l.folders.map(f => (f === from ? n : f)),
    selected: l.selected === from ? n : l.selected,
    entries: refile(l.entries, from, n), notes: refile(l.notes, from, n), palettes: refile(l.palettes, from, n),
  };
}

/** What was inside moves to General. */
export function removeFolder(l: Library, name: string): Library {
  if (name === 'General' || !l.folders.includes(name)) return l;
  const moved = moveEntries(l, l.entries.filter(e => e.folder === name).map(e => entryKey(e.source)), name, 'General');
  return {
    folders: moved.folders.filter(f => f !== name),
    selected: moved.selected === name ? 'General' : moved.selected,
    entries: moved.entries.filter(e => e.folder !== name),
    notes: refile(moved.notes, name, 'General'), palettes: refile(moved.palettes, name, 'General'),
  };
}

export function saveNote(l: Library, note: Omit<Note, 'updated'>, now = Date.now()): Library {
  const next = { ...note, updated: now };
  const known = l.notes.some(n => n.id === note.id);
  return { ...l, notes: known ? l.notes.map(n => (n.id === note.id ? next : n)) : [next, ...l.notes] };
}

export const removeNote = (l: Library, id: string): Library => ({ ...l, notes: l.notes.filter(n => n.id !== id) });

export function savePalette(l: Library, palette: Omit<Palette, 'updated'>, now = Date.now()): Library {
  const next = { ...palette, colors: [...new Set(palette.colors)].slice(0, 64), updated: now };
  const known = l.palettes.some(p => p.id === palette.id);
  return { ...l, palettes: known ? l.palettes.map(p => (p.id === palette.id ? next : p)) : [next, ...l.palettes] };
}

export const removePalette = (l: Library, id: string): Library => ({ ...l, palettes: l.palettes.filter(p => p.id !== id) });

export const annotate = (l: Library, key: string, patch: Info): Library =>
  ({ ...l, entries: l.entries.map(e => (entryKey(e.source) === key ? { ...e, ...patch } : e)) });
