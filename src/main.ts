import { flood, grow, insideRings, ringsOf, toFill, type Ring } from './fill';
import { cellsInside } from './zone';
import { cellFor, clampSize, MAX_SIZE, MIN_SIZE, outlineFor, savedSize, saveSize } from './brush';
import { applyIconStyle } from './app-icon';
import { initShell, addColor, barColors, DEFAULT_COLORS, INK, MAX_COLORS, monoIcons, motionOn, markTourSeen, tourSeen, markNewsSeen, newsSeen, removeColor, replaceColor, saveBarColors, saveIconStyle, savedIconStyle, setMonoIcons } from './prefs';
import './styles.css';
import '@fontsource/outfit/latin-800.css';
import { getVersion } from '@tauri-apps/api/app';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { addActivity } from './activity';
import { Board, type CardData, type Item, type PixelData, type ShapeData, type Source, type StrokeData } from './board';
import { CARD_SIZE, cardInfo, cardSource, pictureOf, PLAY, videoSize, type CardItem } from './cards';
import { renderItems, toBlob } from './export';
import { copies, textOf } from './clipboard';
import { accepts, isPicture, kindOf } from './media';
import { closeModal, openList, openNote, openPlayer } from './modal';
import { pdfFromJpeg } from './pdf';
import { DRAG_TYPE, allThings, canvasIds, removeThings, type Thing } from './things';
import { FONT } from './draw-shapes';
import { fontCss, familyCss, savedText, saveText, type TextStyle } from './text-style';
import { setupTextPanel } from './text-options';
import { brushCells, linePixels, stamp, type Cell } from './pixels';
import { renderShelf } from './screens/shelf';
import { renderLayers } from './layers';
import { bindableAt, isLine, makeBox, release, reroute, snap45, type Shape } from './shapes';
import { setupBrowser, type Capture } from './browser';
import { startTour } from './tour';
import { showNews } from './news';
import { CHANGES } from './changelog';
import { panBy, screenToWorld, zoomAt, type Camera, type Point, worldToScreen } from './camera';
import { masonry } from './layout';
import { el, editName } from './dom';
import { addEntry, emptyLibrary, emptyTrash, entryKey, removeNote, restoreItem, trashCanvas, savePalette, saveNote, upgrade, type Entry, type Library, type Note } from './library';
import { closeMenu, showMenu, type Command } from './menu';
import { createRenderer, drawPixels, drawShape, drawStroke, setSelectionColor } from './render';
import { renderDetails, step, type DetailsState } from './screens/details';
import { renderTrash } from './screens/trash';
import { dropTarget, homeState, renderHome } from './screens/home';
import { applyTheme, autoTheme, savedTheme, setAutoTheme, systemTheme, THEMES } from './theme';
import { KEYS_TYPE, libraryState, renderLibrary } from './screens/library';
import { draggedCapture } from './drop';
import { setupSearch } from './searchbox';
import { boundsOf, hit, itemsIn, scaleItem, translate, type Rect } from './select';
import { aim, blankTile, DENSITY, TILE, canvasOf, ensure, forget, isBlank, keep, onRasterLoad, tileBox, tilesIn, type RasterItem } from './raster';
import { closeTab, deleteCanvas, duplicateCanvas, newSession, newTab, openCanvas, renameTab, reopenTab, type Session } from './session';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { relaunch } from '@tauri-apps/plugin-process';
import { askNewLocation, copyText, folderPath, libraryPath, openFolder, openLibrary } from './library-folder';
import { desktop, keepImage, readDoc, readImage, saveExport, setAside, showInFolder, trashDoc, restoreDoc, purgeDoc, writeDoc, sourceKey } from './store';
import { fullUrl, withOriginal } from './thumbs';
import { canRemoveBackground, removeBackground } from './background';
import { createUpdates, type Updates } from './updates';
import { tauriSource } from './tauri-updates';
import { hex, inkOn } from './color';
import { keepColor, renderColors } from './colors-panel';
import { paintAll, ringsPath, paintFill, paintItem } from './paint';
import { renderNotes } from './screens/notes-panel';
import { palette as paletteOf } from './palette';
import { contains, corners, resizeFromCorner, rotateHandle, rotationTo } from './transform';
import { defaultProfile, readProfile, saveProfile, WELCOME, type Profile } from './profile';
import { openWelcome } from './welcome';
import { setupRoom } from './room/ui';
import { bootScreen } from './waiting';

type ImageItem = Extract<Item, { kind: 'image' }>;
type BoxItem = ImageItem | Shape | CardItem;
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const all = <T extends HTMLElement>(q: string) => [...document.querySelectorAll<T>(q)];
const stage = $('#stage');
if (desktop) {
  document.body.classList.add('desktop');
  if (navigator.userAgent.includes('Macintosh')) document.body.classList.add('mac');
  // Platform, Lite and the material behind the window (Mica, glass or blur); a failure leaves the window opaque.
  initShell(await invoke<{ platform: string; lite: boolean; effect: string }>('shell_state').catch(() => undefined));
} else initShell();
const bootDone = bootScreen();
const view = await createRenderer(stage);

let session: Session = newSession();
let library: Library = emptyLibrary();
const boards = new Map<string, Board>();
let board = new Board();
let camera: Camera = { x: 0, y: 0, zoom: 1 };
type Tool = 'move' | 'zone' | 'soft' | 'side' | 'bucket' | 'pen' | 'pixel' | 'erase' | 'pick' | ShapeData['shape'];
let tool: Tool = 'pen';
const SHAPES: Tool[] = ['rect', 'ellipse', 'diamond', 'arrow', 'line'];
let highlight: string | undefined; // what an arrow end would stick to
let typing: { id?: string; data?: ShapeData } | null = null;
/** Shows or hides the text options as the tool and selection change; set once the panel exists. */
let syncText: () => void = () => {};
let color = barColors().find(c => c !== INK) ?? '#fedd00';
let size = savedSize();
let space = false;
let selected = new Set<string>();
let pointer: Point = { x: 300, y: 300 };
type Screen = 'canvas' | 'home' | 'library' | 'details' | 'trash';
let screen: Screen = 'canvas';
let actionStart = 0;
type Action =
  | { type: 'draw'; stroke: StrokeData; toPixels: boolean }
  | { type: 'pan'; last: Point }
  | { type: 'move'; from: Item[]; start: Point; started: boolean }
  | { type: 'scale'; from: Item[]; anchor: Point; reach: number; started: boolean }
  | { type: 'marquee'; rect: Rect; keep: string[] }
  | { type: 'resize'; from: BoxItem; corner: number; started: boolean }
  | { type: 'end'; from: Shape; which: 0 | 1; started: boolean }
  | { type: 'paint'; data: PixelData; last: Cell; seen: Set<string> }
  | { type: 'shape'; data: ShapeData; start: Point }
  | { type: 'write'; data?: ShapeData; id?: string }
  | { type: 'rotate'; from: ImageItem; started: boolean }
  | { type: 'erase' }
  | { type: 'zone'; points: [number, number][] };
/** While on, the brushes only paint inside it. */
let zone: Ring[] | null = null;
let action: Action | null = null;
let activePointer: number | null = null;

function notice(text: string, action?: { label: string; run: () => void }, stays = false) {
  const box = $('#notice');
  box.textContent = text;
  if (action) {
    const button = el('button', { textContent: action.label });
    button.onclick = () => { box.hidden = true; action.run(); };
    box.append(button);
  }
  box.hidden = !text;
  const shown = box.textContent;
  if (text && !stays) setTimeout(() => { if (box.textContent === shown) box.hidden = true; }, action ? 12000 : 6000);
}

// ---- saving ----
const written = new Map<string, string>(); // document name -> last text on disk
let saveTimer: number | undefined;

async function flush() {
  clearTimeout(saveTimer);
  const docs: [string, string][] = [...boards].map(([id, b]) => [id, b.serialize()]);
  for (const [id, text] of docs) {
    const before = written.get(id);
    if (before === text || (before === undefined && !boards.get(id)!.items.length)) continue;
    const tab = [...session.tabs, ...session.closed].find(t => t.id === id);
    if (tab) tab.updated = Date.now();
  }
  docs.push(['sesion', JSON.stringify(session)], ['biblioteca', JSON.stringify(library)]);
  let saved = true;
  for (const [name, text] of docs) {
    if (written.get(name) === text) continue;
    try { await writeDoc(name, text); written.set(name, text); }
    catch (error) { saved = false; notice(`No se pudo guardar: ${error}`); }
  }
  return saved;
}
let ready = false;
/** Trash items already taken off the canvases. Sending a file to the trash removes it from every canvas. */
const scrubbed = new Set<string>();
async function scrubCanvases() {
  const fresh = library.trash.filter(t => !scrubbed.has(t.id));
  if (!fresh.length) return;
  for (const t of fresh) scrubbed.add(t.id);
  // A picture filed in two folders is still in the library after one of them lets go of it.
  const kept = new Set(library.entries.map(e => entryKey(e.source)));
  const files = new Set(fresh.flatMap(t => (t.kind === 'entry' && !kept.has(entryKey(t.entry.source)) ? [entryKey(t.entry.source)] : [])));
  const notes = new Set(fresh.flatMap(t => (t.kind === 'note' ? [t.note.id] : [])));
  if (!files.size && !notes.size) return;
  for (const tab of [...session.tabs, ...session.closed]) {
    const target = await openBoard(tab.id);
    const gone = target.items.filter(i => (i.kind === 'image' && files.has(sourceKey(i.source)))
      || (i.kind === 'card' && (i.card === 'note' ? notes.has(i.ref) : files.has(i.ref)))).map(i => i.id);
    if (gone.length) target.remove(gone);
  }
  refresh();
  scheduleSave();
}

function scheduleSave() {
  if (!ready) return;
  void scrubCanvases();
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void flush(), 400);
}

// ---- drawing the screen ----
const look = { mono: (i: Item) => board.isMono(i), card: (i: CardItem) => cardInfo(i, library), source: (i: CardItem) => cardSource(i, library) };
function refresh() {
  view.setCamera(camera);
  view.sync(board.visible(), selected, action?.type === 'marquee' ? action.rect : null, { highlight, editing: typing?.id, layers: board.layers, active: board.active }, look);
  if (typing) placeLabel();
  syncText();
  stage.style.backgroundPosition = `${camera.x}px ${camera.y}px`;
  stage.style.backgroundSize = `${24 * camera.zoom}px ${24 * camera.zoom}px`;
  $('#zoom').textContent = `${Math.round(camera.zoom * 100)}%`;
  $('#hint').hidden = board.items.length > 0;
  const tab = session.tabs.find(t => t.id === session.active);
  if (tab) tab.camera = camera;
  // The list only changes when the drawing does, not while the view moves.
  if (!action) drawLayers();
  room?.place();
  scheduleSave();
}

function loadTextures(b: Board) {
  for (const item of b.items) {
    const source = pictureOf(item, library);
    if (source) view.load(source).catch(() => view.markMissing(source)).finally(refresh);
  }
}

async function openBoard(id: string): Promise<Board> {
  const known = boards.get(id);
  if (known) return known;
  const next = new Board();
  const text = await readDoc(id);
  if (text) {
    try { next.load(text); written.set(id, next.serialize()); }
    catch { notice(`Ese canvas estaba danado. Quedo aparte en: ${await setAside(id)}`); }
  }
  // Two quick switches can race: keep whichever board arrived first.
  if (!boards.has(id)) boards.set(id, next);
  return boards.get(id)!;
}

async function showTab() {
  const id = session.active;
  drawTabs();
  const next = await openBoard(id);
  if (id !== session.active) return;
  action = null;
  activePointer = null;
  view.clearLive();
  board = next;
  selected = new Set();
  setZone(null);
  camera = session.tabs.find(t => t.id === id)?.camera ?? { x: 0, y: 0, zoom: 1 };
  loadTextures(board);
  refresh();
}

function setSession(next: Session) {
  const changed = next.active !== session.active;
  session = next;
  if (changed) void showTab();
  else { drawTabs(); scheduleSave(); }
  if (session.idle && screen === 'canvas') setScreen('home');
}
/** Switches to a canvas, leaving whatever screen is showing. */
function goCanvas(next: Session) {
  setSession(next);
  setScreen('canvas');
}

/** Lets a tab fade out before it goes, unless animations are off. */
function leave(from: HTMLElement, run: () => void) {
  const tab = from.closest('.tab');
  if (!tab || !motionOn()) return run();
  tab.classList.add('leaving');
  setTimeout(run, 120);
}
let springTab: number | undefined;
function drawTabs() {
  $('#tabs').replaceChildren(...(session.idle ? [] : session.tabs).map(tab => {
    const name = el('span', { className: 'name', textContent: tab.name, title: 'Doble clic para renombrar' });
    const close = el('button', { textContent: '✕', 'aria-label': `Cerrar ${tab.name}` });
    close.onclick = e => { e.stopPropagation(); leave(close, () => { setSession(closeTab(session, tab.id)); redraw(); }); };
    const node = el('div', { className: 'tab', role: 'tab', 'aria-selected': tab.id === session.active && screen === 'canvas' }, name, close);
    node.onclick = () => { if (tab.id !== session.active || screen !== 'canvas') goCanvas({ ...session, active: tab.id }); };
    dropTarget(node, keys => void sendThings(keys, tab.id));
    node.addEventListener('dragenter', e => {
      if (!e.dataTransfer?.types.includes(DRAG_TYPE) || node.contains(e.relatedTarget as Node | null)) return;
      clearTimeout(springTab);
      springTab = window.setTimeout(() => goCanvas({ ...session, active: tab.id }), 600);
    });
    node.addEventListener('dragleave', e => { if (!node.contains(e.relatedTarget as Node | null)) clearTimeout(springTab); });
    node.addEventListener('drop', () => clearTimeout(springTab));
    node.onauxclick = e => { if (e.button === 1) { setSession(closeTab(session, tab.id)); redraw(); } };
    name.ondblclick = () => editName(name, tab.name, value => { setSession(value === null ? session : renameTab(session, tab.id, value)); drawTabs(); redraw(); });
    return node;
  }));
}

