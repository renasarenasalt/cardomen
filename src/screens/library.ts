import { editName, el } from '../dom';
import {
  addFolder, annotate, entryKey, listEntries, moveEntries, removeEntries, removeFolder, renameFolder, type Entry, type Library,
} from '../library';
import { marquee } from '../marquee';
import { showMenu } from '../menu';
import { isPicture, kindOf } from '../media';
import { palette, type Family } from '../palette';
import { thumbUrl, withOriginal } from '../thumbs';
import { waiting as fishWhile } from '../waiting';
import { hue, sidebar, sideButton } from './home';

export type LibraryState = { folder: string | null; query: string; color: Family | null; picked: Set<string> };
export const libraryState = (): LibraryState => ({ folder: null, query: '', color: null, picked: new Set() });
export const KEYS_TYPE = 'application/x-ref-keys'; // carries thing keys, see things.ts

export type LibraryActions = {
  library: () => Library;
  change: (next: Library) => void; // saves and draws again
  redraw: () => void;
  save: () => void;
  details: (key: string, keys: string[]) => void;
  send: (entries: Entry[]) => void;
  palette: (id: string, color?: string) => void;
  addFiles: (files: File[], folder: string) => void;
};

const COLORS: [Family, string][] = [['rojo', '#d96c5f'], ['naranja', '#f0a868'], ['verde', '#6fbf86'], ['azul', '#8fa7e8'], ['violeta', '#8a6591'], ['gris', '#9aa0a8']];

type Analyse = Pick<LibraryActions, 'library' | 'save'> & { set: (l: Library) => void };

/** Reads size and colors the first time a picture is shown. */
export async function analyse(entry: Entry, act: Analyse) {
  if ((entry.colors && entry.w) || !isPicture(entry.source)) return;
  const info = await withOriginal(entry.source, img => {
    const canvas = el('canvas', { width: 48, height: 48 });
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, 48, 48);
    return { colors: palette(g.getImageData(0, 0, 48, 48).data), w: img.naturalWidth, h: img.naturalHeight };
  });
  Object.assign(entry, info);
  act.set(annotate(act.library(), entryKey(entry.source), info));
  act.save();
}

// Pictures waiting for their colors, read one at a time so scrolling stays smooth.
const waiting = new Map<string, Entry>();
let reading = false;
async function analyseRest(entries: Entry[], act: Analyse) {
  for (const e of entries) if (!e.colors || !e.w) waiting.set(entryKey(e.source), e);
  if (reading) return;
  reading = true;
  for (const [key, entry] of waiting) {
    await analyse(entry, act).catch(() => {});
    waiting.delete(key);
    await new Promise(r => setTimeout(r, 30));
  }
  reading = false;
}

/** Loads each tile's picture only as it comes near the view. */
const loaders = new WeakMap<Element, () => void>();
let watcher: IntersectionObserver | undefined;

