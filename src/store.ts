import { invoke, isTauri } from '@tauri-apps/api/core';
import type { Source } from './board';

export const desktop = isTauri();

// Canvases, tabs and the library are small JSON documents.
export const readDoc = async (name: string) => (desktop ? invoke<string | null>('read_doc', { name }) : localStorage.getItem(name));
export const writeDoc = async (name: string, text: string) => (desktop ? invoke('write_doc', { name, text }) : localStorage.setItem(name, text));
export const setAside = async (name: string) =>
  desktop ? invoke<string>('set_aside_doc', { name }) : (localStorage.removeItem(name), 'navegador');

export const restoreDoc = async (name: string) => { if (desktop) await invoke('restore_doc', { name }); };
export const purgeDoc = async (name: string) => { if (desktop) await invoke('purge_doc', { name }); };
export const trashDoc = async (name: string) => (desktop ? invoke('trash_doc', { name }) : localStorage.removeItem(name));

const previews = new Map<string, Blob>(); // only used outside the desktop app

export async function keepImage(file: Blob): Promise<Source> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (desktop) return { kind: 'file', name: await invoke<string>('save_image', bytes) };
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
  const name = `${hash}.${(file.type.split('/')[1] ?? 'bin').replace('jpeg', 'jpg').replace('mpeg', 'mp3').replace('quicktime', 'mov').replace(/^x-/, '')}`;
  previews.set(name, file);
  return { kind: 'file', name };
}

export async function readImage(source: Source): Promise<Blob> {
  if (source.kind === 'link') {
    if (desktop) return new Blob([await invoke<ArrayBuffer>('fetch_image', { url: source.url, page: source.page })]);
    return (await fetch(source.url)).blob();
  }
  if (desktop) return new Blob([await invoke<ArrayBuffer>('read_image', { name: source.name })]);
  const file = previews.get(source.name);
  if (!file) throw new Error('missing');
  return file;
}

// Small copies for grids, so a big library does not decode every original.
export const readThumb = async (key: string) =>
  desktop ? new Blob([await invoke<ArrayBuffer>('read_thumb', { key })]) : new Blob([]);
export const saveThumb = async (key: string, blob: Blob) => {
  if (desktop) await invoke('save_thumb', new Uint8Array(await blob.arrayBuffer()), { headers: { key: encodeURIComponent(key) } });
};

export const sourceKey = (s: Source) => (s.kind === 'file' ? s.name : s.url);

/** Writes an exported file next to the library; returns where it went. */
export async function saveExport(name: string, blob: Blob): Promise<string> {
  if (desktop) return invoke<string>('save_export', new Uint8Array(await blob.arrayBuffer()), { headers: { name: encodeURIComponent(name) } });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return name;
}
export const showInFolder = async (path: string) => { if (desktop) await invoke('show_in_folder', { path }); };

/** macOS shows Cmd, Shift and Alt as symbols. */
const mac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Macintosh');
export const shownKeys = (keys: string) => (mac ? keys.replace(/Ctrl\+/g, '⌘').replace(/Shift\+/g, '⇧').replace(/Alt\+/g, '⌥') : keys);
