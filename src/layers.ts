/** The floating list of layers. Top of the list is top of the drawing. */
import { BLENDS, blendOf, type Blend } from './blend';
import type { Board, Layer } from './board';
import { editName, el } from './dom';
import { showMenu } from './menu';
import { DRAG_TYPE } from './things';

export const LAYER_TYPE = 'application/x-ref-layer';

export type LayerActions = {
  board: () => Board;
  changed: () => void; // draws the canvas and the list again
  select: (layerId: string) => void;
  selection: () => string[];
  flatten: (layerId: string) => void;
  toPixels: (layerId: string) => void;
  miniature: (layerId: string) => void;
  drop: (keys: string[], layerId: string) => void;
  close: () => void;
};

const ICON = {
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  eyeOff: 'M3 3l18 18M10 6.200A11 11 0 0122 12a17 17 0 01-3 3.500M6 7.500A17 17 0 002 12s4 6 10 6a10 10 0 004-.8',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3',
  unlock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 016.800-1',
  mono: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 4v16M12 8h6.500M12 12h8M12 16h6.500',
  add: 'M12 5v14M5 12h14',
  group: 'M4 4h9v9H4zM11 11h9v9h-9z',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
};
const iconButton = (path: string, label: string, run: (e: MouseEvent) => void, on?: boolean) => {
  const b = el('button', { title: label, 'aria-label': label });
  if (on !== undefined) b.setAttribute('aria-pressed', String(on));
  b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  b.onclick = e => { e.stopPropagation(); run(e); };
  return b;
};

/** The blend mode of the layer being worked on. */
function blendPicker(board: Board, change: (run: () => void) => void) {
  const layer = board.layers.find(l => l.id === board.active) ?? board.layers[0];
  const pick = el('select', { 'aria-label': 'Modo de fusión' }, el('option', { value: '', textContent: 'Normal' }),
    ...BLENDS.map(b => el('option', { value: b.id, textContent: b.name })));
  pick.value = blendOf(layer) ?? '';
  pick.onchange = () => change(() => board.setLayer(layer.id, { blend: (pick.value || undefined) as Blend | undefined }));
  return el('label', { className: 'blend' }, el('span', { textContent: 'Fusión' }), pick);
}

