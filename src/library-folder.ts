/** The real folder behind a library folder: open it, copy its path, or move the whole library. */
import { invoke } from '@tauri-apps/api/core';
import { el } from './dom';
import { listEntries, type Library } from './library';
import { closeModal, openModal } from './modal';
import { desktop } from './store';

type Item = { stored: string; title: string; text?: string };

/** Everything a folder holds that has a file: pictures, videos, audio and notes. Links have no file. */
export function folderItems(lib: Library, folder: string): Item[] {
  const used = new Set<string>();
  const unique = (title: string) => {
    let name = title, n = 2;
    while (used.has(name.toLowerCase())) name = `${title} ${n++}`;
    used.add(name.toLowerCase());
    return name;
  };
  const files = listEntries(lib, folder).flatMap(e => e.source.kind === 'file'
    ? [{ stored: e.source.name, title: unique(e.title.trim() || e.source.name.slice(0, 8)) }] : []);
  const notes = lib.notes.filter(n => n.folder === folder).map(n => ({ stored: '', title: unique(n.title.trim() || 'Nota'), text: n.text }));
  return [...files, ...notes];
}

/** Makes sure the folder exists on disk, filled with what it holds, and returns where it is. */
export const folderPath = (lib: Library, folder: string) => invoke<string>('library_folder', { folder, items: folderItems(lib, folder) });
export const openFolder = async (lib: Library, folder: string) => invoke('open_path', { path: await folderPath(lib, folder) });
export const libraryPath = () => invoke<string>('library_path');
export const openLibrary = async () => invoke('open_path', { path: await libraryPath() });

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Asks for a folder path and moves the library there. The app restarts afterwards. */
export function askNewLocation(current: string, done: (message: string) => void) {
  const input = el('input', { className: 'path-input', value: current.replace(/[\\/][^\\/]*$/, ''), placeholder: 'Ruta de la carpeta', 'aria-label': 'Carpeta nueva' });
  const error = el('p', { className: 'muted', textContent: '' });
  const go = el('button', { className: 'primary', textContent: 'Mover aquí' });
  const cancel = el('button', { textContent: 'Cancelar' });
  cancel.onclick = closeModal;
  go.onclick = async () => {
    go.disabled = true;
    error.textContent = 'Moviendo la biblioteca…';
    try {
      const to = await invoke<string>('move_library', { parent: input.value });
      closeModal();
      done(to);
    } catch (e) {
      error.textContent = String(e);
      go.disabled = false;
    }
  };
  openModal('Cambiar la ubicación', [
    el('p', { className: 'muted', textContent: 'Escribe la carpeta donde quieres la biblioteca. Se mueve todo a una carpeta llamada Cardomen dentro de ella y la app se reinicia.' }),
    input, error, el('footer', {}, el('span', { className: 'grow' }), cancel, go),
  ]);
  input.focus();
  input.select();
}

export const available = desktop;