// ---- pointer ----
/** Pointer position relative to the canvas, not the window. */
function local(e: { clientX: number; clientY: number }): Point {
  const r = stage.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
const point = (e: PointerEvent): [number, number, number] => {
  const w = screenToWorld(camera, local(e));
  return [w.x, w.y, e.pointerType === 'pen' ? e.pressure : 0.5];
};
const chosen = () => board.touchable().filter(i => selected.has(i.id));
const images = () => chosen().filter((i): i is ImageItem => i.kind === 'image');

/** Which handle of the current selection is under a world point. */
function handleAt(world: Point): Action | null {
  const items = chosen();
  if (!items.length) return null;
  const reach = 11 / camera.zoom;
  const near = (p: Point) => Math.hypot(p.x - world.x, p.y - world.y) <= reach;
  const one = items.length === 1 ? items[0] : null;
  if (one && isLine(one)) {
    if (near({ x: one.x + one.w, y: one.y + one.h })) return { type: 'end', from: one, which: 1, started: false };
    return near({ x: one.x, y: one.y }) ? { type: 'end', from: one, which: 0, started: false } : null;
  }
  if (one && (one.kind === 'image' || one.kind === 'shape' || one.kind === 'card')) {
    const img = one;
    if (img.kind === 'image' && near(rotateHandle(img, 28 / camera.zoom))) return { type: 'rotate', from: img, started: false };
    const corner = corners(img).findIndex(near);
    return corner < 0 ? null : { type: 'resize', from: img, corner, started: false };
  }
  // Several things: scale them together from the opposite corner.
  const points = corners(boundsOf(items)!);
  const corner = points.findIndex(near);
  if (corner < 0) return null;
  const anchor = points[(corner + 2) % 4];
  return { type: 'scale', from: items, anchor, reach: Math.hypot(points[corner].x - anchor.x, points[corner].y - anchor.y), started: false };
}

stage.addEventListener('pointerdown', e => {
  closeMenu(menu);
  (document.activeElement as HTMLElement | null)?.blur();
  actionStart = performance.now();
  if (activePointer !== null || e.button === 2) return;
  activePointer = e.pointerId;
  stage.setPointerCapture(e.pointerId);
  const screen = local(e);
  const world = screenToWorld(camera, screen);
  // Stylus eraser end reports button 5.
  const current = e.button === 5 ? 'erase' : tool;
  if (e.button === 1 || space) action = { type: 'pan', last: screen };
  else if (e.button !== 0 && e.button !== 5) action = null;
  else if (current === 'pen' || current === 'soft' || current === 'side') {
    // The soft brushes are wider than the pencil at the same setting, or their shading would not show.
    const nib = current === 'pen' ? undefined : current;
    layerForMode();
    action = { type: 'draw', toPixels: !!board.layers.find(l => l.id === board.active)?.raster, stroke: { color, size: (size * (nib ? 3 : 1)) / camera.zoom, pressure: e.pointerType === 'pen', points: [point(e)], nib, clip: zone ?? undefined } };
    showStroke(action.stroke);
    $('#hint').hidden = true;
  } else if (current === 'pixel') {
    const cell = cellFor(size);
    const at: Cell = [Math.floor(world.x / cell), Math.floor(world.y / cell)];
    const cells = inZone(stamp(at, brushCells(e.pointerType === 'pen', e.pressure)), cell);
    action = { type: 'paint', data: { color, x: 0, y: 0, cell, cells }, last: at, seen: new Set(cells.map(String)) };
    drawPixels(view.live, action.data);
    $('#hint').hidden = true;
  } else if (current === 'zone') {
    action = { type: 'zone', points: [[world.x, world.y]] };
  } else if (current === 'bucket') {
    action = null;
    void pour(world);
  } else if (current === 'pick') {
    action = null;
    void sample(world);
  } else if (current === 'text') {
    // The box opens on release, so the click does not steal its focus.
    const item = hit(board.touchable(), world, 6 / camera.zoom);
    action = item?.kind === 'shape' ? { type: 'write', id: item.id } : { type: 'write', data: newShape('text', world) };
  } else if (current !== 'erase' && current !== 'move') {
    const data = newShape(current, world);
    if (current === 'arrow') data.from = bindableAt(board.touchable(), world)?.id;
    action = { type: 'shape', data, start: world };
    $('#hint').hidden = true;
  } else if (current === 'erase') {
    action = { type: 'erase' };
    eraseFrom = null; erased = false;
    erase(world);
    refresh();
  } else {
    action = handleAt(world);
    if (action) return;
    const item = hit(board.touchable(), world, 6 / camera.zoom);
    if (!item) {
      // Empty space: draw a box. Shift adds to what is already selected.
      const keep = e.shiftKey ? [...selected] : [];
      selected = new Set(keep);
      action = { type: 'marquee', rect: { x: world.x, y: world.y, w: 0, h: 0 }, keep };
    } else if (e.shiftKey) {
      if (!selected.delete(item.id)) selected.add(item.id);
    } else {
      if (!selected.has(item.id)) selected = new Set([item.id]);
      action = { type: 'move', from: release(chosen(), selected), start: world, started: false };
    }
    refresh();
  }
});

stage.addEventListener('pointerleave', () => room.pointer(null));
stage.addEventListener('pointermove', e => {
  pointer = local(e);
  room.pointer(screenToWorld(camera, pointer));
  if (e.pointerType === 'pen') $('#pen').textContent = e.pressure > 0 ? `Lapiz ${Math.round(e.pressure * 100)}%` : 'Lapiz detectado';
  if (!action || e.pointerId !== activePointer) return;
  if (action.type === 'draw') {
    for (const c of e.getCoalescedEvents?.() ?? [e]) action.stroke.points.push(point(c));
    showStroke(action.stroke);
    return;
  }
  const world = screenToWorld(camera, pointer);
  if (action.type === 'write') return;
  if (action.type === 'paint') {
    const at: Cell = [Math.floor(world.x / action.data.cell), Math.floor(world.y / action.data.cell)];
    // Pressing harder with a stylus leaves a wider mark, as with the vector pencil.
    const width = brushCells(e.pointerType === 'pen', e.pressure);
    for (const step of linePixels(action.last, at)) for (const c of inZone(stamp(step, width), action.data.cell)) if (!action.seen.has(String(c))) { action.seen.add(String(c)); action.data.cells.push(c); }
    action.last = at;
    drawPixels(view.live, action.data);
    return;
  }
  if (action.type === 'shape') {
    const { data, start } = action;
    if (data.shape === 'line' || data.shape === 'arrow') {
      const end = e.shiftKey ? snap45(start, world) : world;
      const target = data.shape === 'arrow' ? bindableAt(board.touchable(), end) : undefined;
      data.to = target && target.id !== data.from ? target.id : undefined;
      Object.assign(data, { x: start.x, y: start.y, w: end.x - start.x, h: end.y - start.y });
      highlight = data.to;
    } else Object.assign(data, makeBox(start, world, e.shiftKey));
    // Shown as it will end up, stuck to what it touches.
    const shown = reroute([...board.items, { kind: 'shape', id: 'live', ...data }]);
    drawShape(view.live, shown[shown.length - 1] as Shape);
    refresh();
    return;
  }
  if (action.type === 'pan') {
    camera = panBy(camera, pointer.x - action.last.x, pointer.y - action.last.y);
    action.last = pointer;
  } else if (action.type === 'erase') erase(world);
  else if (action.type === 'zone') {
    action.points.push([world.x, world.y]);
    view.zone([action.points]);
  }
  else if (action.type === 'marquee') {
    action.rect.w = world.x - action.rect.x;
    action.rect.h = world.y - action.rect.y;
    selected = new Set([...action.keep, ...itemsIn(board.touchable(), action.rect)]);
  } else {
    // A click with a slight wobble is not a change.
    if (!action.started && action.type === 'move' && Math.hypot(world.x - action.start.x, world.y - action.start.y) * camera.zoom < 3) return;
    if (!action.started) { board.checkpoint(); action.started = true; }
    if (action.type === 'move') {
      const dx = world.x - action.start.x, dy = world.y - action.start.y;
      board.patch(action.from.map(i => translate(i, dx, dy)));
    } else if (action.type === 'scale') {
      const { anchor, reach } = action;
      const k = Math.max(16 / (reach || 1), Math.hypot(world.x - anchor.x, world.y - anchor.y) / (reach || 1));
      board.patch(release(action.from, selected).map(i => scaleItem(i, anchor, k)));
    } else if (action.type === 'end') {
      const line = action.from, a = { x: line.x, y: line.y }, b = { x: line.x + line.w, y: line.y + line.h };
      const still = action.which ? a : b;
      const moved = e.shiftKey ? snap45(still, world) : world;
      const [start, end] = action.which ? [still, moved] : [moved, still];
      let target = line.shape === 'arrow' ? bindableAt(board.touchable(), moved)?.id : undefined;
      if (target === (action.which ? line.from : line.to)) target = undefined;
      highlight = target;
      board.update(line.id, { x: start.x, y: start.y, w: end.x - start.x, h: end.y - start.y, [action.which ? 'to' : 'from']: target });
    } else if (action.type === 'rotate') board.update(action.from.id, { rot: rotationTo(action.from, world, e.shiftKey) });
    else {
      // Proportions are kept; Shift stretches freely.
      const { x, y, w, h } = resizeFromCorner(action.from, action.corner, world, action.from.kind === 'image' || (action.from.kind === 'card' && action.from.card === 'video') ? !e.shiftKey : e.shiftKey);
      board.update(action.from.id, { x, y, w, h });
    }
  }
  refresh();
});

function finish(e: PointerEvent) {
  if (e.pointerId !== activePointer) return;
  // A click on a video's play button, without dragging, plays it.
  if (action?.type === 'move' && !action.started && e.type === 'pointerup' && !e.shiftKey) {
    const at = screenToWorld(camera, local(e)), item = hit(board.touchable(), at, 0);
    if (item?.kind === 'card' && item.card === 'video'
      && Math.hypot(at.x - item.x - item.w / 2, at.y - item.y - item.h / 2) <= PLAY * item.w / CARD_SIZE.video[0]) openCard(item);
  }
  if (action?.type === 'draw') {
    if (action.toPixels) {
      const mark: Item = { kind: 'stroke', id: 'live', ...action.stroke };
      void paintTiles(board.active, boundsOf([mark])!, g => paintItem(g, mark, NO_ENV)).then(() => { view.clearLive(); refresh(); });
    }
    else { board.addStroke(action.stroke); view.clearLive(); }
  }
  if (action?.type === 'erase') commitErase();
  if (action?.type === 'paint') { if (action.data.cells.length) board.addPixels(action.data); view.clearLive(); }
  if (action?.type === 'zone') void closeZone(action.points);
  if (action?.type === 'shape') finishShape(action.data, action.start);
  if (action?.type === 'write' && e.type === 'pointerup') { const w = action; setTool('move'); writeLabel(w.id, w.data); }
  highlight = undefined;
  // Where the time goes decides what the thumbnail shows. Panning does not count.
  if (action && action.type !== 'pan' && action.type !== 'marquee' && action.type !== 'zone' && !(action.type === 'move' && !action.started)) {
    const spent = Math.min(60000, Math.max(500, performance.now() - actionStart));
    board.activity = addActivity(board.activity, screenToWorld(camera, local(e)), Math.round(spent));
  }
  action = null;
  activePointer = null;
  refresh();
}
stage.addEventListener('pointerup', finish);
stage.addEventListener('pointercancel', finish);
/* Touchpad: two fingers slide the canvas, pinching (Ctrl+wheel) zooms around the fingers,
   and Safari-style gestures work too. A mouse wheel, which moves in big steps, still zooms. */
const wheelIsMouse = (e: WheelEvent) => e.deltaMode !== 0 || (Math.abs(e.deltaY) >= 50 && e.deltaX === 0 && Number.isInteger(e.deltaY));
stage.addEventListener('wheel', e => {
  e.preventDefault();
  closeMenu(menu);
  if (e.ctrlKey) camera = zoomAt(camera, Math.exp(-e.deltaY * 0.01), local(e));
  else if (wheelIsMouse(e) && !e.shiftKey) camera = zoomAt(camera, Math.exp(-e.deltaY * 0.0015), local(e));
  else camera = panBy(camera, -(e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX), e.shiftKey && !e.deltaX ? 0 : -e.deltaY);
  refresh();
}, { passive: false });
let pinchFrom = 1;
stage.addEventListener('gesturestart', e => { e.preventDefault(); pinchFrom = camera.zoom; });
stage.addEventListener('gesturechange', e => {
  e.preventDefault();
  const g = e as unknown as { scale: number; clientX: number; clientY: number };
  camera = zoomAt(camera, (pinchFrom * g.scale) / camera.zoom, local(g as unknown as MouseEvent));
  refresh();
});

// ---- color ----
const colorsPanel = $('#colors');
let beforePick: Tool = 'pen';

/* The colors at hand in the bottom bar: yours to add, change and remove. */
let dots = barColors();
let editing: number | null = null; // the dot that follows what is chosen in the colors window
const inkColor = () => (theme.dark ? '#f4f1f6' : '#24123a');
const dotColor = (c: string) => (c === INK ? inkColor() : c);
const keepDots = (next: string[]) => { dots = next; saveBarColors(dots); drawDots(); };

function editDot(at: number) {
  useColor(dotColor(dots[at]));
  editing = at;
  colorsPanel.hidden = false;
  drawColors();
  drawDots();
  notice('Lo que elijas en la ventana de colores queda en ese punto.');
}

function drawDots() {
  const host = $('#dots');
  host.replaceChildren(...dots.map((entry, at) => {
    const value = dotColor(entry);
    const dot = el('button', { className: editing === at ? 'dot editing' : 'dot', title: 'Clic derecho: cambiar o quitar', 'aria-label': `Color ${value}`, 'aria-pressed': color === value });
    dot.dataset.color = value;
    dot.style.setProperty('--c', value);
    dot.onclick = () => { editing = null; useColor(value); drawColors(); drawDots(); };
    dot.ondblclick = () => editDot(at);
    dot.oncontextmenu = e => {
      e.preventDefault();
      showMenu(menu, e.clientX, e.clientY, [
        { label: 'Cambiar este color', run: () => editDot(at) },
        { label: 'Poner aquí el color actual', run: () => keepDots(replaceColor(dots, at, color)) },
        { label: 'Quitar', danger: true, disabled: dots.length < 2, run: () => { editing = null; keepDots(removeColor(dots, at)); } },
        null,
        { label: 'Volver a los originales', run: () => { editing = null; keepDots([...DEFAULT_COLORS]); } },
      ]);
    };
    return dot;
  }));
  if (dots.length < MAX_COLORS) {
    const add = el('button', { className: 'add-dot', title: 'Guardar un color en la barra', 'aria-label': 'Agregar color', textContent: '+' });
    add.onclick = () => {
      const next = addColor(dots, color);
      if (next !== dots) { keepDots(next); return; }
      colorsPanel.hidden = false;
      drawColors();
      notice('Elige otro color y toca + para guardarlo');
    };
    host.append(add);
  }
}

function showColor(next: string) {
  color = next;
  $<HTMLElement>('#open-colors').style.setProperty('--c', next);
}
function useColor(next: string) {
  showColor(next);
  if (editing !== null && !colorsPanel.hidden) { dots = replaceColor(dots, editing, next); saveBarColors(dots); drawDots(); }
  all('[data-color]').forEach(o => o.setAttribute('aria-pressed', String(o.dataset.color === next)));
  const paintable = chosen().filter(i => i.kind !== 'image' && i.kind !== 'card');
  // With something selected the color applies to it; otherwise it is for drawing next.
  const live = typing ? typed() : undefined;
  if (live) {
    if (typing!.id) board.update(typing!.id, { color: next }); else typing!.data!.color = next;
    refresh();
  }
  if (paintable.length) { board.checkpoint(); board.patch(paintable.map(i => ({ ...i, color: next }))); refresh(); }
  else if (live || tool === 'text') { /* the colour is for the text, not for a new pen */ }
  else if (tool === 'move' || tool === 'erase') setTool('pen');
}

const showStroke = (stroke: StrokeData) => (stroke.nib ? view.wet(stroke) : drawStroke(view.live, stroke));

const inZone = (cells: Cell[], size: number) => (zone ? cellsInside(cells, size, zone) : cells);
/** Where the eraser was last, and whether this drag has already made its undo step. */
let eraseFrom: Point | null = null, erased = false;
const erase = (at: Point) => {
  const radius = 10 / camera.zoom, from = eraseFrom ?? at;
  // A quick drag jumps far between two events: walk it, or it would leave gaps.
  const steps = Math.max(1, Math.ceil(Math.hypot(at.x - from.x, at.y - from.y) / (radius * 0.6)));
  for (let k = 1; k <= steps; k++) {
    const q = { x: from.x + ((at.x - from.x) * k) / steps, y: from.y + ((at.y - from.y) * k) / steps };
    if (zone && !insideRings(zone, q.x, q.y)) continue;
    if (board.eraseAt(q, radius, !erased)) erased = true;
    eraseTiles(q, radius);
  }
  eraseFrom = at;
};

function setZone(next: Ring[] | null) {
  zone = next;
  view.zone(next);
  $('#zone-off').hidden = !next;
}
/** A drag draws the zone; a click takes the closed area it lands in, or drops the zone. */
async function closeZone(points: [number, number][]) {
  const spread = (axis: 0 | 1) => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));
  if (Math.max(spread(0), spread(1)) * camera.zoom >= 8) {
    if (points.length > 2) setZone([points]);
    return;
  }
  const [x, y] = points[0];
  if (zone) return setZone(null);
  const found = await areaAt({ x, y }, 0);
  if (found) setZone(found.rings);
}

