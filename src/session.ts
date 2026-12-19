import type { Camera } from './camera';

export type Tab = { id: string; name: string; camera?: Camera; updated?: number; folder?: string };
/** `idle`: every canvas is closed. A blank one waits in `tabs` (not shown) and wakes when a canvas is opened. */
export type Session = { tabs: Tab[]; closed: Tab[]; active: string; idle?: boolean };

/** Drops the waiting blank canvas, so opening something else does not leave it behind. */
const wake = (s: Session): Session => (s.idle ? { ...s, tabs: s.tabs.filter(t => t.id !== s.active), idle: false } : s);

// "principal" is the file the first version saved, so it shows up as the first tab.
export const newSession = (): Session => ({ tabs: [{ id: 'principal', name: 'Canvas 1' }], closed: [], active: 'principal' });

export function newTab(s: Session, id: string = crypto.randomUUID()): Session {
  if (s.idle) return { ...s, idle: false }; // the blank canvas that was waiting
  // The first number no canvas is using, so names never repeat.
  const taken = new Set([...s.tabs, ...s.closed].map(t => t.name));
  let n = s.tabs.length + s.closed.length + 1;
  while (taken.has(`Canvas ${n}`)) n++;
  return { ...s, tabs: [...s.tabs, { id, name: `Canvas ${n}` }], active: id };
}

/** Closing keeps the canvas file; it can be reopened. */
export function closeTab(s: Session, id: string, spareId?: string): Session {
  const index = s.tabs.findIndex(t => t.id === id);
  if (index < 0) return s;
  let next: Session = { ...s, tabs: s.tabs.filter(t => t.id !== id), closed: [...s.closed, s.tabs[index]] };
  if (!next.tabs.length) return { ...newTab(next, spareId), idle: true };
  if (s.active === id) next = { ...next, active: next.tabs[Math.max(0, index - 1)].id };
  return next;
}

export function reopenTab(s: Session): Session {
  const tab = s.closed.at(-1);
  if (!tab) return s;
  const w = wake(s);
  return { tabs: [...w.tabs, tab], closed: w.closed.slice(0, -1), active: tab.id };
}

export function renameTab(s: Session, id: string, name: string): Session {
  const n = name.trim().slice(0, 60);
  if (!n) return s;
  const rename = (list: Tab[]) => list.map(t => (t.id === id ? { ...t, name: n } : t));
  return { ...s, tabs: rename(s.tabs), closed: rename(s.closed) };
}

/** Shows a canvas, bringing it back to the tabs if it was closed. */
export function openCanvas(s: Session, id: string): Session {
  if (s.idle && s.active !== id) s = wake(s);
  const closed = s.closed.find(t => t.id === id);
  if (closed) return { tabs: [...s.tabs, closed], closed: s.closed.filter(t => t !== closed), active: id };
  return s.tabs.some(t => t.id === id) ? { ...s, active: id } : s;
}

/** The copy stays closed until it is opened. */
export function duplicateCanvas(s: Session, id: string, copyId: string): Session {
  const tab = [...s.tabs, ...s.closed].find(t => t.id === id);
  if (!tab) return s;
  return { ...s, closed: [...s.closed, { ...tab, id: copyId, name: `${tab.name} copia`, updated: Date.now() }] };
}

export function deleteCanvas(s: Session, id: string, spareId?: string): Session {
  const next = s.tabs.some(t => t.id === id) ? closeTab(s, id, spareId) : s;
  return { ...next, closed: next.closed.filter(t => t.id !== id) };
}

/** Files canvases in a library folder. */
export function fileCanvases(s: Session, ids: string[], folder: string): Session {
  const chosen = new Set(ids);
  const file = (list: Tab[]) => list.map(t => (chosen.has(t.id) ? { ...t, folder } : t));
  return { ...s, tabs: file(s.tabs), closed: file(s.closed) };
}

/** Follows a folder that was renamed or removed. */
export const refileCanvases = (s: Session, from: string, to: string): Session =>
  fileCanvases(s, [...s.tabs, ...s.closed].filter(t => t.folder === from).map(t => t.id), to);
