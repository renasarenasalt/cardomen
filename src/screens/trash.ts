import { el } from '../dom';
import { entryKey, type Library, type TrashItem } from '../library';
import { kindOf } from '../media';
import { closeModal, openModal } from '../modal';
import { fullUrl, thumbUrl } from '../thumbs';
import { waiting } from '../waiting';

export type TrashActions = {
  library: () => Library;
  restore: (ids: string[]) => void;
  remove: (ids: string[]) => void; // for good
  redraw: () => void;
};

const GROUPS: [string, string][] = [['canvas', 'Canvas'], ['imagen', 'Imágenes'], ['gif', 'GIFs'], ['video', 'Videos'], ['audio', 'Audio'], ['pdf', 'PDF'], ['nota', 'Notas'], ['paleta', 'Paletas']];

const typeOf = (t: TrashItem): string => (t.kind === 'entry' ? kindOf(t.entry.source) : t.kind === 'note' ? 'nota' : t.kind === 'palette' ? 'paleta' : 'canvas');
const nameOf = (t: TrashItem): string => {
  if (t.kind === 'entry') return t.entry.title || (t.entry.source.kind === 'link' ? t.entry.source.title : entryKey(t.entry.source).slice(0, 10)) || 'Sin nombre';
  if (t.kind === 'note') return t.note.title || t.note.text.split('\n')[0].slice(0, 60) || 'Nota vacía';
  if (t.kind === 'palette') return t.palette.name;
  return t.tab.name;
};
const when = (at: number) => new Date(at).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** A button that asks twice before doing something that cannot be undone. */
function twice(button: HTMLElement, label: string, run: () => void) {
  button.textContent = label;
  button.onclick = () => {
    if (button.textContent !== `Confirmar: ${label.toLowerCase()}`) { button.textContent = `Confirmar: ${label.toLowerCase()}`; return; }
    run();
  };
}

/** What the thing looks like, small. */
function face(t: TrashItem): HTMLElement {
  const box = el('div', { className: 'pic' });
  if (t.kind === 'note') { box.classList.add('note'); box.textContent = t.note.text.slice(0, 220) || t.note.title; return box; }
  if (t.kind === 'palette') { box.append(el('div', { className: 'strip' }, ...t.palette.colors.slice(0, 8).map(c => Object.assign(el('i'), { style: `background:${c}` })))); return box; }
  if (t.kind === 'canvas') { box.textContent = 'Canvas'; return box; }
  const kind = kindOf(t.entry.source);
  if (kind === 'imagen' || kind === 'gif' || kind === 'video') {
    const img = el('img', { alt: nameOf(t), draggable: false });
    void waiting(img, thumbUrl(t.entry.source)).then(u => (img.src = u)).catch(() => (box.textContent = 'Sin vista'));
    box.append(img);
  } else box.textContent = kind === 'audio' ? 'Audio' : 'PDF';
  return box;
}

/** The thing at full size, with what can be done with it. */
function preview(t: TrashItem, act: TrashActions) {
  const content: Node[] = [];
  if (t.kind === 'note') content.push(el('div', { className: 'note-view' }, el('b', { textContent: t.note.title || 'Sin título' }), t.note.text));
  else if (t.kind === 'palette') content.push(el('div', { className: 'preview' }, el('div', { className: 'swatches' }, ...t.palette.colors.map(c => Object.assign(el('i'), { style: `background:${c}`, title: c })))));
  else if (t.kind === 'canvas') content.push(el('p', { className: 'muted', textContent: `El canvas «${t.tab.name}». Al restaurarlo vuelve a Inicio con todo lo que tenía.` }));
  else {
    const kind = kindOf(t.entry.source);
    const media: HTMLElement = kind === 'pdf' ? el('iframe', { title: nameOf(t) }) : kind === 'video' ? el('video', { controls: true }) : kind === 'audio' ? el('audio', { controls: true }) : el('img', { alt: nameOf(t) });
    const url = kind === 'imagen' || kind === 'gif' ? thumbUrl(t.entry.source).then(() => fullUrl(t.entry.source)) : fullUrl(t.entry.source);
    void url.then(u => ((media as HTMLImageElement).src = u)).catch(() => media.replaceWith('No se pudo abrir el archivo'));
    content.push(el('div', { className: 'preview' }, media));
  }
  content.push(el('small', { className: 'muted', textContent: `Borrado el ${when(t.at)}` }));
  const restore = el('button', { className: 'primary', textContent: 'Restaurar' });
  restore.onclick = () => { closeModal(); act.restore([t.id]); };
  const drop = el('button', { className: 'danger' });
  twice(drop, 'Eliminar', () => { closeModal(); act.remove([t.id]); });
  const close = el('button', { textContent: 'Cerrar' });
  close.onclick = closeModal;
  openModal(nameOf(t), [...content, el('footer', {}, drop, el('span', { className: 'grow' }), close, restore)], undefined, 'trash-view');
}

/** What was deleted, by kind and in view, so it is easy to decide between putting it back and being rid of it. */
export function renderTrash(root: HTMLElement, act: TrashActions) {
  const items = act.library().trash;
  const restoreAll = el('button', { textContent: 'Restaurar todo', disabled: !items.length });
  restoreAll.onclick = () => act.restore(items.map(t => t.id));
  const wipe = el('button', { className: 'danger', disabled: !items.length });
  twice(wipe, 'Eliminar todo', () => act.remove(items.map(t => t.id)));

  const groups = GROUPS.map(([type, label]) => {
    const mine = items.filter(t => typeOf(t) === type);
    if (!mine.length) return null;
    const ids = mine.map(t => t.id);
    const back = el('button', { textContent: 'Restaurar' });
    back.onclick = () => act.restore(ids);
    const gone = el('button', { className: 'danger' });
    twice(gone, 'Eliminar', () => act.remove(ids));
    return el('section', { className: 'trash-group' },
      el('header', {}, el('h3', {}, label, el('small', { textContent: String(mine.length) })), el('span', { className: 'grow' }), back, gone),
      el('div', { className: 'trash-tiles' }, ...mine.map(t => {
        const tile = el('button', { className: 'trash-tile', title: 'Ver' }, face(t), el('span', { textContent: nameOf(t) }), el('small', { textContent: when(t.at) }));
        tile.onclick = () => preview(t, act);
        return tile;
      })));
  }).filter((g): g is HTMLElement => !!g);

  root.replaceChildren(el('section', { className: 'browse trash' },
    el('header', {}, el('h2', { textContent: 'Papelera' }), el('small', { textContent: String(items.length) }), el('span', { className: 'grow' }), restoreAll, wipe),
    groups.length ? el('div', { className: 'trash-body' }, ...groups)
      : el('p', { className: 'muted trash-empty', textContent: 'La papelera está vacía. Lo que borres aparece aquí hasta que lo elimines del todo.' })));
}