/**
 * Pictures decoded at about the size they are shown at, kept for the next click: reading a file
 * (or fetching a link) and decoding a big photo each time is what made the bucket slow.
 */
const decoded = new Map<string, Promise<ImageBitmap | null>>();
function shown(i: Extract<Item, { kind: 'image' }>): Promise<ImageBitmap | null> {
  const width = Math.min(2048, 2 ** Math.ceil(Math.log2(Math.max(256, i.w * camera.zoom))));
  const key = `${sourceKey(i.source)}@${width}`;
  let found = decoded.get(key);
  if (!found) {
    found = readImage(i.source).then(blob => createImageBitmap(blob, { resizeWidth: width, resizeQuality: 'medium' })).catch(() => null);
    decoded.set(key, found);
    if (decoded.size > 24) {
      const oldest = decoded.keys().next().value!;
      void decoded.get(oldest)!.then(b => b?.close());
      decoded.delete(oldest);
    }
  }
  return found;
}

/** The area around a point, bounded by what is on screen (and by the zone). */
async function areaAt(world: Point, tuck: number) {
  const target = board;
  const paper = () => el('canvas', { width: stage.clientWidth, height: stage.clientHeight });
  const canvas = paper();
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const items = target.visible();
  const pictures = new Map<string, ImageBitmap>();
  // Only what is on screen matters, and at the size it is shown at.
  const corner = screenToWorld(camera, { x: 0, y: 0 });
  const onScreen = new Set(itemsIn(items, { x: corner.x, y: corner.y, w: stage.clientWidth / camera.zoom, h: stage.clientHeight / camera.zoom }));
  await Promise.all(items.map(async i => {
    if (i.kind !== 'image' || !onScreen.has(i.id)) return;
    const bitmap = await shown(i);
    if (bitmap) pictures.set(i.id, bitmap);
  }));
  g.setTransform(camera.zoom, 0, 0, camera.zoom, camera.x, camera.y);
  paintAll(g, items, { picture: i => pictures.get(i.id) ?? null, card: i => cardInfo(i, library), mono: i => target.isMono(i) }, i => target.layerOf(i));
  let allowed: Uint8ClampedArray | null = null;
  if (zone) {
    // Everything outside the zone is walled off, and nothing may spill past it.
    const inside = paper().getContext('2d', { willReadFrequently: true })!;
    inside.setTransform(camera.zoom, 0, 0, camera.zoom, camera.x, camera.y);
    ringsPath(inside, zone);
    inside.fill('evenodd');
    allowed = inside.getImageData(0, 0, canvas.width, canvas.height).data;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    const wall = paper().getContext('2d')!;
    wall.fillStyle = '#01fe02';
    wall.fillRect(0, 0, canvas.width, canvas.height);
    wall.globalCompositeOperation = 'destination-out';
    wall.drawImage(inside.canvas, 0, 0);
    g.drawImage(wall.canvas, 0, 0);
    g.restore();
  }
  const at = worldToScreen(camera, world);
  const found = flood(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, at.x, at.y);
  if (!found) return null;
  if (found.open) { notice('Esa zona está abierta. Cierra el contorno, o aleja la vista para que se vea entero.'); return null; }
  const mask = found.empty ? grow(found.mask, canvas.width, canvas.height, tuck) : found.mask;
  if (allowed) for (let i = 0; i < mask.length; i++) if (allowed[i * 4 + 3] < 128) mask[i] = 0;
  const rings = ringsOf(mask, canvas.width, canvas.height)
    .map(ring => ring.map(([x, y]): [number, number] => { const p = screenToWorld(camera, { x, y }); return [p.x, p.y]; }));
  return rings.length ? { rings, empty: found.empty } : null;
}


// ---- pixel layers ----
type Mode = 'vector' | 'pixel';
let mode: Mode = (() => { try { return localStorage.getItem('cardomen-mode') === 'pixel' ? 'pixel' : 'vector'; } catch { return 'vector'; } })();
const NO_ENV = { picture: () => null, card: () => { throw new Error('no cards here'); } };

function setMode(next: Mode) {
  mode = next;
  try { localStorage.setItem('cardomen-mode', next); } catch { /* it just is not remembered */ }
  all('#mode [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === next)));
  if (screen === 'canvas') { layerForMode(); refresh(); }
}
all('#mode [data-mode]').forEach(b => { b.onclick = () => setMode(b.dataset.mode as Mode); b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); });

/** Makes sure the active layer is of the kind in use: its own, the nearest one of that kind, or a new one. */
function layerForMode() {
  const wantPixels = mode === 'pixel';
  const active = board.layers.find(l => l.id === board.active);
  if (active && !!active.raster === wantPixels && !active.locked) return;
  const pick = [...board.layers].reverse().find(l => !!l.raster === wantPixels && !l.locked && !l.hidden);
  if (pick) board.active = pick.id;
  else board.addLayer(wantPixels ? `Píxeles ${board.layers.filter(l => l.raster).length + 1}` : undefined, wantPixels);
}

onRasterLoad(id => { view.invalidate(id); refresh(); });

/** Paints into the tiles a box touches, on a pixel layer. One undo step unless `fresh` is false. */
async function paintTiles(layerId: string, box: Rect, draw: (g: CanvasRenderingContext2D) => void, how: 'paint' | 'erase' = 'paint', fresh = true) {
  const target = board;
  const pad = 4;
  const changes: { id: string; tx: number; ty: number; data: string | null }[] = [];
  for (const [tx, ty] of tilesIn({ x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad })) {
    const have = target.items.find((i): i is RasterItem => i.kind === 'raster' && i.layer === layerId && i.tx === tx && i.ty === ty);
    if (have) await ensure(have);
    const canvas = (have && canvasOf(have)) || blankTile();
    const g = canvas.getContext('2d')!;
    g.save();
    aim(g, tx, ty);
    g.globalCompositeOperation = how === 'erase' ? 'destination-out' : 'source-over';
    draw(g);
    g.restore();
    const id = have?.id ?? crypto.randomUUID();
    const data = isBlank(canvas) ? null : canvas.toDataURL('image/png');
    if (data) keep(id, data, canvas); else forget(id);
    if (data || have) changes.push({ id, tx, ty, data });
  }
  if (changes.length) target.setTiles(layerId, changes, fresh);
}

/** The eraser, on every visible pixel layer. Tiles change on screen at once and are kept on release. */
const wiped = new Set<string>();
function eraseTiles(at: Point, radius: number) {
  for (const item of board.tiles()) {
    const box = tileBox(item.tx, item.ty);
    if (at.x + radius < box.x || at.x - radius > box.x + box.w || at.y + radius < box.y || at.y - radius > box.y + box.h) continue;
    const canvas = canvasOf(item);
    if (!canvas) continue;
    const g = canvas.getContext('2d')!;
    g.save();
    aim(g, item.tx, item.ty);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.arc(at.x, at.y, radius, 0, 7);
    g.fill();
    g.restore();
    wiped.add(item.id);
    view.touch(item.id);
  }
}
function commitErase() {
  if (!wiped.size) return;
  const byLayer = new Map<string, { id: string; tx: number; ty: number; data: string | null }[]>();
  for (const id of wiped) {
    const item = board.items.find((i): i is RasterItem => i.id === id && i.kind === 'raster');
    const canvas = item && canvasOf(item);
    if (!item || !canvas) continue;
    const data = isBlank(canvas) ? null : canvas.toDataURL('image/png');
    if (data) keep(id, data, canvas); else forget(id);
    const list = byLayer.get(item.layer ?? board.layers[0].id) ?? [];
    list.push({ id, tx: item.tx, ty: item.ty, data });
    byLayer.set(item.layer ?? board.layers[0].id, list);
  }
  wiped.clear();
  let fresh = !erased;
  for (const [layer, list] of byLayer) { board.setTiles(layer, list, fresh); fresh = false; }
}

/** Turns what a vector layer holds into paint. */
async function toPixels(layerId: string) {
  const target = board;
  const layer = target.layers.find(l => l.id === layerId);
  if (!layer || layer.raster) return notice('Esa capa ya es de píxeles');
  const items = target.itemsOf(layerId).filter(i => i.kind !== 'card');
  if (!items.length) { target.setLayer(layerId, { raster: true }); return refresh(); }
  const pictures = new Map<string, ImageBitmap>();
  for (const i of items) if (i.kind === 'image') {
    try { pictures.set(i.id, await createImageBitmap(await readImage(i.source))); } catch { /* left out */ }
  }
  const env = { picture: (i: { id: string }) => pictures.get(i.id) ?? null, card: NO_ENV.card, mono: () => false };
  target.checkpoint();
  const box = boundsOf(items)!;
  const tiles: Awaited<ReturnType<typeof tilesFor>> = await tilesFor(box, g => paintAll(g, items, env, () => layer));
  pictures.forEach(p => p.close());
  target.convertLayer(layerId, items.map(i => i.id), tiles);
  selected = new Set();
  refresh();
  notice('Capa convertida a píxeles', { label: 'Deshacer', run: undo });
}
/** Paints into fresh tiles and gives them back, without touching the drawing. */
async function tilesFor(box: Rect, draw: (g: CanvasRenderingContext2D) => void) {
  const out: { id: string; tx: number; ty: number; data: string }[] = [];
  for (const [tx, ty] of tilesIn({ x: box.x - 4, y: box.y - 4, w: box.w + 8, h: box.h + 8 })) {
    const canvas = blankTile();
    const g = canvas.getContext('2d')!;
    aim(g, tx, ty);
    draw(g);
    if (isBlank(canvas)) continue;
    const id = crypto.randomUUID(), data = canvas.toDataURL('image/png');
    keep(id, data, canvas);
    out.push({ id, tx, ty, data });
  }
  return out;
}

/** Takes the painted pixels inside the zone (or the whole layer) out as a picture that can be moved, turned and scaled. */
async function liftPixels() {
  const target = board;
  const layer = target.layers.find(l => l.id === target.active);
  if (!layer?.raster) return notice('Elige una capa de píxeles para levantar su pintura');
  const tiles = target.items.filter((i): i is RasterItem => i.kind === 'raster' && i.layer === layer.id);
  if (!tiles.length) return notice('Esa capa está vacía');
  await Promise.all(tiles.map(ensure));
  const rings = zone ?? (() => {
    const all = boundsOf(tiles)!;
    return [[[all.x, all.y], [all.x + all.w, all.y], [all.x + all.w, all.y + all.h], [all.x, all.y + all.h]] as [number, number][]];
  })();
  const flat = rings.flat();
  const x = Math.min(...flat.map(p => p[0])), y = Math.min(...flat.map(p => p[1]));
  const w = Math.max(...flat.map(p => p[0])) - x, h = Math.max(...flat.map(p => p[1])) - y;
  if (w < 1 || h < 1) return;
  const lifted = el('canvas', { width: Math.ceil(w * DENSITY), height: Math.ceil(h * DENSITY) });
  const g = lifted.getContext('2d')!;
  g.scale(DENSITY, DENSITY);
  g.translate(-x, -y);
  for (const t of tiles) { const c = canvasOf(t); if (c) g.drawImage(c, t.tx * TILE, t.ty * TILE, TILE, TILE); }
  g.globalCompositeOperation = 'destination-in';
  ringsPath(g, rings);
  g.fill('evenodd');
  if (isBlank(lifted)) return notice('No hay pintura dentro de la zona');
  const source = await keepImage(await toBlob(lifted, 'image/png'));
  await view.load(source);
  target.checkpoint();
  await paintTiles(layer.id, { x, y, w, h }, c => { ringsPath(c, rings); c.fill('evenodd'); }, 'erase', false);
  const item: Item = { kind: 'image', id: crypto.randomUUID(), layer: layer.id, source, x, y, w, h, float: true };
  target.putItems([item]);
  setZone(null);
  setTool('move');
  selected = new Set([item.id]);
  refresh();
  notice('Mueve, escala o gira (H voltea, R gira 90°). Enter para aplicar.');
}

/** Paints the lifted pictures back into their layer. */
async function applyFloating() {
  const target = board;
  const floats = target.items.filter((i): i is Extract<Item, { kind: 'image' }> => i.kind === 'image' && !!i.float);
  if (!floats.length) return;
  target.checkpoint();
  for (const item of floats) {
    const bitmap = await createImageBitmap(await readImage(item.source));
    const box = boundsOf([item])!;
    await paintTiles(item.layer ?? target.active, box, g => paintItem(g, item, { ...NO_ENV, picture: () => bitmap }), 'paint', false);
    bitmap.close();
  }
  target.discard(floats.map(i => i.id));
  selected = new Set();
  refresh();
}

/** The bucket: fills the area around the click. */
async function pour(world: Point) {
  layerForMode();
  const target = board;
  if (zone && !insideRings(zone, world.x, world.y)) return notice('Fuera de la zona. Pulsa Esc para quitarla.');
  const under = hit(target.touchable(), world, 0);
  // A fill clicked again only changes color.
  if (!zone && under?.kind === 'fill') { target.checkpoint(); target.patch([{ ...under, color }]); return refresh(); }
  // On empty paper the fill tucks a little under the lines around it.
  const found = await areaAt(world, 2);
  const fill = found && toFill(found.rings, color);
  if (!fill) return;
  if (target.layers.find(l => l.id === target.active)?.raster) await paintTiles(target.active, boundsOf([{ kind: 'fill', id: 'f', ...fill }])!, g => paintFill(g, fill, color));
  else target.addFill(fill, found.empty && !zone);
  $('#hint').hidden = true;
  refresh();
}

