import type { Source } from './board';
import { colorFamily, type Family } from './palette';
import type { Tab } from './session';

export type Info = { tags?: string[]; colors?: string[]; w?: number; h?: number };
export type Entry = { folder: string; source: Source; title: string; added?: number } & Info;
export type Note = { id: string; title: string; text: string; folder: string; updated: number };
export type Palette = { id: string; name: string; colors: string[]; folder: string; updated: number };
/** Something the person deleted, kept until they empty the trash. A canvas keeps its file on disk. */
export type TrashItem = { id: string; at: number } & (
  | { kind: 'entry'; entry: Entry } | { kind: 'note'; note: Note } | { kind: 'palette'; palette: Palette } | { kind: 'canvas'; tab: Tab });
export type Library = { folders: string[]; selected: string; entries: Entry[]; notes: Note[]; palettes: Palette[]; trash: TrashItem[] };

export const emptyLibrary = (): Library => ({ folders: ['General'], selected: 'General', entries: [], notes: [], palettes: [], trash: [] });
/** Libraries saved by earlier versions have no notes, palettes or trash. */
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

let counter = 0;
const trashId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;
const bin = (l: Library, items: TrashItem[]): Library => ({ ...l, trash: [...items, ...l.trash] });

/** Takes pictures out of the library and into the trash; canvases and files are untouched. */
export function removeEntries(l: Library, keys: string[], folder: string | null, now = Date.now()): Library {
  const gone = new Set(keys);
  const out = (e: Entry) => gone.has(entryKey(e.source)) && (folder === null || e.folder === folder);
  const kept = { ...l, entries: l.entries.filter(e => !out(e)) };
  return bin(kept, l.entries.filter(out).map((entry): TrashItem => ({ id: trashId(), at: now, kind: 'entry', entry })));
}

export const trashCanvas = (l: Library, tab: Tab, now = Date.now()): Library => bin(l, [{ id: trashId(), at: now, kind: 'canvas', tab }]);

/** Puts one thing back (a canvas comes back through the caller, who also restores its file).
 *  A folder that is gone sends it to General. */
export function restoreItem(l: Library, id: string): Library {
  const item = l.trash.find(t => t.id === id);
  if (!item) return l;
  const rest = { ...l, trash: l.trash.filter(t => t.id !== id) };
  const home = (f: string) => (rest.folders.includes(f) ? f : 'General');
  if (item.kind === 'entry') {
    const dup = rest.entries.some(e => e.folder === home(item.entry.folder) && entryKey(e.source) === entryKey(item.entry.source));
    return dup ? rest : { ...rest, entries: [{ ...item.entry, folder: home(item.entry.folder) }, ...rest.entries] };
  }
  if (item.kind === 'note') return { ...rest, notes: [{ ...item.note, folder: home(item.note.folder) }, ...rest.notes.filter(n => n.id !== item.note.id)] };
  if (item.kind === 'palette') return { ...rest, palettes: [{ ...item.palette, folder: home(item.palette.folder) }, ...rest.palettes.filter(p => p.id !== item.palette.id)] };
  return rest;
}

/** Throws away what is in the trash for good: the chosen ones, or everything. */
export const emptyTrash = (l: Library, ids?: string[]): Library => ({ ...l, trash: ids ? l.trash.filter(t => !ids.includes(t.id)) : [] });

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
    ...l,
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
    ...moved,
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

export function removeNote(l: Library, id: string, now = Date.now()): Library {
  const note = l.notes.find(n => n.id === id);
  return note ? bin({ ...l, notes: l.notes.filter(n => n.id !== id) }, [{ id: trashId(), at: now, kind: 'note', note }]) : l;
}

export function savePalette(l: Library, palette: Omit<Palette, 'updated'>, now = Date.now()): Library {
  const next = { ...palette, colors: [...new Set(palette.colors)].slice(0, 64), updated: now };
  const known = l.palettes.some(p => p.id === palette.id);
  return { ...l, palettes: known ? l.palettes.map(p => (p.id === palette.id ? next : p)) : [next, ...l.palettes] };
}

export function removePalette(l: Library, id: string, now = Date.now()): Library {
  const palette = l.palettes.find(p => p.id === id);
  return palette ? bin({ ...l, palettes: l.palettes.filter(p => p.id !== id) }, [{ id: trashId(), at: now, kind: 'palette', palette }]) : l;
}

export const annotate = (l: Library, key: string, patch: Info): Library =>
  ({ ...l, entries: l.entries.map(e => (entryKey(e.source) === key ? { ...e, ...patch } : e)) });