export function renderLibrary(root: HTMLElement, menu: HTMLElement, state: LibraryState, act: LibraryActions, set: (l: Library) => void) {
  const lib = act.library();
  if (state.folder && !lib.folders.includes(state.folder)) state.folder = null;
  const shown = listEntries(lib, state.folder, state.query, state.color).slice(0, 400);
  const keys = shown.map(e => entryKey(e.source));
  for (const key of state.picked) if (!keys.includes(key)) state.picked.delete(key);
  const show = (folder: string | null) => {
    state.folder = folder;
    state.picked.clear();
    // Captures and pastes go to the folder you are looking at.
    if (folder) act.change({ ...act.library(), selected: folder });
    else act.redraw();
  };

  const chip = (folder: string | null) => {
    const count = listEntries(lib, folder).length;
    const label = el('span', { textContent: folder ?? 'Todo' });
    const button = sideButton(folder ? 'carpeta' : 'todo', folder ? hue(folder) : 'var(--text)', label, count, state.folder === folder);
    button.onclick = () => show(folder);
    const target = folder ?? lib.selected;
    button.ondragover = e => { e.preventDefault(); button.classList.add('over'); };
    button.ondragleave = () => button.classList.remove('over');
    button.ondrop = e => {
      e.preventDefault();
      e.stopPropagation();
      button.classList.remove('over');
      const moved = e.dataTransfer?.getData(KEYS_TYPE);
      if (moved && folder) act.change(moveEntries(act.library(), (JSON.parse(moved) as string[]).filter(k => k.startsWith('e:')).map(k => k.slice(2)), state.folder, folder));
      else if (!moved) act.addFiles([...(e.dataTransfer?.files ?? [])], target);
    };
    if (folder && folder !== 'General') button.oncontextmenu = e => {
      e.preventDefault();
      showMenu(menu, e.clientX, e.clientY, [
        { label: 'Renombrar', run: () => editName(label, folder, value => {
          if (value === null) return act.redraw();
          const next = renameFolder(act.library(), folder, value);
          if (state.folder === folder && next !== act.library()) state.folder = value.trim().slice(0, 60);
          act.change(next);
        }) },
        { label: 'Eliminar carpeta', danger: true, confirm: 'Confirmar (imagenes van a General)', run: () => act.change(removeFolder(act.library(), folder)) },
      ]);
    };
    return button;
  };

  const newFolder = el('button', { className: 'side add', title: 'Carpeta nueva', textContent: '+ Carpeta' });
  newFolder.onclick = () => editName(newFolder, '', value => {
    if (!value?.trim()) return act.redraw();
    const next = addFolder(act.library(), value);
    state.folder = next.selected;
    act.change(next);
  });

  const filter = el('input', { id: 'filter', placeholder: 'Filtrar', value: state.query, 'aria-label': 'Filtrar' });
  filter.oninput = () => { state.query = filter.value; act.redraw(); const again = root.querySelector<HTMLInputElement>('#filter')!; again.focus(); };
  const dots = COLORS.map(([family, css]) => {
    const dot = el('button', { className: 'swatch', title: family, 'aria-label': `Color ${family}`, 'aria-pressed': state.color === family });
    dot.style.background = css;
    dot.onclick = () => { state.color = state.color === family ? null : family; act.redraw(); };
    return dot;
  });

  const selectedEntries = () => shown.filter(e => state.picked.has(entryKey(e.source)));
  const actions = el('div', { className: 'actions' });
  const drawActions = () => {
    actions.hidden = !state.picked.size;
    const send = el('button', { className: 'primary', textContent: 'Enviar al canvas' });
    send.onclick = () => act.send(selectedEntries());
    const move = el('button', { textContent: 'Mover a carpeta' });
    move.onclick = () => {
      const r = move.getBoundingClientRect();
      showMenu(menu, r.left, r.top - 8 - lib.folders.length * 32, lib.folders.map(f => ({
        label: f, run: () => act.change(moveEntries(act.library(), [...state.picked], state.folder, f)),
      })));
    };
    const remove = el('button', { className: 'danger', textContent: state.folder ? 'Quitar de la carpeta' : 'Eliminar' });
    remove.onclick = () => {
      if (remove.textContent !== 'Confirmar') { remove.textContent = 'Confirmar'; return; }
      act.change(removeEntries(act.library(), [...state.picked], state.folder));
    };
    actions.replaceChildren(el('span', { textContent: `${state.picked.size} seleccionada${state.picked.size === 1 ? '' : 's'}` }), send, move, remove);
  };

  const tiles = shown.map(entry => {
    const key = entryKey(entry.source);
    const img = el('img', { alt: entry.title || 'imagen', draggable: false });
    const tile = el('figure', { tabIndex: 0, draggable: true, 'aria-label': entry.title || 'imagen', 'aria-selected': state.picked.has(key) }, img);
    // Keeps the tile's place while the picture is not loaded yet.
    if (entry.w && entry.h) img.style.aspectRatio = `${entry.w} / ${entry.h}`;
    if (kindOf(entry.source) === 'video') tile.classList.add('has-play');
    loaders.set(tile, () => void fishWhile(img, thumbUrl(entry.source)).then(url => (img.src = url)).catch(() => (tile.textContent = 'No disponible')));
    // Click selects, double click opens. Ctrl or Shift keeps the rest.
    tile.onclick = e => {
      const add = e.ctrlKey || e.metaKey || e.shiftKey;
      const only = state.picked.size === 1 && state.picked.has(key);
      if (!add) state.picked.clear();
      if ((add && state.picked.has(key)) || (!add && only)) state.picked.delete(key); else state.picked.add(key);
      for (const [i, other] of tiles.entries()) other.setAttribute('aria-selected', String(state.picked.has(keys[i])));
      drawActions();
    };
    tile.ondblclick = () => act.details(key, keys);
    tile.onkeydown = e => { if (e.key === 'Enter') act.details(key, keys); if (e.key === ' ') { e.preventDefault(); tile.click(); } };
    tile.ondragstart = e => {
      const moving = state.picked.has(key) ? [...state.picked] : [key];
      e.dataTransfer!.setData(KEYS_TYPE, JSON.stringify(moving.map(k => `e:${k}`)));
    };
    return tile;
  });
  drawActions();

  const palettes = lib.palettes.filter(p => !state.folder || p.folder === state.folder).map(palette => {
    const open = el('button', { className: 'palette-name', textContent: palette.name, title: 'Poner en el canvas' });
    open.onclick = () => act.palette(palette.id);
    return el('div', { className: 'palette-card' }, open, el('div', { className: 'swatches' }, ...palette.colors.map(color => {
      const swatch = el('button', { className: 'chip-color', title: `Usar ${color.toUpperCase()}`, 'aria-label': `Usar ${color}` });
      swatch.style.background = color;
      swatch.onclick = () => act.palette(palette.id, color);
      return swatch;
    })));
  });
  const scroll = root.querySelector('.tiles')?.scrollTop ?? 0;
  const grid = el('div', { className: 'tiles' }, el('div', { className: 'columns' }, ...tiles));
  let base = new Set<string>();
  marquee(grid, () => tiles, additive => { base = additive ? new Set(state.picked) : new Set(); if (!additive) { state.picked.clear(); tiles.forEach(t => t.setAttribute('aria-selected', 'false')); drawActions(); } },
    hit => {
      state.picked = new Set([...base, ...hit.map(i => keys[i])]);
      tiles.forEach((t, i) => t.setAttribute('aria-selected', String(state.picked.has(keys[i]))));
      drawActions();
    });
  root.replaceChildren(
    sidebar('Carpetas', act.redraw, chip(null), el('h4', { textContent: 'Carpetas' }), ...lib.folders.map(chip), newFolder,
      el('h4', { textContent: 'Color' }), el('div', { className: 'side-colors' }, ...dots)),
    el('section', { className: 'browse' },
      el('header', {}, el('h2', { textContent: state.folder ?? 'Todo' }), el('small', { textContent: String(shown.length), title: 'Arrastra o pega (Ctrl+V) para agregar. Doble clic: detalles.' }),
        el('span', { className: 'grow' }), filter),
      ...(palettes.length ? [el('div', { className: 'palettes' }, ...palettes)] : []),
      shown.length ? grid : el('p', { className: 'muted', textContent: 'No hay imagenes aqui.' }),
      actions),
  );
  grid.scrollTop = scroll;
  watcher?.disconnect();
  const near = new IntersectionObserver(found => {
    for (const f of found) if (f.isIntersecting) { near.unobserve(f.target); loaders.get(f.target)?.(); }
  }, { root: grid, rootMargin: '600px' });
  watcher = near;
  tiles.forEach(tile => near.observe(tile));
  void analyseRest(shown, { library: act.library, save: act.save, set });
}