export function renderLayers(root: HTMLElement, menu: HTMLElement, act: LayerActions) {
  const board = act.board();
  const change = (run: () => void) => { run(); act.changed(); };
  const picked = act.selection();

  const rows = [...board.layers].reverse().map((layer: Layer) => {
    const count = board.itemsOf(layer.id).length;
    const name = el('span', { className: 'name', textContent: layer.name });
    const rename = () => editName(name, layer.name, value => change(() => {
      const n = value?.trim().slice(0, 60);
      if (n && n !== layer.name) board.setLayer(layer.id, { name: n });
    }));
    const row = el('div', { className: 'layer', role: 'option', tabIndex: 0, draggable: true, 'aria-selected': board.active === layer.id, 'aria-label': layer.name },
      iconButton(layer.hidden ? ICON.eyeOff : ICON.eye, layer.hidden ? 'Mostrar' : 'Ocultar', () => change(() => board.setLayer(layer.id, { hidden: !layer.hidden }))),
      name,
      el('small', { textContent: layer.raster ? 'px' : String(count), title: layer.raster ? 'Capa de píxeles' : undefined }),
      iconButton(ICON.mono, 'Monocromo', () => change(() => board.setLayer(layer.id, { mono: !layer.mono })), !!layer.mono),
      iconButton(layer.locked ? ICON.lock : ICON.unlock, layer.locked ? 'Desbloquear' : 'Bloquear', () => change(() => board.setLayer(layer.id, { locked: !layer.locked })), !!layer.locked));
    row.onclick = () => { board.active = layer.id; act.select(layer.id); };
    name.ondblclick = e => { e.stopPropagation(); rename(); };
    row.onkeydown = e => {
      if (e.target !== row) return;
      e.stopPropagation();
      if (e.key === 'Enter') { board.active = layer.id; act.select(layer.id); }
      else if (e.key === 'F2') rename();
      else if (e.key === 'Delete') change(() => board.removeLayer(layer.id));
    };
    row.oncontextmenu = e => {
      e.preventDefault();
      const at = board.layers.findIndex(l => l.id === layer.id);
      showMenu(menu, e.clientX, e.clientY, [
        { label: 'Seleccionar contenido', disabled: !count || layer.locked || layer.hidden, run: () => { board.active = layer.id; act.select(layer.id); } },
        { label: 'Traer seleccion a esta capa', disabled: !picked.length, run: () => change(() => {
          board.checkpoint();
          board.moveToLayer(picked, layer.id);
        }) },
        { label: 'Renombrar', keys: 'F2', run: rename },
        { label: 'Duplicar', run: () => change(() => board.duplicateLayer(layer.id)) },
        null,
        { label: 'Traer arriba del todo', disabled: at === board.layers.length - 1, run: () => change(() => board.moveLayer(layer.id, board.layers.length - 1)) },
        { label: 'Enviar al fondo', disabled: at === 0, run: () => change(() => board.moveLayer(layer.id, 0)) },
        { label: 'Combinar con la de abajo', disabled: at === 0, run: () => change(() => board.mergeDown(layer.id)) },
        { label: 'Aplanar (a una imagen)', disabled: !count || !!layer.raster, run: () => act.flatten(layer.id) },
        { label: 'Vista en miniatura', disabled: !count, run: () => act.miniature(layer.id) },
        { label: 'Convertir a píxeles', disabled: !!layer.raster, run: () => act.toPixels(layer.id) },
        null,
        { label: 'Eliminar capa', keys: 'Supr', danger: true, run: () => change(() => board.removeLayer(layer.id)) },
      ]);
    };
    // Rows reorder by dragging; things from the library dropped on one go into it.
    row.ondragstart = e => e.dataTransfer!.setData(LAYER_TYPE, layer.id);
    row.ondragover = e => {
      const types = e.dataTransfer!.types;
      if (!types.includes(LAYER_TYPE) && !types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      e.stopPropagation();
      const upper = e.offsetY < row.offsetHeight / 2;
      row.dataset.over = types.includes(DRAG_TYPE) ? 'into' : upper ? 'above' : 'below';
    };
    row.ondragleave = e => { if (!row.contains(e.relatedTarget as Node)) delete row.dataset.over; };
    row.ondrop = e => {
      e.preventDefault();
      e.stopPropagation();
      const where = row.dataset.over;
      delete row.dataset.over;
      const moved = e.dataTransfer!.getData(LAYER_TYPE);
      if (!moved) return act.drop(JSON.parse(e.dataTransfer!.getData(DRAG_TYPE) || '[]'), layer.id);
      if (moved === layer.id) return;
      // Positions are counted from the bottom, without the row being moved.
      const rest = board.layers.filter(l => l.id !== moved);
      const at = rest.findIndex(l => l.id === layer.id) + (where === 'above' ? 1 : 0);
      change(() => board.moveLayer(moved, at));
    };
    return row;
  });

  const scroll = root.querySelector('.rows')?.scrollTop ?? 0;
  const list = el('div', { className: 'rows', role: 'listbox', 'aria-label': 'Capas' }, ...rows);
  root.replaceChildren(
    el('header', {}, el('h2', { textContent: 'Capas' }),
      iconButton(ICON.add, 'Capa nueva', () => change(() => board.addLayer())),
      iconButton(ICON.group, 'Agrupar seleccion en una capa (Ctrl+G)', () => change(() => board.group(picked))),
      iconButton(ICON.copy, 'Duplicar capa', () => change(() => board.duplicateLayer(board.active))),
      iconButton(ICON.trash, 'Eliminar capa', () => change(() => board.removeLayer(board.active))),
      el('button', { textContent: '✕', 'aria-label': 'Cerrar capas', onclick: act.close })),
    blendPicker(board, change),
    list);
  list.scrollTop = scroll;
}
