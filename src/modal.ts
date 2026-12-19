/** The floating window over any screen: note editor, player, lists of help. */
import { el } from './dom';
import type { Note } from './library';
import { waiting } from './waiting';

const root = () => document.querySelector<HTMLElement>('#modal')!;
let onClose: (() => void) | null = null;

export function closeModal() {
  const host = root();
  if (host.hidden) return;
  host.hidden = true;
  const done = onClose;
  onClose = null;
  done?.();
  host.replaceChildren();
}

export function openModal(title: string, content: (Node | string)[], closed?: () => void, className = '') {
  closeModal();
  const host = root();
  const close = el('button', { textContent: '✕', 'aria-label': 'Cerrar' });
  close.onclick = closeModal;
  host.replaceChildren(el('section', { className: `window ${className}`, role: 'dialog', 'aria-label': title },
    el('header', {}, el('h2', { textContent: title }), close), ...content));
  host.hidden = false;
  onClose = closed ?? null;
  host.onpointerdown = e => { if (e.target === host) closeModal(); };
}

export type NoteActions = {
  save: (note: Pick<Note, 'id' | 'title' | 'text' | 'folder'>) => void;
  remove: (id: string) => void;
  place?: (id: string) => void;
};

/** Saves as you type; an untouched empty note is not kept. */
export function openNote(note: Pick<Note, 'id' | 'title' | 'text' | 'folder'>, act: NoteActions) {
  const title = el('input', { className: 'note-title', value: note.title, placeholder: 'Titulo', 'aria-label': 'Titulo', maxLength: 120 });
  const text = el('textarea', { className: 'note-text', value: note.text, placeholder: 'Escribe aqui', 'aria-label': 'Texto de la nota' });
  let gone = false;
  const current = () => ({ id: note.id, folder: note.folder, title: title.value.trim(), text: text.value });
  const keep = () => { const n = current(); if (!gone && (n.title || n.text.trim())) act.save(n); };
  title.oninput = text.oninput = keep;
  const remove = el('button', { className: 'danger', textContent: 'Eliminar nota' });
  remove.onclick = () => {
    if (remove.textContent !== 'Confirmar: eliminar') { remove.textContent = 'Confirmar: eliminar'; return; }
    gone = true;
    act.remove(note.id);
    closeModal();
  };
  const footer = el('footer', {}, remove, el('span', { className: 'grow' }));
  if (act.place) {
    const place = el('button', { textContent: 'Poner en el canvas' });
    place.onclick = () => { keep(); gone = true; closeModal(); act.place!(note.id); };
    footer.append(place);
  }
  const done = el('button', { className: 'primary', textContent: 'Listo' });
  done.onclick = closeModal;
  footer.append(done);
  openModal('Nota', [title, text, footer], keep, 'note');
  (note.title ? text : title).focus();
}

export function openPlayer(title: string, kind: 'video' | 'audio' | 'pdf', url: Promise<string>) {
  const node = kind === 'pdf' ? el('iframe', { title }) : el(kind, { controls: true, autoplay: true });
  void waiting(node, url, true).then(u => (node.src = u)).catch(() => node.replaceWith('No se pudo abrir el archivo'));
  openModal(title, [node], () => node.removeAttribute('src'), kind);
}

export function openList(title: string, rows: [string, string][]) {
  openModal(title, [el('dl', {}, ...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]))], undefined, 'list');
}
