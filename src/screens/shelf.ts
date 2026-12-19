/** The library beside the canvas: click or drag a picture onto it. */
import { el } from '../dom';
import { entryKey, listEntries, type Entry, type Library } from '../library';
import { kindOf } from '../media';
import { thumbUrl } from '../thumbs';
import { waiting } from '../waiting';
import { KEYS_TYPE } from './library';

export type ShelfActions = {
  library: () => Library;
  select: (folder: string) => void;
  send: (entry: Entry) => void;
  openNote: (id: string) => void;
  newNote: () => void;
  close: () => void;
};

let watcher: IntersectionObserver | undefined;

export function renderShelf(root: HTMLElement, act: ShelfActions) {
  const lib = act.library();
  const folder = el('select', { 'aria-label': 'Carpeta' }, ...lib.folders.map(f => el('option', { value: f, textContent: f })));
  folder.value = lib.selected;
  folder.onchange = () => act.select(folder.value);
  const close = el('button', { textContent: '✕', 'aria-label': 'Cerrar biblioteca' });
  close.onclick = act.close;

  const load = new WeakMap<Element, () => void>();
  const entries = listEntries(lib, lib.selected);
  const tiles = entries.map(entry => {
    const img = el('img', { alt: '', draggable: false });
    if (entry.w && entry.h) img.style.aspectRatio = `${entry.w} / ${entry.h}`;
    const tile = el('button', { draggable: true, title: entry.title || 'imagen', 'aria-label': `Poner en el canvas: ${entry.title || 'imagen'}` }, img);
    if (kindOf(entry.source) === 'video') tile.classList.add('has-play');
    load.set(tile, () => void waiting(img, thumbUrl(entry.source)).then(url => (img.src = url)).catch(() => (tile.textContent = 'No disponible')));
    tile.onclick = () => act.send(entry);
    tile.ondragstart = e => e.dataTransfer!.setData(KEYS_TYPE, JSON.stringify([`e:${entryKey(entry.source)}`]));
    return tile;
  });
  const notes = lib.notes.filter(n => n.folder === lib.selected).map(note => {
    const tile = el('button', { className: 'note-tile', draggable: true }, el('b', { textContent: note.title || 'Nota' }), el('span', { textContent: note.text.slice(0, 120) }));
    tile.onclick = () => act.openNote(note.id);
    tile.ondragstart = e => e.dataTransfer!.setData(KEYS_TYPE, JSON.stringify([`n:${note.id}`]));
    return tile;
  });
  const add = el('button', { textContent: '+ Nota' });
  add.className = 'note-add';
  add.onclick = act.newNote;
  const scroll = root.querySelector('.grid')?.scrollTop ?? 0;
  const grid = el('div', { className: 'grid' }, ...notes, ...tiles);
  if (!tiles.length && !notes.length) grid.append(el('p', { textContent: 'Carpeta vacia. Arrastra o captura imagenes aqui.' }));
  root.replaceChildren(el('header', {}, folder, close), add, grid);
  grid.scrollTop = scroll;
  watcher?.disconnect();
  const near = new IntersectionObserver(found => {
    for (const f of found) if (f.isIntersecting) { near.unobserve(f.target); load.get(f.target)?.(); }
  }, { root: grid, rootMargin: '400px' });
  watcher = near;
  tiles.forEach(t => near.observe(t));
}
