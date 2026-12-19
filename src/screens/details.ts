import { el } from '../dom';
import { annotate, entryKey, moveEntries, removeEntries, type Entry, type Library } from '../library';
import { isPicture, kindOf } from '../media';
import { showMenu } from '../menu';
import { fullUrl } from '../thumbs';
import { analyse, type LibraryActions, type LibraryState } from './library';
import { waiting } from '../waiting';

export type DetailsState = { key: string; keys: string[] };

export type DetailsActions = Pick<LibraryActions, 'library' | 'change' | 'redraw' | 'save' | 'send'> & {
  back: () => void;
  go: (key: string) => void;
  openPage: (url: string) => void;
};

export function step(state: DetailsState, by: number): string {
  const n = state.keys.length;
  return state.keys[(state.keys.indexOf(state.key) + by + n) % n] ?? state.key;
}

export function renderDetails(root: HTMLElement, menu: HTMLElement, state: DetailsState, view: LibraryState, act: DetailsActions, set: (l: Library) => void) {
  const lib = act.library();
  const copies = lib.entries.filter(e => entryKey(e.source) === state.key);
  const entry: Entry | undefined = copies.find(e => e.folder === view.folder) ?? copies[0];
  if (!entry) return act.back();

  const kind = kindOf(entry.source);
  const img = kind === 'video' || kind === 'audio' ? el(kind, { controls: true }) : kind === 'pdf' ? el('iframe', { title: entry.title || 'PDF' }) : el('img', { alt: entry.title || 'imagen' });
  waiting(img, fullUrl(entry.source), true).then(url => (img.src = url)).catch(() => img.replaceWith('No disponible'));
  const needed = isPicture(entry.source) && (!entry.colors || !entry.w);
  if (needed) analyse(entry, { library: act.library, save: act.save, set }).then(() => { if (root.isConnected && !root.hidden) act.redraw(); }).catch(() => {});

  const colors = (entry.colors ?? []).map(hex => {
    const swatch = el('button', { className: 'color', title: `Copiar ${hex}`, 'aria-label': `Copiar ${hex}` });
    swatch.style.background = hex;
    const label = el('small', { textContent: hex });
    swatch.onclick = () => void navigator.clipboard.writeText(hex).then(() => (label.textContent = 'Copiado'));
    return el('div', {}, swatch, label);
  });

  const tags = entry.tags ?? [];
  const setTags = (next: string[]) => act.change(annotate(act.library(), state.key, { tags: next }));
  const tagChips = tags.map(tag => {
    const chip = el('button', { className: 'tag', title: 'Quitar etiqueta', textContent: `${tag} ✕` });
    chip.onclick = () => setTags(tags.filter(t => t !== tag));
    return chip;
  });
  const tagInput = el('input', { className: 'tag-input', placeholder: '+ etiqueta', 'aria-label': 'Etiqueta nueva' });
  tagInput.onkeydown = e => {
    e.stopPropagation();
    const value = tagInput.value.trim().slice(0, 40);
    if (e.key === 'Enter' && value && !tags.includes(value)) setTags([...tags, value]);
    if (e.key === 'Escape') tagInput.blur();
  };

  const row = (k: string, v: string | Node) => el('div', { className: 'meta' }, el('span', { textContent: k }), v);
  const source = entry.source;
  let origin: Node = el('span', { textContent: 'Tu PC' });
  if (source.kind === 'link') {
    const link = el('button', { className: 'link', textContent: 'Abrir pagina' });
    link.onclick = () => act.openPage(source.page);
    origin = link;
  }

  const back = el('button', { className: 'chip back', textContent: `← ${view.folder ?? 'Biblioteca'}` });
  back.onclick = act.back;
  const send = el('button', { className: 'primary', textContent: 'Enviar al canvas' });
  send.onclick = () => act.send([entry]);
  const move = el('button', { textContent: 'Mover a carpeta' });
  move.onclick = () => {
    const r = move.getBoundingClientRect();
    showMenu(menu, r.left, r.top - 8 - lib.folders.length * 32, lib.folders.map(f => ({
      label: f, run: () => act.change(moveEntries(act.library(), [state.key], entry.folder, f)),
    })));
  };
  const remove = el('button', { className: 'danger', textContent: 'Eliminar' });
  remove.onclick = () => {
    if (remove.textContent !== 'Confirmar') { remove.textContent = 'Confirmar'; return; }
    const next = removeEntries(act.library(), [state.key], null);
    act.back();
    act.change(next);
  };
  const arrow = (by: number, label: string, text: string, side: string) => {
    const b = el('button', { className: `arrow ${side}`, textContent: text, 'aria-label': label, hidden: state.keys.length < 2 });
    b.onclick = () => act.go(step(state, by));
    return b;
  };

  root.replaceChildren(
    el('div', { className: 'picture' }, img),
    back,
    arrow(-1, 'Imagen anterior', '‹', 'previous'),
    arrow(1, 'Imagen siguiente', '›', 'next'),
    el('aside', { className: 'info', 'aria-label': 'Detalles' },
      el('h2', { textContent: entry.title || 'Sin nombre' }),
      ...(isPicture(entry.source) ? [el('small', { textContent: 'Colores' }), el('div', { className: 'colors' }, ...colors)] : []),
      el('small', { textContent: 'Etiquetas' }), el('div', { className: 'tags' }, ...tagChips, tagInput),
      el('small', { textContent: 'Informacion' }),
      ...(isPicture(entry.source) ? [row('Tamano', entry.w ? `${entry.w} × ${entry.h}` : '...')] : []),
      row('Carpeta', copies.map(c => c.folder).join(', ')),
      row('Origen', origin),
      el('span', { className: 'grow' }),
      send,
      el('div', { className: 'pair' }, move, remove)),
  );
}