/** Reads the color seen at a point of the drawing. */
async function sample(world: Point) {
  const under = itemsIn(board.visible(), { x: world.x, y: world.y, w: 0, h: 0 });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 1, 1);
  const items = board.visible().filter(i => under.includes(i.id));
  const pictures = new Map<string, ImageBitmap>();
  for (const i of items) if (i.kind === 'image') {
    try { pictures.set(i.id, await createImageBitmap(await readImage(i.source))); } catch { /* painted as a box */ }
  }
  g.translate(0.5 - world.x, 0.5 - world.y);
  paintAll(g, items, { picture: i => pictures.get(i.id) ?? null, card: i => cardInfo(i, library), mono: i => board.isMono(i) }, i => board.layerOf(i));
  pictures.forEach(p => p.close());
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
  const found = hex(r, gr, b);
  const kept = keepColor(library, found);
  library = kept.library;
  scheduleSave();
  setTool(beforePick);
  selected = new Set();
  useColor(found);
  drawColors();
  notice(`${found.toUpperCase()} guardado en ${kept.name}`, { label: 'Copiar', run: () => void navigator.clipboard.writeText(found.toUpperCase()) });
}
const startPick = () => { if (tool !== 'pick') beforePick = tool === 'move' || tool === 'erase' ? 'pen' : tool; setTool('pick'); };

function drawColors() {
  if (colorsPanel.hidden) return;
  renderColors(colorsPanel, {
    library: () => library,
    change: next => { library = next; scheduleSave(); },
    color: () => color,
    preview: showColor,
    use: useColor,
    close: () => { colorsPanel.hidden = true; editing = null; drawDots(); },
    pick: startPick,
    place: colors => placeSwatches(colors, screenToWorld(camera, middle())),
  });
}
$('#open-colors').onclick = () => { colorsPanel.hidden = !colorsPanel.hidden; editing = null; drawColors(); drawDots(); };

/** The five main colors of the selected pictures, as squares and as a palette. */
async function extractColors() {
  const list = images();
  if (!list.length) return notice('Selecciona una imagen primero');
  const target = board;
  for (const image of list) {
    try {
      const colors = await withOriginal(image.source, img => {
        const small = el('canvas', { width: 96, height: 96 });
        const g = small.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(img, 0, 0, 96, 96);
        return paletteOf(g.getImageData(0, 0, 96, 96).data);
      });
      placeSwatches(colors, { x: image.x + image.w / 2, y: image.y + image.h + 64 }, target);
      const source = image.source;
      const name = library.entries.find(e => entryKey(e.source) === (source.kind === 'file' ? source.name : source.url))?.title || 'Colores';
      library = savePalette(library, { id: crypto.randomUUID(), name: name.replace(/\.[a-z0-9]+$/i, ''), colors, folder: library.selected });
    } catch { notice('No se pudieron leer los colores de esa imagen'); }
  }
  scheduleSave();
}

/** Leaves a cut-out copy beside each selected picture; the originals stay. */
async function cutBackground() {
  const list = images();
  if (!list.length) return notice('Selecciona una imagen primero');
  const target = board;
  let made = 0;
  for (const [n, image] of list.entries()) {
    const count = list.length > 1 ? ` ${n + 1} de ${list.length}` : '';
    notice(`Quitando el fondo${count}…`, undefined, true);
    try {
      const picture = await readImage(image.source);
      const { blob, device } = await removeBackground(picture, percent => notice(percent < 100 ? `Descargando el modelo de recorte: ${percent}% (solo la primera vez)` : `Quitando el fondo${count}…`, undefined, true));
      const source = await keepImage(blob);
      await view.load(source);
      target.addImage({ source, x: image.x + image.w + 24, y: image.y, w: image.w, h: image.h });
      library = addEntry(library, source, 'Sin fondo');
      made++;
      notice(device === 'gpu' ? 'Fondo quitado' : 'Fondo quitado (con el procesador)');
    } catch (error) { notice(`No se pudo quitar el fondo: ${error instanceof Error ? error.message : error}`); }
  }
  if (made) { refresh(); scheduleSave(); }
}

// ---- shapes and text ----
let textStyle: TextStyle = savedText();
const newShape = (shape: ShapeData['shape'], at: Point): ShapeData => ({
  shape, x: at.x, y: at.y, w: 0, h: 0, color, font: (shape === 'text' ? textStyle.size : 18) / camera.zoom,
  size: outlineFor(size) / camera.zoom,
  ...(shape === 'text' ? { family: textStyle.family || undefined, bold: textStyle.bold || undefined, italic: textStyle.italic || undefined, align: textStyle.align } : {}),
});

function finishShape(data: ShapeData, start: Point) {
  view.clearLive();
  const tiny = Math.hypot(data.w, data.h) * camera.zoom < 6;
  if (tiny) {
    if (data.shape === 'line' || data.shape === 'arrow') return;
    // A click drops a shape of a comfortable size.
    Object.assign(data, { x: start.x - 80 / camera.zoom, y: start.y - 45 / camera.zoom, w: 160 / camera.zoom, h: 90 / camera.zoom });
  }
  const added = board.addShape(data);
  setTool('move');
  selected = new Set([added.id]);
}

const label = $<HTMLTextAreaElement>('#label');
const typed = () => (typing?.id ? (board.items.find(i => i.id === typing!.id) as Shape | undefined) : typing?.data);

/** Size of the box that holds a free text. */
function measure(text: string, font: number, look: Partial<ShapeData> = {}) {
  const g = document.createElement('canvas').getContext('2d')!;
  g.font = fontCss({ font, family: look.family, bold: look.bold, italic: look.italic });
  const lines = text.split('\n');
  return { w: Math.max(...lines.map(l => g.measureText(l).width)) + 12, h: lines.length * font * 1.25 + 4 };
}

function placeLabel() {
  const s = typed();
  if (!s) return;
  const font = s.font * camera.zoom;
  const box = measure(label.value || ' ', font, s);
  label.style.left = `${camera.x + (s.x + s.w / 2) * camera.zoom}px`;
  label.style.top = `${camera.y + (s.y + s.h / 2) * camera.zoom}px`;
  label.style.width = `${Math.max(box.w, 40)}px`;
  label.style.height = `${box.h}px`;
  label.style.font = `${s.italic ? 'italic ' : ''}${s.bold ? '700 ' : '400 '}${font}px/1.25 ${familyCss(s.family)}`;
  label.style.textAlign = s.shape === 'text' ? s.align ?? 'center' : 'center';
  label.style.color = s.color;
}

/** Opens the text box on a shape, or for a new free text. */
function writeLabel(id?: string, data?: ShapeData) {
  if (!id) selected = new Set();
  typing = { id, data };
  label.value = typed()?.text ?? '';
  label.hidden = false;
  refresh();
  label.focus();
  label.select();
}

function commitLabel() {
  if (!typing) return;
  const { id, data } = typing, s = typed();
  typing = null;
  label.hidden = true;
  const text = label.value.trimEnd().slice(0, 2000);
  if (s) {
    // A free text grows around its middle to fit what it says.
    const fit = (from: ShapeData) => {
      if (from.shape !== 'text') return {};
      const box = measure(text, from.font, from);
      return { x: from.w ? from.x + from.w / 2 - box.w / 2 : from.x - box.w / 2, y: from.h ? from.y + from.h / 2 - box.h / 2 : from.y - box.h / 2, ...box };
    };
    if (data) { if (text.trim()) { const added = board.addShape({ ...data, ...fit(data), text }); if (data.shape === 'text') selected = new Set([added.id]); } }
    else if (!text.trim() && s.shape === 'text') board.remove(id!);
    else {
      if (text !== (s.text ?? '')) { board.checkpoint(); board.update(id!, { text: text || undefined, ...fit(s) }); }
      if (s.shape === 'text') selected = new Set([id!]);
    }
  }
  refresh();
}
label.onblur = e => { if (typing && textRoot.contains(e.relatedTarget as Node | null)) return; commitLabel(); };
label.oninput = placeLabel;
label.onkeydown = e => {
  e.stopPropagation();
  // Enter finishes; Shift+Enter starts another line.
  if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); label.blur(); }
};
stage.addEventListener('dblclick', e => {
  if (tool !== 'move') return;
  const at = screenToWorld(camera, local(e));
  const item = hit(board.touchable(), at, 6 / camera.zoom);
  if (item?.kind === 'shape') writeLabel(item.id);
  else if (item?.kind === 'card') openCard(item);
  else if (!item) writeLabel(undefined, newShape('text', at));
});


// ---- text panel ----
const textRoot = $('#text-options');
/** Free texts the choices apply to: the one being typed, or those selected. */
const textTargets = (): Shape[] => (typing ? [typed()].filter((s): s is Shape => !!s && s.shape === 'text')
  : board.items.filter((i): i is Shape => i.kind === 'shape' && i.shape === 'text' && selected.has(i.id)));
const textPanel = setupTextPanel(textRoot, {
  color: () => dotColor(textTargets()[0]?.color ?? color),
  pickColor: () => $('#open-colors').click(),
  done: () => { if (typing) label.focus(); },
  style: () => {
    const t = textTargets()[0];
    return t ? { family: t.family ?? '', size: Math.round(t.font * camera.zoom), bold: !!t.bold, italic: !!t.italic, align: t.align ?? 'center' } : textStyle;
  },
  apply: patch => {
    const targets = textTargets();
    if (!targets.length || tool === 'text') { textStyle = { ...textStyle, ...patch }; saveText(textStyle); }
    if (!targets.length) return textPanel.refresh();
    const look = {
      ...('family' in patch ? { family: patch.family || undefined } : {}),
      ...('bold' in patch ? { bold: patch.bold || undefined } : {}),
      ...('italic' in patch ? { italic: patch.italic || undefined } : {}),
      ...('align' in patch ? { align: patch.align } : {}),
      ...(patch.size ? { font: patch.size / camera.zoom } : {}),
    };
    if (!typing) board.checkpoint();
    for (const t of targets) {
      const next = { ...t, ...look };
      const box = measure(t.text ?? ' ', next.font, next);
      const fit = t.text ? { x: t.x + t.w / 2 - box.w / 2, y: t.y + t.h / 2 - box.h / 2, ...box } : {};
      if (typing && !typing.id) Object.assign(typing.data!, look); // a new text is not on the board yet
      else board.update(t.id, { ...look, ...fit });
    }
    if (typing) placeLabel();
    refresh();
    scheduleSave();
    textPanel.refresh();
  },
});
$('#text-tool').onclick = () => setTool(tool === 'text' ? 'move' : 'text');
// The options stay while the text tool is on or a text is selected or being typed.
syncText = () => {
  const want = tool === 'text' || textTargets().length > 0;
  if (want === !textRoot.hidden) return textPanel.refresh();
  textPanel.toggle(want);
};
// Choosing a colour must not close the text box that is open.
$('#bar').addEventListener('mousedown', e => { if (typing && (e.target as Element).closest('[data-color],#open-colors')) e.preventDefault(); });

