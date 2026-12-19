/** A small to-do list on the banner of Inicio. Kept on this PC. */
import { el } from '../dom';

type Todo = { id: string; text: string; done: boolean };
const KEY = 'pendientes';
const MAX = 60;

function load(): Todo[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((t): t is Todo => !!t && typeof t.id === 'string' && typeof t.text === 'string').slice(0, MAX) : [];
  } catch { return []; }
}
const save = (list: Todo[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage unavailable */ } };

export function todoPanel(): HTMLElement {
  let list = load();
  const rows = el('ul', { className: 'todo-list' });
  const count = el('small');
  const input = el('input', { className: 'todo-new', placeholder: 'Agregar pendiente…', maxLength: 120, 'aria-label': 'Nuevo pendiente' });
  const change = (next: Todo[]) => { list = next; save(list); draw(); };

  function draw() {
    const left = list.filter(t => !t.done).length;
    count.textContent = list.length ? `${left} por hacer` : '';
    rows.replaceChildren(...list.map(t => {
      const box = el('button', { type: 'button', className: 'todo-check', role: 'checkbox', 'aria-checked': String(t.done), 'aria-label': t.text });
      box.onclick = () => change(list.map(x => (x.id === t.id ? { ...x, done: !x.done } : x)));
      const gone = el('button', { type: 'button', className: 'todo-del', textContent: '✕', 'aria-label': `Quitar ${t.text}` });
      gone.onclick = () => change(list.filter(x => x.id !== t.id));
      return el('li', { className: t.done ? 'done' : '' }, box, el('span', { textContent: t.text }), gone);
    }));
    if (!list.length) rows.append(el('li', { className: 'empty', textContent: 'Nada pendiente. Escribe abajo.' }));
  }
  input.onkeydown = e => {
    e.stopPropagation();
    if (e.key !== 'Enter') return;
    const text = input.value.trim();
    if (text && list.length < MAX) change([...list, { id: crypto.randomUUID(), text, done: false }]);
    input.value = '';
    input.focus();
  };
  draw();
  const panel = el('aside', { className: 'todo', 'aria-label': 'Pendientes' }, el('header', {}, el('b', { textContent: 'Pendientes' }), count), rows, input);
  panel.oncontextmenu = e => e.stopPropagation();
  panel.onclick = e => e.stopPropagation();
  return panel;
}
