/** The notes at hand, floating over the canvas: add, open, delete, or drag one onto it. */
import { el } from '../dom';
import type { Note } from '../library';
import { DRAG_TYPE } from '../things';

export type NotesActions = {
  notes: () => Note[];
  open: (id: string) => void;
  add: () => void;
  remove: (id: string) => void;
  close: () => void;
};

const TRASH = '<svg viewBox="0 0 24 24"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/></svg>';

export function renderNotes(root: HTMLElement, act: NotesActions) {
  const rows = [...act.notes()].sort((a, b) => b.updated - a.updated).map(note => {
    const card = el('button', { className: 'note-card', draggable: true, title: 'Arrastra al canvas, o haz clic para editar' },
      el('b', { textContent: note.title || 'Nota' }), el('span', { textContent: note.text.slice(0, 160) }));
    card.onclick = () => act.open(note.id);
    card.ondragstart = e => e.dataTransfer!.setData(DRAG_TYPE, JSON.stringify([`n:${note.id}`]));
    const trash = el('button', { className: 'note-trash', title: 'Borrar nota', 'aria-label': `Borrar ${note.title || 'nota'}` });
    trash.innerHTML = TRASH;
    // Asked twice: a note is gone for good, from every canvas.
    trash.onclick = () => {
      if (trash.classList.contains('sure')) return act.remove(note.id);
      trash.classList.add('sure');
      trash.textContent = '¿Borrar?';
    };
    trash.onblur = trash.onmouseleave = () => { trash.classList.remove('sure'); trash.innerHTML = TRASH; };
    return el('div', { className: 'note-row' }, card, trash);
  });
  const scroll = root.querySelector('.rows')?.scrollTop ?? 0;
  const list = el('div', { className: 'rows' }, ...rows);
  if (!rows.length) list.append(el('p', { textContent: 'Sin notas todavía.' }));
  root.replaceChildren(
    el('header', {}, el('h2', { textContent: 'Notas' }),
      el('button', { textContent: '+', title: 'Nota nueva', 'aria-label': 'Nota nueva', onclick: act.add }),
      el('button', { textContent: '✕', 'aria-label': 'Cerrar notas', onclick: act.close })),
    list);
  list.scrollTop = scroll;
}