// ---- layers ----
const layersPanel = $('#layers');
let layersOpen = false, layersDrawn = '';
function drawLayers(force = false) {
  if (!layersOpen) return;
  const signature = JSON.stringify([session.active, board.layers, board.active, board.layers.map(l => board.itemsOf(l.id).length), [...selected]]);
  if (!force && signature === layersDrawn) return;
  layersDrawn = signature;
  renderLayers(layersPanel, menu, {
    board: () => board,
    changed: () => { selected = new Set(chosen().map(i => i.id)); loadTextures(board); refresh(); },
    select: layerId => {
      const picked = board.layers.find(l => l.id === layerId);
      if (picked && (mode === 'pixel') !== !!picked.raster) { mode = picked.raster ? 'pixel' : 'vector'; all('#mode [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode))); }
      // While moving things, picking a layer takes all of it, so it moves as one group.
      if (tool === 'move') selected = new Set(board.touchable().filter(i => board.layerOf(i).id === layerId).map(i => i.id));
      refresh();
    },
    selection: () => [...selected],
    flatten: layerId => void flatten(layerId),
    toPixels: layerId => void toPixels(layerId),
    miniature: layerId => void miniature(board.itemsOf(layerId)),
    drop: (keys, layerId) => {
      board.active = layerId;
      allThings(library, session).filter(t => keys.includes(t.key) && !t.tab).forEach((thing, n) => placeThing(thing, middle(), n * 32));
    },
    close: () => showLayers(false),
  });
}
function showLayers(on: boolean) {
  layersOpen = on;
  layersPanel.hidden = !on;
  $('#toggle-layers').setAttribute('aria-pressed', String(on));
  drawLayers(true);
}
$('#toggle-layers').onclick = () => showLayers(!layersOpen);

// ---- notes at hand ----
const notesPanel = $('#notes'), notesButton = $('#toggle-notes');
let notesOpen = false;
function drawNotes() {
  if (!notesOpen) return;
  renderNotes(notesPanel, {
    notes: () => library.notes,
    open: id => editNote(id),
    add: () => newNote(),
    remove: id => noteActions().remove(id),
    close: () => showNotes(false),
  });
}
function showNotes(on: boolean) {
  notesOpen = on;
  notesPanel.hidden = !on;
  notesButton.setAttribute('aria-pressed', String(on));
  drawNotes();
}
notesButton.onclick = () => showNotes(!notesOpen);
/** The round button sits right of the toolbar, or above its end when there is no room. */
function dockNotes() {
  const bar = $('#bar'), room = $('#work').clientWidth;
  if (!room) return;
  const end = bar.offsetLeft + bar.offsetWidth / 2;
  const beside = end + 8 + 46 <= room - 2;
  notesButton.style.left = `${beside ? end + 8 : room - 54}px`;
  notesButton.style.bottom = beside ? '12px' : `${bar.offsetHeight + 20}px`;
  notesPanel.style.bottom = `${parseFloat(notesButton.style.bottom) + 54}px`;
}
const docking = new ResizeObserver(dockNotes);
for (const id of ['#bar', '#work']) docking.observe($(id));

/** Turns what a layer holds into a single picture. Notes and players stay as they are. */
async function flatten(layerId: string) {
  const target = board;
  const layer = target.layers.find(l => l.id === layerId);
  if (!layer) return;
  if (layer.raster) return notice('Esa capa ya es de píxeles');
  const items = target.itemsOf(layerId).filter(i => i.kind !== 'card');
  if (!items.length) return notice('No hay nada que aplanar en esta capa');
  try {
    const made = await renderItems(items, library, { pad: 0, mono: () => !!layer.mono });
    if (!made) return;
    const source = await keepImage(await toBlob(made.canvas, 'image/png'));
    await view.load(source);
    const { x, y, w, h } = made.region;
    target.replace(items.map(i => i.id), { source, x, y, w, h }, layerId);
    selected = new Set();
    refresh();
    notice('Capa aplanada', { label: 'Deshacer', run: undo });
  } catch (error) { notice(`No se pudo aplanar: ${error}`); }
}
const groupSelection = () => { if (selected.size && !action) { board.group([...selected]); refresh(); } };

// ---- the library beside the canvas ----
const shelfPanel = $('#shelf');
let shelfOpen = false;
try { shelfOpen = localStorage.getItem('panel-biblioteca') === 'si'; } catch { /* storage unavailable */ }

function drawShelf() {
  if (!shelfOpen || screen !== 'canvas') return;
  renderShelf(shelfPanel, {
    library: () => library,
    select: folder => { library = { ...library, selected: folder }; drawShelf(); scheduleSave(); },
    send: entry => void sendToCanvas([entry]),
    close: () => showShelf(false),
    openNote: id => editNote(id),
    newNote: () => newNote(),
  });
}

function showShelf(on: boolean) {
  shelfOpen = on;
  try { localStorage.setItem('panel-biblioteca', on ? 'si' : 'no'); } catch { /* storage unavailable */ }
  shelfPanel.hidden = !on || screen !== 'canvas';
  $('#toggle-shelf').setAttribute('aria-pressed', String(on));
  drawShelf();
  // The canvas and the page view change size.
  dispatchEvent(new Event('resize'));
  requestAnimationFrame(refresh);
}
$('#toggle-shelf').onclick = () => showShelf(!shelfOpen);

// ---- adding images ----
function file(source: Source, title?: string, folder?: string) {
  library = addEntry(library, source, title, folder);
}

/** Files a pasted or dropped file without putting it on a canvas. */
async function addToFolder(files: File[], folder: string) {
  for (const f of files.filter(accepts)) {
    try { file(await keepImage(f), f.name, folder); }
    catch (error) { notice(`No se pudo agregar ${f.name}: ${error}`); }
  }
  redraw();
  drawShelf();
  scheduleSave();
}

/** Places an image centred on a canvas point, at most 480 wide or tall. */
async function place(source: Source, at: Point, offset = 0, target = board) {
  const { width, height } = await view.load(source);
  const scale = Math.min(1, 480 / Math.max(width, height));
  const w = width * scale, h = height * scale;
  const world = screenToWorld(camera, at);
  target.addImage({ source, x: world.x - w / 2 + offset, y: world.y - h / 2 + offset, w, h });
  target.activity = addActivity(target.activity, world, 1000);
  refresh();
}

/** Notes and files that are not pictures go on the canvas as cards. */
function placeCard(card: Pick<CardData, 'card' | 'ref' | 'title' | 'text'>, at: Point, offset = 0, target = board, size: readonly [number, number] = CARD_SIZE[card.card]) {
  const [w, h] = size;
  const world = screenToWorld(camera, at);
  target.addCard({ ...card, x: world.x - w / 2 + offset, y: world.y - h / 2 + offset, w, h });
  target.activity = addActivity(target.activity, world, 1000);
  refresh();
}
const noteCard = (n: Note) => ({ card: 'note' as const, ref: n.id, title: n.title, text: n.text });

/** Puts one library file on the canvas, as a picture or as a card. */
async function placeSource(source: Source, title: string, at: Point, offset = 0, target = board) {
  const kind = kindOf(source);
  if (kind === 'imagen' || kind === 'gif') return place(source, at, offset, target);
  // A video takes its frame's shape; one that cannot be read stays a text card.
  const still = kind === 'video' ? await view.load(source).catch(() => null) : null;
  placeCard({ card: kind, ref: source.kind === 'file' ? source.name : source.url, title }, at, offset, target, still ? videoSize(still.width, still.height) : undefined);
}

async function addFiles(files: File[], at: Point) {
  const target = board;
  let offset = 0;
  for (const f of files.filter(accepts)) {
    try {
      const source = await keepImage(f);
      file(source, f.name);
      await placeSource(source, f.name, at, offset, target);
      drawShelf();
      offset += 32;
    } catch (error) { notice(`No se pudo agregar ${f.name}: ${error}`); }
  }
}

type Sized = { source: Source; w: number; h: number };

/** Lays pictures out in columns below whatever already sits there. */
function placeColumns(loaded: Sized[], target: Board, origin: Point) {
  const bottom = Math.max(origin.y, ...target.items.map(i => (i.kind === 'image' && i.x >= origin.x - 240 ? i.y + i.h + 24 : origin.y)));
  const boxes = masonry(loaded, 240, Math.min(5, loaded.length || 1), 16);
  loaded.forEach(({ source }, i) => {
    const b = boxes[i];
    target.addImage({ source, x: origin.x + b.x, y: bottom + b.y, w: b.w, h: b.h });
  });
  if (loaded.length) target.activity = addActivity(target.activity, { x: origin.x + 240, y: bottom + 240 }, 1000 * loaded.length);
}

async function addCaptures(list: Capture[]) {
  // Fixed now: the person may switch tabs while these download.
  const target = board;
  const origin = screenToWorld(camera, { x: 40, y: 40 });
  const loaded: Sized[] = [];
  let failed = 0;
  for (const c of list) {
    let done = false;
    // Best quality first; keep the first link that loads.
    for (const url of c.urls) {
      const source: Source = { kind: 'link', url, page: c.page, title: c.title };
      try { const t = await view.load(source); loaded.push({ source, w: t.width, h: t.height }); done = true; break; }
      catch { /* try the next size */ }
    }
    if (!done) failed++;
  }
  placeColumns(loaded, target, origin);
  for (const { source } of loaded) file(source);
  refresh();
  drawShelf();
  if (failed) notice(`${failed} imagen(es) no se pudieron descargar`);
}

const browser = setupBrowser(list => void addCaptures(list), notice);
const openPage = (url: string) => { setScreen('canvas'); void browser.open(url); };

const middle = () => ({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 });

/** Puts things on a canvas (the active one, another, or a new one) and shows it. */
async function sendThings(keys: string[], canvas?: string | 'new') {
  if (canvas === 'new') setSession(newTab(session));
  else if (canvas) setSession(openCanvas(session, canvas));
  setScreen('canvas');
  await openBoard(session.active);
  await showTab();
  const target = board;
  const things = allThings(library, session).filter(t => keys.includes(t.key) && !t.tab);
  const loaded: Sized[] = [];
  const cards: Thing[] = [];
  for (const thing of things) {
    if (thing.entry && isPicture(thing.entry.source)) {
      try { const t = await view.load(thing.entry.source); loaded.push({ source: thing.entry.source, w: t.width, h: t.height }); }
      catch { notice('Una imagen ya no esta disponible'); }
    } else cards.push(thing);
  }
  if (loaded.length === 1) await place(loaded[0].source, middle(), 0, target);
  else if (loaded.length) placeColumns(loaded, target, screenToWorld(camera, { x: 40, y: 40 }));
  cards.forEach((thing, n) => placeThing(thing, middle(), n * 28, target));
  refresh();
}
const sendToCanvas = (entries: Entry[]) => sendThings(entries.map(e => `e:${entryKey(e.source)}`));

/** A note, file or palette at a point of the canvas. */
function placeThing(thing: Thing, at: Point, offset = 0, target = board) {
  if (thing.note) placeCard(noteCard(thing.note), at, offset, target);
  else if (thing.palette) placeSwatches(thing.palette.colors, screenToWorld(camera, { x: at.x + offset, y: at.y + offset }), target);
  else if (thing.entry) void placeSource(thing.entry.source, thing.entry.title, at, offset, target).catch(() => notice('Una imagen ya no esta disponible'));
}

/** Colors as squares with their code, centred on a world point. */
function placeSwatches(colors: string[], world: Point, target = board) {
  const side = 96, gap = 12;
  const left = world.x - (colors.length * (side + gap) - gap) / 2;
  colors.forEach((fill, n) => target.addShape({
    shape: 'rect', x: left + n * (side + gap), y: world.y - side / 2, w: side, h: side, fill, color: inkOn(fill), size: 1, font: 14, text: fill.toUpperCase(),
  }));
  refresh();
}

// ---- notes and players ----
const noteActions = () => ({
  save: (note: Pick<Note, 'id' | 'title' | 'text' | 'folder'>) => { library = saveNote(library, note); afterLibrary(); },
  remove: (id: string) => {
    library = removeNote(library, id);
    // Its cards on this canvas go with it.
    const cards = board.items.filter(i => i.kind === 'card' && i.card === 'note' && i.ref === id).map(i => i.id);
    if (cards.length) board.remove(cards);
    afterLibrary();
  },
});
function afterLibrary() {
  syncNoteCards(room.shared());
  if (screen === 'canvas') { refresh(); drawShelf(); drawNotes(); } else redraw();
  scheduleSave();
}

function editNote(id: string, fallback?: CardItem) {
  const note = library.notes.find(n => n.id === id)
    ?? { id, title: fallback?.title ?? '', text: fallback?.text ?? '', folder: library.selected };
  openNote(note, { ...noteActions(), place: screen === 'canvas' && fallback ? undefined : noteId => void sendThings([`n:${noteId}`]) });
}

/** A new note; with a point, its card is put there once it says something. */
function newNote(at?: Point) {
  const id = crypto.randomUUID(), target = board;
  const folder = (screen === 'home' && home.folder) || library.selected;
  let placed = false;
  openNote({ id, title: '', text: '', folder }, {
    ...noteActions(),
    save: note => {
      noteActions().save(note);
      if (at && !placed) { placed = true; setTool('move'); placeCard(noteCard(library.notes.find(n => n.id === id)!), at, 0, target); }
    },
  });
}

function openCard(item: CardItem) {
  if (item.card === 'note') return editNote(item.ref, item);
  openPlayer(item.title, item.card, fullUrl(cardSource(item, library)));
}

// ---- screens ----
const menu = $('#menu');
const shelf = libraryState();
const home = homeState();
let detailFrom: 'home' | 'library' = 'library';
const importInput = $<HTMLInputElement>('#import');
importInput.onchange = () => {
  const files = [...(importInput.files ?? [])];
  importInput.value = '';
  if (screen === 'canvas') void addFiles(files, middle());
  else void addToFolder(files, (screen === 'home' && home.folder) || (screen === 'library' && shelf.folder) || library.selected);
};
let detail: DetailsState = { key: '', keys: [] };
const getLibrary = () => library;
const setLibrary = (next: Library) => { library = next; };
const changeLibrary = (next: Library) => { library = next; redraw(); scheduleSave(); };

function showDetails(key: string, keys: string[]) {
  detailFrom = screen === 'home' ? 'home' : 'library';
  detail = { key, keys };
  setScreen('details');
}

function openThing(thing: Thing, keys: string[]) {
  if (thing.tab) return goCanvas(openCanvas(session, thing.tab.id));
  if (thing.note) return editNote(thing.note.id);
  if (thing.palette) return void sendThings([thing.key]);
  const kind = kindOf(thing.entry!.source);
  if (kind === 'video' || kind === 'audio' || kind === 'pdf') return openPlayer(thing.name, kind, fullUrl(thing.entry!.source));
  showDetails(entryKey(thing.entry!.source), keys.filter(k => k.startsWith('e:')).map(k => k.slice(2)));
}

async function removeThingsAndCanvases(keys: string[]) {
  library = removeThings(library, keys, home.folder);
  for (const id of canvasIds(keys)) await removeBoard(id);
  redraw();
  scheduleSave();
}

function renameThing(thing: Thing, name: string) {
  const n = name.trim().slice(0, 120);
  if (n && thing.tab) setSession(renameTab(session, thing.tab.id, n));
  else if (n && thing.note) library = saveNote(library, { ...thing.note, title: n });
  else if (n && thing.palette) library = savePalette(library, { ...thing.palette, name: n });
  else if (n && thing.entry) library = { ...library, entries: library.entries.map(e => (entryKey(e.source) === entryKey(thing.entry!.source) ? { ...e, title: n } : e)) };
  redraw();
  scheduleSave();
}

let theme = savedTheme();
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => { if (autoTheme()) useTheme(systemTheme()); });
/** Applies a theme to the page and the drawing. The ink color flips so it stays visible. */
function useTheme(next: typeof theme) {
  const was = inkColor();
  theme = next;
  applyTheme(theme);
  // The window frame (traffic lights, menus) follows the colors, or the system again when it is automatic.
  if (desktop) void import('@tauri-apps/api/window').then(m => m.getCurrentWindow().setTheme(autoTheme() ? null : theme.dark ? 'dark' : 'light')).catch(() => {});
  setSelectionColor(theme.text);
  if (color === was) useColor(inkColor());
  drawDots();
  if (screen === 'home') redraw();
}

/* Updates only exist in the installed app: a browser or a dev run has nothing to replace. */
const AUTO = 'actualizar-solo';
let version = '';
let announced = '';
const updates: Updates | null = desktop && !import.meta.env.DEV ? createUpdates(tauriSource, {
  auto: () => { try { return localStorage.getItem(AUTO) !== 'no'; } catch { return true; } },
  setAuto: on => { try { localStorage.setItem(AUTO, on ? 'si' : 'no'); } catch { /* storage unavailable */ } },
  before: async () => { if (!(await flush())) throw new Error('No se pudo guardar antes de instalar'); },
  changed: ({ status, next }) => {
    if (screen === 'home' && home.group === 'ajustes') redraw();
    const key = `${status} ${next}`;
    if (announced === key) return;
    if (status === 'ready') notice(`Cardomen ${next} esta listo`, { label: 'Reiniciar', run: () => void updates?.install() }, true);
    else if (status === 'available' && !updates?.auto()) notice(`Hay una version nueva: ${next}`, { label: 'Ver', run: openSettings }, true);
    else return;
    announced = key;
  },
}) : null;
/** A small always-on-top window with a snapshot of part of the canvas, to keep next to other apps. */
async function miniature(target: Item[]) {
  const box = boundsOf(target);
  if (!box) return;
  notice('Abriendo la vista en miniatura…');
  try {
    const pad = 8;
    const region = { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad };
    const near = new Set(itemsIn(board.visible(), region));
    const made = await renderItems(board.visible().filter(i => near.has(i.id)), library, { region, pad: 0, scale: 2, background: '#1b1a1e', mono: i => board.isMono(i), layerOf: i => board.layerOf(i) });
    if (!made) return;
    const blob = await toBlob(made.canvas, 'image/png');
    const ratio = region.w / region.h;
    const width = ratio >= 1 ? 380 : Math.round(380 * ratio) + 40, height = Math.min(520, Math.max(150, Math.round(width / ratio)));
    if (desktop) {
      const source = await keepImage(blob);
      const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
      const mini = new WebviewWindow(`mini-${Date.now()}`, {
        url: `mini.html?n=${encodeURIComponent(source.kind === 'file' ? source.name : '')}`,
        title: 'Vista en miniatura', width, height, minWidth: 120, minHeight: 90,
        x: Math.max(0, window.screen.availWidth - width - 24), y: Math.max(0, window.screen.availHeight - height - 24),
        decorations: false, transparent: true, alwaysOnTop: true, resizable: true, skipTaskbar: true, shadow: true, dragDropEnabled: false,
      });
      await new Promise<void>((done, fail) => { void mini.once('tauri://created', () => done()); void mini.once('tauri://error', e => fail(new Error(String(e.payload)))); });
    } else if (!window.open(`mini.html?u=${encodeURIComponent(URL.createObjectURL(blob))}`, '_blank', `popup,width=${width},height=${height}`)) throw new Error('el navegador bloqueó la ventana');
    notice('');
  } catch (error) { notice(`No se pudo abrir la vista en miniatura: ${error}`); }
}

/** The guided tour; it leaves a canvas open for the steps that need one. */
function tour() {
  startTour(canvas => { if (canvas && screen !== 'canvas') setScreen('canvas'); }, () => { markTourSeen(); redraw(); news(); });
}
/** After an update: the news of the latest version, once. */
function news() {
  const latest = CHANGES[0];
  if (newsSeen() === latest.version) return;
  markNewsSeen(latest.version);
  setTimeout(() => showNews(latest, () => undefined), 250);
}
/** Everyone gets the tour once; after that, only the news of each new version. */
function afterStart() { if (tourSeen()) news(); else setTimeout(tour, 400); }
function openSettings() { home.group = 'ajustes'; setScreen('home'); }

/** Draws the current screen again. */
function redraw() {
  queueMicrotask(() => { drawFolderTools(); drawTrashButton(); });
  if (screen === 'home') renderHome($('#home'), menu, home, {
    session: () => session, library: getLibrary, redraw, board: openBoard,
    apply: next => { library = next.library; session = next.session; drawTabs(); redraw(); scheduleSave(); },
    open: openThing,
    send: (keys, canvas) => void sendThings(keys, canvas),
    remove: keys => void removeThingsAndCanvases(keys),
    rename: renameThing,
    duplicate: id => void duplicateBoard(id),
    newCanvas: () => goCanvas(newTab(session)),
    newNote: () => newNote(),
    importFiles: () => importInput.click(),
    theme: () => autoTheme() ? 'auto' : theme.id,
    setTheme: id => { setAutoTheme(id === 'auto'); useTheme(id === 'auto' ? systemTheme() : THEMES.find(t => t.id === id) ?? theme); },
    updates: () => updates,
    version: () => version,
    name: () => profile.name,
    openPage: url => void openPage(url),
    libraryLocation,
    iconStyle: savedIconStyle,
    setIconStyle: style => { saveIconStyle(style); applyIconStyle(style); redraw(); },
  });
  else if (screen === 'library') renderLibrary($('#library'), menu, shelf, {
    library: getLibrary, change: changeLibrary, redraw, save: scheduleSave, details: showDetails,
    send: entries => void sendToCanvas(entries), addFiles: (files, folder) => void addToFolder(files, folder),
    palette: (id, picked) => {
      if (!picked) return void sendThings([`p:${id}`]);
      setScreen('canvas');
      useColor(picked);
      drawColors();
    },
  }, setLibrary);
  else if (screen === 'trash') renderTrash($('#trash'), {
    library: getLibrary, redraw,
    restore: ids => void restoreFromTrash(ids),
    remove: ids => void purgeFromTrash(ids),
  });
  else if (screen === 'details') renderDetails($('#details'), menu, detail, shelf, {
    library: getLibrary, change: changeLibrary, redraw, save: scheduleSave,
    send: entries => void sendToCanvas(entries),
    back: () => setScreen(detailFrom),
    go: key => { detail = { ...detail, key }; redraw(); },
    openPage,
  }, setLibrary);
}


// ---- trash ----
const trashButton = $('#open-trash');
let trashFrom: Screen = 'home';
function drawTrashButton() {
  // Only where there are things to drag into it: not on a canvas, not in Ajustes.
  trashButton.hidden = screen === 'canvas' || (screen === 'home' && home.group === 'ajustes');
  trashButton.setAttribute('aria-pressed', String(screen === 'trash'));
  const count = library.trash.length, badge = $('#trash-count');
  badge.hidden = !count;
  badge.textContent = count > 99 ? '99+' : String(count);
}
trashButton.onclick = () => {
  if (screen === 'trash') return setScreen(trashFrom);
  trashFrom = screen === 'details' ? 'library' : screen;
  setScreen('trash');
};
// Dropping things on the bucket deletes them. Library tiles and Inicio things travel the same way.
for (const type of ['dragenter', 'dragover'] as const) trashButton.addEventListener(type, e => {
  if (!e.dataTransfer?.types.includes(DRAG_TYPE) && !e.dataTransfer?.types.includes(KEYS_TYPE)) return;
  e.preventDefault();
  trashButton.classList.add('over');
});
trashButton.addEventListener('dragleave', () => trashButton.classList.remove('over'));
trashButton.addEventListener('drop', e => {
  trashButton.classList.remove('over');
  const data = e.dataTransfer?.getData(DRAG_TYPE) || e.dataTransfer?.getData(KEYS_TYPE);
  if (!data) return;
  e.preventDefault();
  const keys: string[] = JSON.parse(data);
  if (screen === 'library') { library = removeThings(library, keys, shelf.folder); redraw(); scheduleSave(); }
  else void removeThingsAndCanvases(keys);
});

async function restoreFromTrash(ids: string[]) {
  for (const id of ids) {
    const item = library.trash.find(t => t.id === id);
    if (!item) continue;
    if (item.kind === 'canvas') {
      try { await restoreDoc(item.tab.id); } catch (error) { notice(`No se pudo restaurar el canvas: ${error}`); continue; }
      library = emptyTrash(library, [id]);
      setSession({ ...session, closed: [item.tab, ...session.closed.filter(t => t.id !== item.tab.id)] });
    } else library = restoreItem(library, id);
  }
  notice(ids.length > 1 ? 'Restaurado' : 'Restaurado, está de vuelta en su carpeta');
  redraw();
  scheduleSave();
}

/** No ids means the whole trash. Canvas files are deleted from disk; pictures stay, since a canvas may use them. */
async function purgeFromTrash(ids: string[]) {
  const doomed = ids.length ? library.trash.filter(t => ids.includes(t.id)) : library.trash;
  for (const item of doomed) if (item.kind === 'canvas') await purgeDoc(item.tab.id).catch(() => {});
  library = emptyTrash(library, ids.length ? ids : undefined);
  redraw();
  scheduleSave();
}

function setScreen(next: Screen) {
  if (next === 'canvas' && session.idle) { session = newTab(session); drawTabs(); }
  screen = next;
  closeMenu(menu);
  action = null;
  activePointer = null;
  view.clearLive();
  if (typing) label.blur();
  shelfPanel.hidden = !shelfOpen || next !== 'canvas';
  $('#mode').hidden = next !== 'canvas';
  drawTabs();
  $('#shape-menu').hidden = true;
  for (const [id, name] of [['#work', 'canvas'], ['#home', 'home'], ['#library', 'library'], ['#details', 'details'], ['#trash', 'trash']]) $(id).hidden = name !== next;
  drawNotes();
  browser.park(next !== 'canvas');
  room?.pointer(null);
  room?.place();
  $('#go-home').setAttribute('aria-pressed', String(next === 'home'));
  $('#go-library').setAttribute('aria-pressed', String(next === 'library' || next === 'details'));
  drawTrashButton();
  drawTabs();
  if (next === 'canvas') { drawShelf(); dispatchEvent(new Event('resize')); requestAnimationFrame(refresh); }
  else redraw();
  drawNativeMenu();
}

async function duplicateBoard(id: string) {
  const original = await openBoard(id);
  const copyId = crypto.randomUUID();
  const copy = new Board();
  copy.load(original.serialize());
  boards.set(copyId, copy);
  setSession(duplicateCanvas(session, id, copyId));
  redraw();
}

async function removeBoard(id: string) {
  await flush();
  room.removed(id);
  const tab = [...session.tabs, ...session.closed].find(t => t.id === id);
  try { await trashDoc(id); } catch (error) { return notice(`No se pudo eliminar: ${error}`); }
  // The file now waits in the trash folder; on the web it is simply gone.
  if (tab && desktop) library = trashCanvas(library, tab);
  boards.delete(id);
  written.delete(id);
  setSession(deleteCanvas(session, id));
  redraw();
  scheduleSave();
}

$('#go-home').onclick = () => {
  if (screen === 'home' && home.group === 'inicio') return session.idle ? undefined : setScreen('canvas');
  home.group = 'inicio';
  home.folder = null;
  setScreen('home');
};
const toggleLibrary = () => setScreen(screen === 'library' ? 'canvas' : 'library');
$('#go-library').onclick = toggleLibrary;
const search = setupSearch(openPage, text => { shelf.query = text; shelf.folder = null; setScreen('library'); });

// Holding a drag over Inicio or Biblioteca opens it, so the drop can be made inside.
for (const [id, to] of [['#go-home', 'home'], ['#go-library', 'library']] as const) {
  let wait: number | undefined;
  $(id).addEventListener('dragenter', e => { if (e.dataTransfer?.types.includes(DRAG_TYPE)) wait ??= window.setTimeout(() => setScreen(to), 500); });
  $(id).addEventListener('dragover', e => e.preventDefault());
  for (const end of ['dragleave', 'drop']) $(id).addEventListener(end, () => { clearTimeout(wait); wait = undefined; });
}
dropTarget($('#new-tab'), keys => void sendThings(keys, 'new'));

// The page view is native and sits above everything: step it aside while something floats over it.
const floating = ['#menu', '#modal', '#search', '#welcome'].map(q => $(q));
const cover = new MutationObserver(() => browser.cover(floating.some(n => !n.hidden)));
floating.forEach(n => cover.observe(n, { attributes: true, attributeFilter: ['hidden'] }));

// ---- shared room ----
let profile: Profile = defaultProfile();
const keepProfile = (next: Profile) => { profile = { ...next, seen: WELCOME }; void saveProfile(profile).catch(error => notice(`No se pudo guardar el perfil: ${error}`)); };

/** Note cards carry the note's words, so people without the note can read them. */
function syncNoteCards(id: string) {
  const target = boards.get(id);
  if (!target) return;
  for (const item of target.items) {
    if (item.kind !== 'card' || item.card !== 'note') continue;
    const note = library.notes.find(n => n.id === item.ref);
    if (note && (note.title !== item.title || note.text !== (item.text ?? ''))) target.update(item.id, { title: note.title, text: note.text });
  }
}

/** Fetches the pictures that just arrived, once each. */
const arriving = new Set<string>();
function loadArrived(target: Board) {
  for (const item of target.items) {
    if (item.kind === 'raster') { void ensure(item); continue; }
    const source = pictureOf(item, library);
    if (!source) continue;
    const key = sourceKey(source);
    if (arriving.has(key)) continue;
    arriving.add(key);
    view.load(source).catch(() => { arriving.delete(key); view.markMissing(source); }).finally(refresh);
  }
}

const room = setupRoom({
  me: () => profile,
  camera: () => camera,
  shown: () => (screen === 'canvas' ? session.active : null),
  current: () => session.active,
  notice,
  menu: $('#menu'),
  beforeShare: syncNoteCards,
  hooks: canvas => ({
    board: () => boards.get(canvas()) ?? null,
    outgoing: items => items.filter(i => i.kind !== 'raster').map(i => {
      const note = i.kind === 'card' && i.card === 'note' ? library.notes.find(n => n.id === i.ref) : undefined;
      return note ? { ...i, title: note.title, text: note.text } as Item : i;
    }),
    readFile: name => readImage({ kind: 'file', name }),
    keepFile: async blob => {
      const source = await keepImage(blob);
      return source.kind === 'file' ? source.name : '';
    },
    changed: () => {
      const target = boards.get(canvas());
      if (!target) return;
      // Someone rewrote a note that is also here: keep the two the same.
      for (const item of target.items) {
        if (item.kind !== 'card' || item.card !== 'note') continue;
        const note = library.notes.find(n => n.id === item.ref);
        if (note && (note.title !== item.title || note.text !== (item.text ?? ''))) library = saveNote(library, { ...note, title: item.title, text: item.text ?? '' });
      }
      loadArrived(target);
      if (target === board && screen === 'canvas') refresh();
      else scheduleSave();
    },
    warn: notice,
  }),
  visit: async (title, state) => {
    const id = crypto.randomUUID();
    const copy = new Board();
    copy.load(JSON.stringify(state));
    boards.set(id, copy);
    session = renameTab(newTab(session, id), id, title === 'Invitado' ? 'Sala compartida' : `Sala de ${title}`);
    setScreen('canvas');
    await showTab();
    return id;
  },
});

// ---- commands ----
function setTool(next: Tool) {
  tool = next;
  all('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === next)));
  // The shapes button shows the shape in use.
  $('#shapes').setAttribute('aria-pressed', String(SHAPES.includes(next)));
  if (SHAPES.includes(next)) $('#shapes').innerHTML = $(`#shape-menu [data-tool="${next}"]`).innerHTML;
  $('#shape-menu').hidden = true;
  stage.style.cursor = next === 'move' ? 'default' : 'crosshair';
  if (next !== 'move') selected = new Set();
  refresh();
}
/** Runs an edit on the selection. */
function edit(change: (ids: string[]) => void) {
  if (!selected.size || action) return;
  change([...selected]);
  refresh();
}
/** Changes every selected image in place, as one undo step. */
const editImages = (change: (img: ImageItem) => Partial<ImageItem>) => edit(() => {
  const list = images();
  if (!list.length) return;
  board.checkpoint();
  board.patch(list.map(i => ({ ...i, ...change(i) })));
});
const remove = () => edit(ids => { board.remove(ids); selected = new Set(); });
const duplicate = () => edit(ids => { selected = new Set(board.duplicateMany(ids).map(i => i.id)); });
const flip = () => editImages(i => ({ flip: !i.flip }));
const rotate = () => editImages(i => ({ rot: (i.rot ?? 0) + Math.PI / 2 }));
const reorder = (to: 'front' | 'back') => edit(ids => board.reorder(ids, to));
const reset = () => editImages(() => ({ rot: 0, flip: false }));
const selectAll = () => { setTool('move'); selected = new Set(board.touchable().map(i => i.id)); refresh(); };
const undo = () => { if (!action) { board.undo(); loadTextures(board); refresh(); } };
const redo = () => { if (!action) { board.redo(); loadTextures(board); refresh(); } };
const resetZoom = () => { camera = zoomAt(camera, 1 / camera.zoom, { x: stage.clientWidth / 2, y: stage.clientHeight / 2 }); refresh(); };
function fitAll() {
  const box = boundsOf(board.visible());
  if (!box) return;
  const [left, right, top, bottom] = [box.x, box.x + box.w, box.y, box.y + box.h];
  const want = Math.min(1, (stage.clientWidth - 80) / (right - left || 1), (stage.clientHeight - 80) / (bottom - top || 1));
  const zoom = zoomAt({ x: 0, y: 0, zoom: 1 }, want, { x: 0, y: 0 }).zoom;
  camera = { zoom, x: stage.clientWidth / 2 - ((left + right) / 2) * zoom, y: stage.clientHeight / 2 - ((top + bottom) / 2) * zoom };
  refresh();
}

// ---- files out ----
async function exportAs(format: 'jpg' | 'png' | 'pdf') {
  if (screen !== 'canvas') setScreen('canvas');
  const picked = chosen();
  const items = picked.length ? picked : board.visible();
  notice('Exportando…');
  try {
    const made = await renderItems(items, library, { background: format === 'png' ? undefined : '#000000', mono: i => board.isMono(i), layerOf: i => board.layerOf(i) });
    if (!made) return notice('No hay nada que exportar');
    let blob = await toBlob(made.canvas, format === 'png' ? 'image/png' : 'image/jpeg', 0.92);
    if (format === 'pdf') blob = new Blob([pdfFromJpeg(new Uint8Array(await blob.arrayBuffer()), made.canvas.width, made.canvas.height)], { type: 'application/pdf' });
    const name = session.tabs.find(t => t.id === session.active)?.name ?? 'canvas';
    const path = await saveExport(`${name}.${format}`, blob);
    notice(`Guardado: ${path}`, desktop ? { label: 'Mostrar en carpeta', run: () => void showInFolder(path).catch(error => notice(String(error))) } : undefined);
  } catch (error) { notice(`No se pudo exportar: ${error}`); }
}

const TOOLS: [Tool, string, string][] = [
  ['move', 'Mover', 'V'], ['pick', 'Gotero', 'I'], ['pen', 'Lapiz vectorial', 'P'], ['pixel', 'Lapiz de pixeles', 'X'], ['erase', 'Borrador', 'E'],
  ['rect', 'Rectangulo', 'R'], ['ellipse', 'Elipse', 'O'], ['diamond', 'Rombo', 'D'], ['arrow', 'Flecha', 'A'], ['line', 'Linea', 'L'], ['text', 'Texto', 'T'],
];

const onCanvas = (run: () => void) => () => { if (screen !== 'canvas') setScreen('canvas'); run(); };

function showShortcuts() {
  openList('Atajos de teclado', [
    ...TOOLS.map(([, name, key]): [string, string] => [key, name]),
    ['Espacio', 'Mover la vista mientras se mantiene'], ['F', 'Ver todo'], ['C', 'Capas'], ['Ctrl+G', 'Agrupar en una capa'], ['0', 'Zoom 100%'], ['N', 'Nota nueva'], ['B', 'Biblioteca junto al canvas'],
    ['Ctrl+H', 'Inicio'], ['Ctrl+B', 'Biblioteca'], ['Ctrl+L', 'Buscar'], ['Ctrl+O', 'Importar archivos'], ['Ctrl+E', 'Exportar PNG'],
    ['Ctrl+T', 'Canvas nuevo'], ['Ctrl+W', 'Cerrar canvas'], ['Ctrl+Z / Ctrl+Y', 'Deshacer / rehacer'], ['Ctrl+D', 'Duplicar'], ['Ctrl+A', 'Seleccionar todo'], ['Ctrl+C / Ctrl+X / Ctrl+V', 'Copiar, cortar y pegar'],
  ]);
}

const fileCommands = (): Command[] => [
  { label: 'Canvas nuevo', keys: 'Ctrl+T', run: () => goCanvas(newTab(session)) },
  { label: 'Nota nueva', keys: 'N', run: () => newNote(screen === 'canvas' ? middle() : undefined) },
  { label: 'Importar archivos…', keys: 'Ctrl+O', run: () => importInput.click() },
  null,
  ...(desktop ? [
    { label: 'Abrir carpeta en el explorador', disabled: !inFolder(), run: () => void folderTool('open') },
    { label: 'Copiar ruta de la carpeta', disabled: !inFolder(), run: () => void folderTool('copy') },
    { label: 'Cambiar ubicación de la biblioteca…', run: changeLocation },
    null,
  ] : []),
  ...(canRemoveBackground ? [{ label: 'Quitar fondo', disabled: screen !== 'canvas' || !images().length, run: () => void cutBackground() }] : []),
  { label: 'Extraer 5 colores', disabled: screen !== 'canvas' || !images().length, run: () => void extractColors() },
  { label: selected.size ? 'Exportar seleccion' : 'Exportar canvas', sub: [
    { label: 'Imagen JPG', run: () => void exportAs('jpg') },
    { label: 'Imagen PNG (fondo transparente)', keys: 'Ctrl+E', run: () => void exportAs('png') },
    { label: 'Guardar como PDF', run: () => void exportAs('pdf') },
  ] },
];


// ---- the real folder behind a library folder ----
async function libraryLocation() {
  if (!desktop) return null;
  const path = await libraryPath();
  return { path, open: () => void openLibrary(), copy: () => void copyText(path).then(ok => notice(ok ? 'Ruta copiada' : 'No se pudo copiar')), move: changeLocation };
}
function changeLocation() {
  if (!desktop) return;
  void libraryPath().then(path => askNewLocation(path, () => { notice('Biblioteca movida. Reiniciando…', undefined, true); setTimeout(() => void relaunch(), 900); }));
}
/** The library folder being looked at, in Biblioteca or in a folder of Inicio. */
const inFolder = () => (screen === 'library' ? shelf.folder : screen === 'home' && home.group !== 'ajustes' ? home.folder : null);

/** The buttons next to File, only inside one library folder. They come and go through the fog. */
const folderTools = $('#folder-tools');
let toolsShown = false;
let drawnFolder: string | null = null;
function drawFolderTools() {
  // Archivo (and the Mac menu bar) carry the same tools: they follow the folder too.
  if (inFolder() !== drawnFolder) { drawnFolder = inFolder(); drawNativeMenu(); }
  const show = desktop && !!inFolder();
  if (show === toolsShown) return;
  toolsShown = show;
  folderTools.classList.remove('in', 'out');
  if (show) { folderTools.hidden = false; void folderTools.offsetWidth; folderTools.classList.add('in'); return; }
  void folderTools.offsetWidth;
  folderTools.classList.add('out');
  setTimeout(() => { if (!toolsShown) { folderTools.hidden = true; folderTools.classList.remove('out'); } }, 200);
}
async function folderTool(tool: string) {
  const folder = inFolder();
  if (!folder) return;
  try {
    if (tool === 'open') await openFolder(getLibrary(), folder);
    else if (tool === 'copy') notice(await copyText(await folderPath(getLibrary(), folder)) ? 'Ruta copiada' : 'No se pudo copiar');
    else changeLocation();
  } catch (err) { notice(`No se pudo: ${err}`); }
}
folderTools.onclick = e => { const tool = (e.target as HTMLElement).closest('button')?.dataset.tool; if (tool) void folderTool(tool); };

const libraryCommands = (): Command[] => [
  { label: 'Abrir la biblioteca en el explorador', run: () => void openLibrary() },
  { label: 'Copiar la ruta de la biblioteca', run: () => void libraryPath().then(copyText).then(ok => notice(ok ? 'Ruta copiada' : 'No se pudo copiar')) },
  { label: 'Cambiar la ubicación…', run: changeLocation },
  null,
  { label: 'Ajustes de biblioteca', run: () => { home.tab = 'biblioteca'; openSettings(); } },
];

const appCommands = (): Command[] => [
  { label: 'Archivo', sub: fileCommands() },
  { label: 'Canvas', sub: [
    { label: 'Reabrir cerrado', keys: 'Ctrl+Shift+T', run: () => goCanvas(reopenTab(session)) },
    { label: 'Duplicar actual', run: () => void duplicateBoard(session.active).then(() => notice('Copia creada en Inicio')) },
    { label: 'Cerrar actual', keys: 'Ctrl+W', run: () => { setSession(closeTab(session, session.active)); redraw(); } },
  ] },
  { label: 'Capas', sub: [
    { label: 'Mostrar u ocultar la lista', keys: 'C', run: onCanvas(() => showLayers(!layersOpen)) },
    { label: 'Capa nueva', run: onCanvas(() => { board.addLayer(); refresh(); }) },
    { label: 'Agrupar seleccion', keys: 'Ctrl+G', disabled: !selected.size, run: onCanvas(groupSelection) },
    { label: 'Aplanar capa activa', run: onCanvas(() => void flatten(board.active)) },
    { label: 'Convertir capa activa a píxeles', run: onCanvas(() => void toPixels(board.active)) },
    { label: 'Levantar pintura para transformar', run: onCanvas(() => void liftPixels()) },
    { label: 'Aplicar lo levantado', keys: 'Enter', disabled: !board.items.some(i => i.kind === 'image' && i.float), run: onCanvas(() => void applyFloating()) },
  ] },
  { label: 'Herramientas', sub: TOOLS.map(([id, label, keys]) => ({ label, keys, run: onCanvas(() => setTool(id)) })) },
  { label: 'Ver', sub: [
    { label: 'Inicio', keys: 'Ctrl+H', run: () => setScreen('home') },
    { label: 'Biblioteca', keys: 'Ctrl+B', run: () => setScreen('library') },
    { label: 'Biblioteca junto al canvas', keys: 'B', run: onCanvas(() => showShelf(!shelfOpen)) },
    { label: 'Buscar o navegar', keys: 'Ctrl+L', run: () => search.open(true) },
    null,
    { label: 'Ver todo', keys: 'F', run: onCanvas(fitAll) },
    { label: 'Zoom 100%', keys: '0', run: onCanvas(resetZoom) },
  ] },
  { label: 'Biblioteca', sub: libraryCommands() },
  null,
  { label: 'Tour de la app', run: tour },
  null,
  { label: 'Ajustes', run: openSettings },
  { label: 'Perfil…', run: () => openWelcome(profile, keepProfile, 'profile') },
  { label: 'Ver la bienvenida', run: () => openWelcome(profile, keepProfile) },
  { label: 'Atajos de teclado', keys: 'F1', run: showShortcuts },
];


// ---- the Mac menu bar: the same commands as the menu of the logo, drawn natively ----
const nativeActions = new Map<string, () => void>();
type Spec = { label: string; id?: string; sub?: (Spec | null)[]; disabled?: boolean };
function toSpec(c: Command, path: string): Spec | null {
  if (!c) return null;
  if (c.sub) return { label: c.label, sub: c.sub.map((x, i) => toSpec(x, `${path}.${i}`)) };
  const id = `m${path}`;
  if (c.run) nativeActions.set(id, c.run);
  return { label: c.label, id, disabled: c.disabled || !c.run };
}
let nativeTimer: number | undefined;
function drawNativeMenu() {
  if (!desktop || !document.body.classList.contains('mac')) return;
  clearTimeout(nativeTimer);
  nativeTimer = window.setTimeout(() => {
    nativeActions.clear();
    nativeActions.set('ajustes', openSettings);
    nativeActions.set('actualizaciones', () => { if (updates) void updates.check(); else notice('Las actualizaciones solo funcionan en la app instalada'); });
    const top = appCommands();
    const own = (label: string) => top.find(c => c?.label === label) ?? null;
    const help: Command = { label: 'Ayuda', sub: top.filter(c => c && !c.sub && ['Tour de la app', 'Perfil…', 'Ver la bienvenida', 'Atajos de teclado'].includes(c.label)) };
    const specs = [own('Archivo'), own('Canvas'), own('Capas'), own('Herramientas'), own('Ver'), own('Biblioteca'), help]
      .map((c, i) => toSpec(c, String(i))).filter((x): x is Spec => !!x);
    void invoke('set_native_menu', { specs }).catch(() => {});
  }, 60);
}
if (desktop) void listen<string>('native-menu', e => nativeActions.get(e.payload)?.());

/** Opens a menu under the button that asked for it. */
function dropdown(button: HTMLElement, commands: Command[]) {
  const r = button.getBoundingClientRect();
  showMenu(menu, r.left, r.bottom + 4, commands);
}
$('#logo').onclick = () => dropdown($('#logo'), appCommands());
$('#file-menu').onclick = () => dropdown($('#file-menu'), fileCommands());

stage.addEventListener('contextmenu', e => {
  e.preventDefault();
  const at = local(e);
  const item = hit(board.touchable(), screenToWorld(camera, at), 6 / camera.zoom);
  const { clientX: x, clientY: y } = e;
  const paste: Command[] = held ? [{ label: 'Pegar', keys: 'Ctrl+V', run: () => pasteHeld(at) }] : [];
  const general: Command[] = [
    ...paste,
    { label: 'Nota nueva aqui', keys: 'N', run: () => newNote(at) },
    { label: 'Importar archivos…', keys: 'Ctrl+O', run: () => importInput.click() },
    null,
    { label: 'Seleccionar todo', keys: 'Ctrl+A', run: selectAll },
    { label: 'Ver todo', keys: 'F', run: fitAll },
    { label: 'Zoom 100%', keys: '0', run: resetZoom },
    null,
    ...fileCommands().slice(-1),
    { label: 'Gotero', keys: 'I', run: startPick },
    { label: 'Canvas nuevo', keys: 'Ctrl+T', run: () => setSession(newTab(session)) },
    { label: 'Reabrir canvas cerrado', keys: 'Ctrl+Shift+T', run: () => setSession(reopenTab(session)) },
  ];
  if (!item) return showMenu(menu, x, y, general);
  // Right click inside a selection acts on all of it.
  const keep = selected.has(item.id) ? [...selected] : [item.id];
  setTool('move');
  selected = new Set(keep);
  refresh();
  const only = keep.length === 1 ? item : null;
  const source = only?.kind === 'image' ? only.source : null;
  const picture: Command[] = images().length ? [
    ...(canRemoveBackground ? [{ label: 'Quitar fondo', run: () => void cutBackground() }] : []),
    { label: 'Extraer 5 colores', run: () => void extractColors() },
    { label: 'Imagen', sub: [
      { label: 'Voltear horizontal', keys: 'H', run: flip },
      { label: 'Girar 90°', keys: 'R', run: rotate },
      { label: 'Quitar giro y volteo', run: reset },
    ] },
  ] : [];
  const card: Command[] = only?.kind === 'card' ? [
    { label: only.card === 'note' ? 'Editar nota' : 'Abrir', run: () => openCard(only) },
    ...(only.card === 'note' ? [{ label: 'Eliminar nota de todas partes', danger: true, confirm: 'Confirmar: eliminar nota', run: () => noteActions().remove(only.ref) }] : []),
  ] : [];
  const mini: Command[] = [{ label: 'Vista en miniatura', run: () => void miniature(board.items.filter(i => keep.includes(i.id))) }];
  const text: Command[] = only?.kind === 'shape' ? [{ label: 'Escribir texto', run: () => writeLabel(only.id) }] : [];
  showMenu(menu, x, y, [
    ...card, ...text, ...picture, ...mini,
    { label: 'Copiar', keys: 'Ctrl+C', run: () => void document.execCommand('copy') },
    { label: 'Cortar', keys: 'Ctrl+X', run: () => void document.execCommand('cut') },
    ...paste,
    { label: 'Duplicar', keys: 'Ctrl+D', run: duplicate },
    { label: 'Agrupar en capa nueva', keys: 'Ctrl+G', run: groupSelection },
    { label: 'Ordenar', sub: [
      { label: 'Traer al frente', keys: ']', run: () => reorder('front') },
      { label: 'Enviar al fondo', keys: '[', run: () => reorder('back') },
    ] },
    ...fileCommands().slice(-1),
    null,
    ...(source?.kind === 'link' ? [{ label: 'Abrir pagina de origen', run: () => void openPage(source.page) }] : []),
    { label: keep.length > 1 ? `Eliminar (${keep.length})` : 'Eliminar', keys: 'Supr', run: remove },
  ]);
});
addEventListener('contextmenu', e => { if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) e.preventDefault(); });
addEventListener('pointerdown', e => { if (!(e.target as Element).closest('.menu, #logo, #file-menu')) closeMenu(menu); });

addEventListener('keydown', e => {
  const key = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  if (!$('#welcome').hidden) return;
  if (e.key === 'Escape' && !$('#room-card').hidden) { $('#room-card').hidden = true; return; }
  if (e.key === 'F1') { e.preventDefault(); showShortcuts(); return; }
  if (!$('#modal').hidden) { if (e.key === 'Escape') closeModal(); return; }
  if (e.key === 'Escape' && !menu.hidden) { closeMenu(menu); return; }
  if (ctrl && key === 'l') { e.preventDefault(); search.open(true); return; }
  if (ctrl && key === 'h') { e.preventDefault(); home.group = 'inicio'; home.folder = null; setScreen('home'); return; }
  if (ctrl && key === 'b') { e.preventDefault(); toggleLibrary(); return; }
  if (ctrl && key === 'o') { e.preventDefault(); importInput.click(); return; }
  if (ctrl && key === 'e') { e.preventDefault(); void exportAs('png'); return; }
  if (ctrl && key === 't') { e.preventDefault(); goCanvas(e.shiftKey ? reopenTab(session) : newTab(session)); return; }
  if (ctrl && key === 'w') { e.preventDefault(); if (screen === 'canvas') setSession(closeTab(session, session.active)); return; }
  if (ctrl && e.key === 'Tab') {
    e.preventDefault();
    const i = session.tabs.findIndex(t => t.id === session.active), n = session.tabs.length;
    goCanvas({ ...session, active: session.tabs[(i + (e.shiftKey ? n - 1 : 1)) % n].id });
    return;
  }
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (screen !== 'canvas') {
    if (e.key === 'Escape') setScreen(screen === 'details' ? detailFrom : 'canvas');
    else if (key === 'b' && !ctrl) toggleLibrary();
    else if (key === 'n' && !ctrl) { e.preventDefault(); newNote(); }
    else if (screen === 'details' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { detail = { ...detail, key: step(detail, e.key === 'ArrowLeft' ? -1 : 1) }; redraw(); }
    return;
  }
  if (e.code === 'Space') { space = true; e.preventDefault(); }
  else if (ctrl && key === 'z') (e.shiftKey ? redo : undo)();
  else if (ctrl && key === 'y') { e.preventDefault(); redo(); }
  else if (ctrl && key === 'd') { e.preventDefault(); duplicate(); }
  else if (ctrl && key === 'a') { e.preventDefault(); selectAll(); }
  else if (ctrl && key === 'g') { e.preventDefault(); groupSelection(); }
  else if (ctrl) return;
  else if (e.key === 'Delete' || e.key === 'Backspace') remove();
  else if (e.key === 'Enter' && board.items.some(i => i.kind === 'image' && i.float)) { e.preventDefault(); void applyFloating(); }
  else if (e.key === 'Escape') { if (notesOpen) showNotes(false); else if (zone) setZone(null); selected = new Set(); refresh(); }
  else if (key === 'n') { e.preventDefault(); newNote(pointer); }
  else if (key === 'i') startPick();
  else if (key === 'c') showLayers(!layersOpen);
  else if (key === 'v') setTool('move');
  else if (key === 'p') setTool('pen');
  else if (key === 's' && !ctrl) setTool('soft');
  else if (key === 'z' && !ctrl) setTool('zone');
  else if (key === 'k' && !ctrl) setTool('side');
  else if (key === 'g' && !ctrl) setTool('bucket');
  else if (key === 'e') setTool('erase');
  else if (key === 'b') showShelf(!shelfOpen);
  else if (key === 'h') flip();
  // R turns selected pictures, and otherwise draws rectangles.
  else if (key === 'r') { if (images().length) rotate(); else setTool('rect'); }
  else if (key === 'x') setTool('pixel');
  else if (key === 'o') setTool('ellipse');
  else if (key === 'd') setTool('diamond');
  else if (key === 'a') setTool('arrow');
  else if (key === 'l') setTool('line');
  else if (key === 't') { e.preventDefault(); setTool('text'); }
  else if (key === 'f') fitAll();
  else if (key === '0') resetZoom();
  else if (e.key === ']') reorder('front');
  else if (e.key === '[') reorder('back');
});
addEventListener('keyup', e => { if (e.code === 'Space') space = false; });
addEventListener('blur', () => (space = false));

addEventListener('dragover', e => e.preventDefault());
/** On the canvas pictures land where dropped; elsewhere they go to the folder in view. */
function receive(files: File[], at: Point, toShelf = false) {
  if (screen === 'canvas' && !toShelf) void addFiles(files, at);
  else void addToFolder(files, (screen === 'home' && home.folder) || (screen === 'library' && shelf.folder) || library.selected);
}
/** A picture dragged from a page is kept as its link; `files` is the fallback. */
async function receiveLink(capture: Capture, files: File[], at: Point, toShelf: boolean) {
  const onCanvas = screen === 'canvas' && !toShelf;
  const folder = (screen === 'home' && home.folder) || (screen === 'library' && shelf.folder) || library.selected;
  const target = board;
  for (const url of capture.urls) {
    const source: Source = { kind: 'link', url, page: capture.page, title: capture.title };
    try { await view.load(source); }
    catch { continue; /* try the next size */ }
    if (onCanvas) await place(source, at, 0, target);
    file(source, capture.title, folder);
    if (!onCanvas) redraw();
    drawShelf();
    scheduleSave();
    return;
  }
  if (files.some(accepts)) receive(files, at, toShelf);
  else notice('No se pudo descargar esa imagen');
}

addEventListener('drop', e => {
  e.preventDefault();
  const data = e.dataTransfer;
  if (!data) return;
  // Dropped on the side panel, things are filed there instead of placed.
  const toShelf = !!(e.target as Element).closest?.('#shelf');
  if (!$('#modal').hidden || !$('#welcome').hidden) return;
  if (data.types.includes(DRAG_TYPE)) {
    if (screen !== 'canvas' || toShelf || !(e.target as Element).closest('#stage')) return;
    const keys: string[] = JSON.parse(data.getData(DRAG_TYPE) || '[]');
    const at = local(e);
    // A handful lands where dropped; a whole folder is laid out in columns.
    if (keys.length > 6) return void sendThings(keys);
    void (async () => {
      let offset = 0;
      for (const thing of allThings(library, session).filter(t => keys.includes(t.key) && !t.tab)) {
        placeThing(thing, at, offset);
        offset += 32;
      }
    })();
    return;
  }
  // Both must be read now: the drag data is gone after the event.
  const files = [...data.files], at = local(e);
  const capture = draggedCapture({ plain: data.getData('text/plain'), html: data.getData('text/html'), uriList: data.getData('text/uri-list') });
  if (capture) void receiveLink(capture, files, at, toShelf);
  else receive(files, at, toShelf);
});

// ---- copy and paste ----
/** The last thing copied inside the app; it still counts while the clipboard says the same. */
let held: { text: string; items?: Item[]; keys?: string[] } | null = null;
const lines = (text: string) => text.replace(/\r\n/g, '\n');

/** What Ctrl+C takes on the screen in view. */
function copying(): { text: string; items?: Item[]; keys?: string[] } | null {
  if (screen === 'canvas') {
    const items = chosen();
    return items.length ? { text: textOf(items), items: structuredClone(items) } : null;
  }
  const wanted = screen === 'home' ? [...home.picked] : screen === 'library' ? [...shelf.picked].map(k => `e:${k}`) : [`e:${detail.key}`];
  const things = allThings(library, session).filter(t => wanted.includes(t.key) && !t.tab);
  if (!things.length) return null;
  const text = things.map(t => {
    if (t.entry) return t.entry.source.kind === 'link' ? t.entry.source.url : t.entry.source.name;
    if (t.note) return t.note.text || t.name;
    return t.palette ? t.palette.colors.join(' ') : t.name;
  }).join('\n');
  return { text, keys: things.map(t => t.key) };
}

/** Also leaves a picture of the copy on the clipboard, so it pastes into other programs. */
function copyPicture(taken: { text: string; items?: Item[]; keys?: string[] }) {
  const entries = allThings(library, session).filter(t => taken.keys?.includes(t.key));
  const items: Item[] = taken.items ?? (entries.length === 1 && entries[0].type === 'imagen'
    ? [{ id: 'copy', kind: 'image', source: entries[0].entry!.source, x: 0, y: 0, w: 1, h: 1 }] : []);
  if (!items.some(i => i.kind !== 'card')) return;
  const picture = (async () => {
    // A single picture goes as it is, at its own size.
    const only = items.length === 1 && items[0].kind === 'image' ? items[0] : null;
    if (only && !only.rot && !only.flip) return withOriginal(only.source, img => {
      const canvas = el('canvas', { width: img.naturalWidth, height: img.naturalHeight });
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      return toBlob(canvas, 'image/png');
    });
    const made = await renderItems(items, library, { pad: 0, mono: i => board.isMono(i), layerOf: i => board.layerOf(i) });
    if (!made) throw new Error('nada que copiar');
    return toBlob(made.canvas, 'image/png');
  })();
  void navigator.clipboard?.write([new ClipboardItem({ 'image/png': picture, 'text/plain': new Blob([taken.text], { type: 'text/plain' }) })])
    .catch(error => console.warn('the picture did not reach the clipboard', error));
}

/** Whether the keys belong to a text being written or selected. */
const writingText = (target: EventTarget | null) =>
  !$('#welcome').hidden || !$('#modal').hidden || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || !!getSelection()?.toString();

function copy(e: ClipboardEvent, cut: boolean) {
  if (writingText(e.target) || !e.clipboardData) return;
  const taken = copying();
  if (!taken) return;
  e.preventDefault();
  e.clipboardData.setData('text/plain', taken.text);
  held = taken;
  copyPicture(taken);
  const count = taken.items?.length ?? taken.keys!.length;
  if (cut && taken.items) remove();
  notice(`${cut && taken.items ? 'Cortado' : 'Copiado'}: ${count} elemento${count === 1 ? '' : 's'}`);
}
addEventListener('copy', e => copy(e, false));
addEventListener('cut', e => copy(e, true));

function pasteHeld(at: Point) {
  if (!held) return;
  if (screen !== 'canvas') return notice('Eso ya está en la app: pégalo en un canvas');
  if (held.items) {
    setTool('move');
    selected = new Set(board.paste(copies(held.items, screenToWorld(camera, at))).map(i => i.id));
    loadTextures(board);
    refresh();
  } else {
    allThings(library, session).filter(t => held!.keys!.includes(t.key)).forEach((thing, n) => placeThing(thing, at, n * 32));
  }
}

addEventListener('paste', e => {
  const data = e.clipboardData;
  if (!data || !$('#welcome').hidden || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  e.preventDefault();
  const text = lines(data.getData('text/plain'));
  if (held && text === lines(held.text)) return pasteHeld(pointer);
  const files = [...data.files];
  // A picture copied from a page is kept as its link, the same as when it is dragged.
  const capture = draggedCapture({ plain: text, html: data.getData('text/html'), uriList: text.trim() });
  if (capture) return void receiveLink(capture, files, pointer, false);
  if (files.length) return receive(files, pointer);
  if (screen === 'canvas' && text.trim()) {
    const words = text.trim().slice(0, 2000), at = screenToWorld(camera, pointer);
    const shape = newShape('text', at), size = measure(words, shape.font, shape);
    setTool('move');
    selected = new Set([board.addShape({ ...shape, ...size, x: at.x - size.w / 2, y: at.y - size.h / 2, text: words }).id]);
    refresh();
  }
});

all('[data-tool]').forEach(b => { if (b.id !== 'text-tool') b.onclick = () => setTool(b.dataset.tool as Tool); });
$('#shapes').onclick = () => { $('#shape-menu').hidden = !$('#shape-menu').hidden; };
addEventListener('pointerdown', e => { if (!(e.target as Element).closest('#shape-menu, #shapes')) $('#shape-menu').hidden = true; }, true);
const sizeSlider = $<HTMLInputElement>('#size');
function showSize() {
  sizeSlider.value = String(size);
  $('#size-value').textContent = String(size);
  sizeSlider.style.setProperty('--fill', `${((size - MIN_SIZE) / (MAX_SIZE - MIN_SIZE)) * 100}%`);
}
sizeSlider.oninput = () => { size = clampSize(Number(sizeSlider.value)); saveSize(size); showSize(); };
// Let go of the focus, so the arrows and shortcuts go back to the canvas.
sizeSlider.onpointerup = () => sizeSlider.blur();
showSize();
$('#undo').onclick = undo;
$('#redo').onclick = redo;
$('#zoom').onclick = resetZoom;
$('#new-tab').onclick = () => goCanvas(newTab(session));

if (desktop) {
  const appWindow = getCurrentWindow();
  all('[data-window]').forEach(b => (b.onclick = () => void appWindow[b.dataset.window as 'minimize' | 'toggleMaximize' | 'close']()));
  // Save what is pending before the window goes away.
  void appWindow.onCloseRequested(async () => {
    await flush();
    // The floating miniatures go away with the app.
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    for (const w of await WebviewWindow.getAll()) if (w.label.startsWith('mini-')) void w.destroy();
  });
} else $('#window-buttons').hidden = true;

async function restore() {
  for (const [name, apply] of [
    ['sesion', (d: Session) => { if (Array.isArray(d.tabs) && d.tabs.length) session = d; else throw new Error('vacia'); }],
    ['biblioteca', (d: Library) => { if (Array.isArray(d.folders) && Array.isArray(d.entries)) library = upgrade(d); else throw new Error('vacia'); }],
  ] as const) {
    const text = await readDoc(name);
    if (!text) continue;
    try { (apply as (d: unknown) => void)(JSON.parse(text)); }
    catch { notice(`Un archivo estaba danado. Quedo aparte en: ${await setAside(name)}`); }
  }
  const firstLibrary = !(await readDoc('biblioteca'));
  await showTab();
  // Coming from the earlier version: what is already on the canvas goes into the library.
  if (firstLibrary) for (const item of [...board.items].reverse()) if (item.kind === 'image') library = addEntry(library, item.source);
  for (const t of library.trash) scrubbed.add(t.id);
  ready = true;
  scheduleSave();
  $('#toggle-shelf').setAttribute('aria-pressed', String(shelfOpen));
  useTheme(theme);
  setMonoIcons(monoIcons());
  applyIconStyle(savedIconStyle());
  setScreen('home');
  bootDone();
  if (desktop) void getVersion().then(v => { version = v; redraw(); });
  void updates?.check();
  drawNativeMenu();
  const saved = await readProfile();
  if (saved) { profile = saved; redraw(); }
  // Someone new gets the whole tour; after an update, only the greeting.
  if (!saved) openWelcome(profile, p => { keepProfile(p); afterStart(); });
  else if ((saved.seen ?? 1) < WELCOME) openWelcome(profile, p => { keepProfile(p); afterStart(); }, 'greet');
  else afterStart();
}
void restore().catch(error => { bootDone(); notice(`No se pudo leer lo guardado: ${error}`); });

$('#zone-off').onclick = () => setZone(null);
