import { el } from '../dom';
import type { Library, TrashItem } from '../library';
import { entryKey } from '../library';
import { kindOf } from '../media';

export type TrashActions = {
  library: () => Library;
  restore: (ids: string[]) => void;
  remove: (ids: string[]) => void; // for good; no ids means everything
  redraw: () => void;
};

const KINDS: Record<string, string> = { imagen: 'Imagen', gif: 'GIF', video: 'Video', audio: 'Audio', pdf: 'PDF', nota: 'Nota', paleta: 'Paleta', canvas: 'Canvas' };

const describe = (t: TrashItem): { name: string; type: string } => {
  if (t.kind === 'entry') return { name: t.entry.title || (t.entry.source.kind === 'file' ? entryKey(t.entry.source).slice(0, 10) : t.entry.source.title) || 'Sin nombre', type: KINDS[kindOf(t.entry.source)] ?? 'Archivo' };
  if (t.kind === 'note') return { name: t.note.title || t.note.text.split('\n')[0].slice(0, 60) || 'Nota vacia', type: KINDS.nota };
  if (t.kind === 'palette') return { name: t.palette.name, type: KINDS.paleta };
  return { name: t.tab.name, type: KINDS.canvas };
};

const when = (at: number) => new Date(at).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** What was deleted, newest first, with a way back and a way to be rid of it. */
export function renderTrash(root: HTMLElement, act: TrashActions) {
  const items = act.library().trash;
  const confirm = (button: HTMLElement, label: string, run: () => void) => {
    button.onclick = () => {
      if (button.textContent !== `Confirmar: ${label.toLowerCase()}`) { button.textContent = `Confirmar: ${label.toLowerCase()}`; return; }
      run();
    };
  };
  const restoreAll = el('button', { textContent: 'Restaurar todo', disabled: !items.length });
  restoreAll.onclick = () => act.restore(items.map(t => t.id));
  const wipe = el('button', { className: 'danger', textContent: 'Eliminar todo', disabled: !items.length });
  confirm(wipe, 'Eliminar todo', () => act.remove([]));

  const rows = items.map(t => {
    const { name, type } = describe(t);
    const restore = el('button', { textContent: 'Restaurar' });
    restore.onclick = () => act.restore([t.id]);
    const drop = el('button', { className: 'danger', textContent: 'Eliminar' });
    confirm(drop, 'Eliminar', () => act.remove([t.id]));
    return el('li', { className: 'trash-row' },
      el('span', { className: 'trash-kind', textContent: type }),
      el('b', { textContent: name }),
      el('small', { textContent: when(t.at) }),
      el('span', { className: 'grow' }), restore, drop);
  });

  root.replaceChildren(el('section', { className: 'browse trash' },
    el('header', {}, el('h2', { textContent: 'Papelera' }), el('small', { textContent: String(items.length) }),
      el('span', { className: 'grow' }), restoreAll, wipe),
    items.length
      ? el('ul', { className: 'trash-list' }, ...rows)
      : el('p', { className: 'muted trash-empty', textContent: 'La papelera está vacía. Lo que borres aparece aquí hasta que lo elimines del todo.' })));
}
