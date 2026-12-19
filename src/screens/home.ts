/** Inicio: everything the app holds, in one list that can be dragged around. */
import { CHANGES } from '../changelog';
import { desktop } from '../store';
import { fishFor } from '../fish-loaders';
import { waiting } from '../waiting';
import { modeSplash } from '../mode-splash';
import { foldSidebar, glassOn, perfMode, setGlass, setMode, windowEffect, monoIcons, motionOn, setMonoIcons, setMotion, sidebarFolded, type PerfMode, type IconStyle } from '../prefs';
import type { Board, Source } from '../board';
import { ago, editName, el } from '../dom';
import { addFolder, removeFolder, renameFolder, type Library } from '../library';
import { showMenu, type Command } from '../menu';
import { accepts, icon } from '../media';
import { refileCanvases, type Session } from '../session';
import { systemTheme, THEMES } from '../theme';
import type { Updates } from '../updates';
import { updatesPanel } from './updates-panel';
import { confetti } from '../confetti';
import { keepImage } from '../store';
import { lookOf, LOOKS, type Cover } from '../cover';
import { drawThumbnail } from '../thumbnail';
import { thumbUrl } from '../thumbs';
import { loadCover, saveCover } from '../cover';
import { coverBanner } from './cover';
import { marquee } from '../marquee';
import { DRAG_TYPE, TYPE_NAMES, allThings, groupThings, listThings, moveThings, type Filter, type Thing, type ThingType } from '../things';

export type HomeState = { group: string; folder: string | null; query: string; sort: 'date' | 'name' | 'type'; view: 'list' | 'grid'; tab: 'apariencia' | 'portada' | 'biblioteca' | 'novedades' | 'acerca'; picked: Set<string>; anchor: string; renaming: string };
export const homeState = (): HomeState => ({ group: 'inicio', folder: null, query: '', sort: 'date', view: 'grid', tab: 'apariencia', picked: new Set(), anchor: '', renaming: '' });

export type HomeActions = {
  session: () => Session;
  library: () => Library;
  apply: (next: { library: Library; session: Session }) => void; // saves and draws again
  redraw: () => void;
  board: (id: string) => Promise<Board>;
  open: (thing: Thing, keys: string[]) => void;
  send: (keys: string[], canvas?: string | 'new') => void;
  remove: (keys: string[]) => void;
  rename: (thing: Thing, name: string) => void;
  duplicate: (id: string) => void;
  newCanvas: () => void;
  newNote: () => void;
  importFiles: () => void;
  theme: () => string;
  setTheme: (id: string) => void;
  updates: () => Updates | null;
  version: () => string;
  name: () => string;
  iconStyle: () => IconStyle;
  setIconStyle: (style: IconStyle) => void;
  openPage: (url: string) => void;
  libraryLocation: () => Promise<{ path: string; open: () => void; copy: () => void; move: () => void } | null>;
};

/** The side list: each entry is a group of kinds. */
const GROUPS: { id: string; label: string; icon: string; color: string; types: ThingType[] | null }[] = [
  { id: 'inicio', icon: 'inicio', label: 'Inicio', color: 'var(--text)', types: null },
  { id: 'todo', icon: 'todo', label: 'Todo', color: 'var(--text)', types: null },
  { id: 'canvas', icon: 'canvas', label: 'Canvas', color: 'var(--k-canvas)', types: ['canvas'] },
  { id: 'notas', icon: 'nota', label: 'Notas', color: 'var(--k-nota)', types: ['nota'] },
  { id: 'imagenes', icon: 'imagen', label: 'Imágenes', color: 'var(--k-imagen)', types: ['imagen'] },
  { id: 'videos', icon: 'video', label: 'Videos y GIFs', color: 'var(--k-video)', types: ['video', 'gif'] },
  { id: 'audio', icon: 'audio', label: 'Audio y PDF', color: 'var(--k-audio)', types: ['audio', 'pdf'] },
  { id: 'paletas', icon: 'paleta', label: 'Paletas', color: 'var(--k-paleta)', types: ['paleta'] },
];

/** How the board is laid out: which kinds sit together, and in what shape. */
const SECTIONS: { name: string; color: string; types: ThingType[]; shape: 'wide' | 'notes' | 'feed' }[] = [
  { name: 'Canvas', color: 'var(--k-canvas)', types: ['canvas'], shape: 'wide' },
  { name: 'Notas', color: 'var(--k-nota)', types: ['nota'], shape: 'notes' },
  { name: 'Paletas', color: 'var(--k-paleta)', types: ['paleta'], shape: 'notes' },
  { name: 'Videos y GIFs', color: 'var(--k-video)', types: ['video', 'gif'], shape: 'feed' },
  { name: 'Audio y PDF', color: 'var(--k-audio)', types: ['audio', 'pdf'], shape: 'notes' },
  { name: 'Imágenes', color: 'var(--k-imagen)', types: ['imagen'], shape: 'feed' },
];

/** Which sections are unfolded, remembered between visits. */
const OPEN = 'inicio-abierto';
let openSections: Set<string> | null = null;
function unfolded(): Set<string> {
  if (openSections) return openSections;
  let saved: string[] = [];
  try { saved = JSON.parse(localStorage.getItem(OPEN) ?? '[]'); } catch { /* storage unavailable */ }
  return (openSections = new Set(saved));
}
function setUnfolded(name: string, on: boolean) {
  if (on) unfolded().add(name); else unfolded().delete(name);
  try { localStorage.setItem(OPEN, JSON.stringify([...unfolded()])); } catch { /* storage unavailable */ }
}

const CHEVRON = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24"><path d="M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>';

const svg = (name: string) => { const s = el('span', { className: 'kind' }); s.dataset.kind = name; s.innerHTML = icon(name); return s; };

/** Every folder keeps the same color, taken from its name. */
const HUES = ['var(--k-imagen)', 'var(--k-nota)', 'var(--k-gif)', 'var(--k-paleta)', 'var(--k-audio)', 'var(--k-video)', 'var(--k-canvas)'];
export const hue = (name: string) => HUES[[...name].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];

/** Marks the drag of a whole folder: it can go to a canvas, but nothing here takes it in. */
const FOLDER_DRAG = 'application/x-ref-folder';

/** Small copies are made as they come near the screen, so hundreds of pictures open at once. */
const near = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    near!.unobserve(target);
    loads.get(target)?.();
  }
}, { rootMargin: '600px' });
const loads = new WeakMap<Element, () => void>();

/** An entry of a side list: its icon in its color and its name. */
export function sideButton(glyph: string, color: string, label: HTMLElement, pressed: boolean) {
  const mark = el('span', { className: 'mark' });
  mark.innerHTML = icon(glyph);
  mark.style.color = color;
  return el('button', { className: 'side', title: label.textContent ?? '', 'aria-pressed': pressed }, mark, label);
}

const PANEL = '<svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM10 5v14"/></svg>';

/** The side list of a screen, which can fold down to its icons. */
const NARROW = typeof matchMedia === 'undefined' ? null : matchMedia('(max-width:720px)');
let again: (() => void) | null = null;
NARROW?.addEventListener('change', () => again?.());
export function sidebar(label: string, redraw: () => void, ...children: Node[]) {
  again = redraw;
  // A narrow window has no room for names: only the icons, whatever was chosen.
  const folded = sidebarFolded() || !!NARROW?.matches;
  const toggle = el('button', { className: 'fold-side', title: folded ? 'Abrir la barra' : 'Plegar la barra', 'aria-label': folded ? 'Abrir la barra' : 'Plegar la barra', 'aria-expanded': !folded });
  toggle.innerHTML = PANEL;
  if (NARROW?.matches) toggle.style.display = 'none';
  toggle.onclick = () => { foldSidebar(!folded); redraw(); };
  return el('nav', { className: folded ? 'sidebar folded' : 'sidebar', 'aria-label': label }, toggle, ...children);
}

function picture(source: Source, kind: ThingType, ratio?: number) {
  const img = el('img', { alt: '', draggable: false });
  // Keeps the picture's place, in its own shape, while it loads.
  if (ratio) img.style.aspectRatio = String(ratio);
  const load = () => void waiting(img, thumbUrl(source)).then(url => (img.src = url)).catch(() => img.replaceWith(svg(kind)));
  if (near) { loads.set(img, load); near.observe(img); } else load();
  return img;
}

function preview(thing: Thing, act: HomeActions, big: boolean): Node {
  if (thing.tab) {
    if (!big) return svg('canvas');
    const canvas = el('canvas', { width: 320, height: 200 });
    void act.board(thing.tab.id).then(board => drawThumbnail(canvas, board, act.library()));
    return canvas;
  }
  if (thing.note) return big ? el('p', { textContent: thing.note.text.slice(0, 220) }) : svg('nota');
  if (thing.palette) return el('span', { className: 'strip' }, ...thing.palette.colors.slice(0, big ? 12 : 4).map(c => { const i = el('i'); i.style.background = c; return i; }));
  if (thing.type !== 'imagen' && thing.type !== 'gif' && thing.type !== 'video') return svg(thing.type);
  const { w, h } = thing.entry!;
  return picture(thing.entry!.source, thing.type, w && h ? w / h : undefined);
}

/** Makes an element take dragged things (or files from outside). */
export function dropTarget(node: HTMLElement, take: (keys: string[]) => void, folders = true) {
  const takes = (e: DragEvent) => !!e.dataTransfer?.types.includes(DRAG_TYPE) && (folders || !e.dataTransfer.types.includes(FOLDER_DRAG));
  node.addEventListener('dragover', e => {
    if (!takes(e)) return;
    e.preventDefault();
    e.stopPropagation();
    node.classList.add('over');
  });
  node.addEventListener('dragleave', () => node.classList.remove('over'));
  node.addEventListener('drop', e => {
    node.classList.remove('over');
    const data = takes(e) && e.dataTransfer!.getData(DRAG_TYPE);
    if (!data) return;
    e.preventDefault();
    e.stopPropagation();
    take(JSON.parse(data));
  });
}

const STYLES: { id: IconStyle; name: string; note: string }[] = [
  { id: 'color', name: 'De color', note: 'El de siempre' },
  { id: 'blanco', name: 'Blanco', note: 'El pez en blanco' },
  { id: 'vivo', name: 'Animado', note: 'Azules y verdes en movimiento' },
];
const FISH = '<svg viewBox="21 36 141 129" aria-hidden="true"><path fill-rule="evenodd" d="M160 50C112 24 58 40 36 76L22 100L36 124C58 160 112 176 160 150L140 126C96 138 78 116 78 100S96 62 140 74ZM56 74a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z"/></svg>';

function settingsPage(state: HomeState, act: HomeActions) {
  const tabs = ([['apariencia', 'Apariencia'], ['portada', 'Portada'], ['biblioteca', 'Biblioteca'], ['novedades', 'Novedades'], ['acerca', 'Acerca de']] as const).map(([id, name]) => {
    const tab = el('button', { className: 'set-tab', role: 'tab', textContent: name, 'aria-selected': state.tab === id });
    tab.onclick = () => { state.tab = id; act.redraw(); };
    return tab;
  });
  return el('section', { className: 'browse' },
    el('header', {}, el('h2', { textContent: 'Ajustes' }), el('div', { className: 'tabs-set', role: 'tablist' }, ...tabs)),
    el('div', { className: 'things board settings' }, ...(state.tab === 'apariencia' ? appearance(act) : state.tab === 'portada' ? coverSettings(act) : state.tab === 'biblioteca' ? librarySettings(act) : state.tab === 'novedades' ? changes(act.version()) : [...updatesPanel(act.updates(), act.version()), ...authorNote(), ...credits(act)])));
}

/** Where the library lives on the disk, and what to do with it. */
function librarySettings(act: HomeActions): HTMLElement[] {
  const path = el('code', { textContent: 'Buscando…' });
  const buttons = el('div', { className: 'lib-path' });
  void act.libraryLocation().then(where => {
    if (!where) { path.replaceWith(el('p', { className: 'muted', textContent: 'La carpeta real solo existe en la app de escritorio.' })); return; }
    path.textContent = where.path;
    const open = el('button', { textContent: 'Abrir en el explorador' }), copy = el('button', { textContent: 'Copiar ruta' }), move = el('button', { textContent: 'Cambiar ubicación…' });
    open.onclick = where.open; copy.onclick = where.copy; move.onclick = where.move;
    buttons.append(open, copy, move);
  });
  return [el('h3', { textContent: 'Biblioteca' }),
    el('p', { className: 'muted made', textContent: 'Cada carpeta de la biblioteca tiene su carpeta real en el disco, con Imagenes, Videos, Audio y Documentos dentro. Entra a una carpeta y usa los botones de arriba para abrirla.' }),
    el('div', { className: 'lib-path' }, path), buttons];
}

function appearance(act: HomeActions): HTMLElement[] {
  const toggle = (label: string, checked: boolean, change: (on: boolean) => void, disabled = false) => {
    const box = el('input', { type: 'checkbox', checked, disabled });
    box.onchange = () => { change(box.checked); act.redraw(); };
    return el('label', { className: 'switch' }, box, label);
  };
  const cards = THEMES.map(theme => {
    const sample = el('i');
    sample.style.background = theme.bg;
    sample.style.setProperty('--p', theme.panel);
    sample.style.setProperty('--a', theme.tone);
    const card = el('button', { 'aria-pressed': act.theme() === theme.id }, sample, el('b', { textContent: theme.name }), el('small', { textContent: theme.note }));
    card.onclick = () => act.setTheme(theme.id);
    return card;
  });
  const sys = systemTheme();
  const autoSample = el('i');
  autoSample.style.background = `linear-gradient(105deg, ${THEMES[0].bg} 50%, ${THEMES.find(t => t.id === 'niebla')!.bg} 50%)`;
  autoSample.style.setProperty('--p', sys.panel);
  autoSample.style.setProperty('--a', sys.tone);
  const autoCard = el('button', { 'aria-pressed': act.theme() === 'auto' }, autoSample, el('b', { textContent: 'Automático' }), el('small', { textContent: 'Claro u oscuro, como el sistema' }));
  autoCard.onclick = () => act.setTheme('auto');
  cards.unshift(autoCard);
  const styles = STYLES.map(style => {
    const sample = el('span', { className: `app-sample ${style.id}` });
    sample.innerHTML = FISH;
    const card = el('button', { 'aria-pressed': act.iconStyle() === style.id }, sample, el('b', { textContent: style.name }), el('small', { textContent: style.note }));
    card.onclick = () => act.setIconStyle(style.id);
    return card;
  });
  const MODES: { id: PerfMode; name: string; note: string }[] = [
    { id: 'lite', name: 'Lite', note: 'Ventana sólida, sin desenfoque ni animaciones. Para un PC con pocos recursos.' },
    { id: 'custom', name: 'Personalizado', note: 'Tú decides: la transparencia y las animaciones, por separado.' },
    { id: 'max', name: 'Máximo', note: 'Todos los efectos al tope: vidrio, desenfoque fuerte y animaciones.' },
  ];
  const modes = MODES.map(mode => {
    const fish = fishFor(mode.id).el;
    const card = el('button', { className: 'mode', 'aria-pressed': perfMode() === mode.id }, el('span', { className: 'mode-stage' }, fish), el('b', { textContent: mode.name }), el('small', { textContent: mode.note }));
    card.onclick = () => { if (perfMode() === mode.id) return; void setMode(mode.id, desktop).then(() => { modeSplash(mode.id); act.redraw(); }); };
    return card;
  });
  return [
    el('h3', { textContent: 'Tema' }), el('div', { className: 'themes' }, ...cards),
    el('h3', { textContent: 'Icono de la app' }), el('div', { className: 'app-icons' }, ...styles),
    el('p', { className: 'muted hint', textContent: 'Cambia el logo y, en Windows, el icono de la ventana y la barra de tareas mientras la app está abierta. El acceso directo del escritorio no cambia.' }),
    el('h3', { textContent: 'Iconos' }), toggle('Iconos de un solo color', monoIcons(), setMonoIcons),
    el('h3', { textContent: 'Modo de la app' }), el('div', { className: 'modes' }, ...modes),
    ...(perfMode() === 'custom' ? [
      ...(windowEffect() === 'none' ? [] : [toggle('Transparencia de la ventana', glassOn(), setGlass)]),
      toggle('Animaciones activadas', motionOn(), setMotion),
      el('p', { className: 'muted hint', textContent: 'Windows muestra el efecto mica; macOS, vidrio (macOS 26) o desenfoque. Apaga la transparencia o las animaciones si prefieres una app más ligera.' }),
    ] : []),
  ];
}

/** The banner on Inicio: its background, words and to-do list. */
function coverSettings(act: HomeActions): HTMLElement[] {
  const cover = loadCover();
  const change = (patch: Partial<Cover>) => { saveCover({ ...cover, ...patch }); act.redraw(); };
  const toggle = (label: string, checked: boolean, on: (v: boolean) => void) => {
    const box = el('input', { type: 'checkbox', checked });
    box.onchange = () => on(box.checked);
    return el('label', { className: 'switch' }, box, label);
  };
  const looks = LOOKS.map(look => {
    const sample = el('i');
    sample.style.background = look.css;
    const card = el('button', { 'aria-pressed': !cover.image && lookOf(cover).id === look.id }, sample, el('b', { textContent: look.name }), el('small', { textContent: look.art ? 'Animado' : 'Color' }));
    card.onclick = () => change({ look: look.id, image: null });
    return card;
  });
  const pick = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime', hidden: true });
  pick.onchange = async () => {
    const file = pick.files?.[0];
    if (file && accepts(file)) change({ image: await keepImage(file) });
  };
  const choose = el('button', { className: 'credit', textContent: cover.image ? 'Cambiar imagen, GIF o video…' : 'Elegir imagen, GIF o video…' });
  choose.onclick = () => pick.click();
  const clear = el('button', { className: 'credit', textContent: 'Quitar la imagen', disabled: !cover.image });
  clear.onclick = () => change({ image: null });
  const field = (label: string, value: string, placeholder: string, key: 'title' | 'text') => {
    const input = el('input', { className: 'who', value, placeholder, maxLength: 60, 'aria-label': label });
    input.onchange = () => change({ [key]: input.value.trim() });
    return el('label', { className: 'field' }, el('span', { textContent: label }), input);
  };
  const reset = el('button', { className: 'credit', textContent: 'Volver al original' });
  reset.onclick = () => change({ title: '', text: '', look: LOOKS[0].id, image: null, todo: true, hidden: false });
  return [
    el('h3', { textContent: 'Portada de Inicio' }),
    toggle('Mostrar la portada', !cover.hidden, on => change({ hidden: !on })),
    toggle('Mostrar la lista de pendientes', cover.todo, on => change({ todo: on })),
    el('h3', { textContent: 'Fondo' }), el('div', { className: 'themes' }, ...looks),
    el('h3', { textContent: 'Imagen propia' }),
    el('p', { className: 'muted hint', textContent: 'Una imagen, un GIF animado o un video (mp4, webm) reemplaza el fondo; el video va en bucle y sin sonido. También puedes soltar una imagen de tu biblioteca sobre la portada.' }),
    el('div', { className: 'credits' }, choose, clear, pick),
    el('h3', { textContent: 'Textos' }),
    field('Título', cover.title, 'Bienvenido', 'title'),
    field('Texto', cover.text, 'tu mesa de referencias', 'text'),
    el('div', { className: 'credits' }, reset),
  ];
}

const GITHUB = 'https://github.com/renasarenasalt';
const REPO = 'https://github.com/renasarenasalt/cardomen';
/** Empty until there is a Ko-fi page: the button says so meanwhile. */
const KOFI = 'https://ko-fi.com/renasarenas';

function credits(act: HomeActions): HTMLElement[] {
  const github = el('button', { className: 'credit', textContent: 'GitHub: renasarenasalt' });
  github.onclick = () => act.openPage(GITHUB);
  const repo = el('button', { className: 'credit', textContent: 'Código: renasarenasalt/cardomen' });
  repo.onclick = () => act.openPage(REPO);
  const kofi = el('button', { className: 'credit', textContent: KOFI ? 'Apóyame en Ko-fi' : 'Ko-fi (pronto)', disabled: !KOFI });
  kofi.onclick = () => act.openPage(KOFI);
  return [el('h3', { textContent: 'Créditos' }), el('p', { className: 'muted made', textContent: 'Cardomen, creado por Gustavo Arenas (renasarenasalt). Código abierto, GPL-3.0 con términos adicionales (ver NOTICE.md en el repositorio).' }),
    el('div', { className: 'credits' }, github, repo, kofi)];
}

/** A word from the author, on Acerca de. */
const authorNote = (): HTMLElement[] => {
  const note = CHANGES.find(c => c.note)?.note;
  return note ? [el('section', { className: 'author' }, el('h3', { textContent: 'Un mensaje de Renas' }), ...note.map(t => el('p', { textContent: t })))] : [];
};

const changes = (installed: string): HTMLElement[] => CHANGES.map(change =>
  el('article', { className: change.launch ? 'change launch' : 'change' },
    el('h3', {}, `${change.version} · ${change.title}`),
    ...(change.launch ? [Object.assign(el('button', { className: 'party', type: 'button', textContent: '🎉 Lanzar confeti' }), { onclick: () => confetti() })] : []),
    el('small', { textContent: change.version === installed ? `${change.date}, la que tienes` : change.date }),
    el('ul', {}, ...change.items.map(item => el('li', { textContent: item })))));

export function renderHome(root: HTMLElement, menu: HTMLElement, state: HomeState, act: HomeActions) {
  const library = act.library(), session = act.session();
  if (state.folder && !library.folders.includes(state.folder)) state.folder = null;
  const settings = state.group === 'ajustes';
  const group = GROUPS.find(g => g.id === state.group) ?? GROUPS[0];
  const start = state.group === 'inicio';
  // Inicio is not a filter: it shows the latest, whatever was typed or sorted elsewhere.
  const listed = settings ? [] : listThings(library, session, { type: null, folder: state.folder, query: start ? '' : state.query, sort: start ? 'date' : state.sort })
    .filter(t => !group.types || group.types.includes(t.type));
  const overview = !settings && !start && state.view === 'grid' && !group.types && !state.folder && !state.query;
  const list_ = state.view === 'list' && !start;
  // A folded section keeps its things out of reach: nothing unseen can be picked or deleted.
  const latest = (types: ThingType[]) => listed.filter(t => types.includes(t.type));
  // On Inicio the newest canvas is the big one, so the row under it starts at the second.
  const sections = (start
    ? [{ name: 'Canvas recientes', color: 'var(--k-canvas)', shape: 'wide' as const, mine: latest(['canvas']).slice(1, 5) },
      { name: 'Recientes', color: 'var(--k-imagen)', shape: 'feed' as const, mine: latest(['imagen', 'gif', 'video']).slice(0, 12) }]
    : SECTIONS.map(section => ({ ...section, mine: latest(section.types) })))
    .filter(section => section.mine.length)
    .map(section => ({ ...section, open: !overview || unfolded().has(section.name) }));
  // Each kind gets its own space on the board; the list keeps one order.
  const things = list_ ? listed : sections.flatMap(section => (section.open ? section.mine : []));
  const keys = things.map(t => t.key);
  for (const key of state.picked) if (!keys.includes(key)) state.picked.delete(key);
  const everything = allThings(library, session);
  const state_ = () => ({ library: act.library(), session: act.session() });
  const move = (moving: string[], folder: string) => act.apply(moveThings(state_(), moving, folder, state.folder));

  // ---- the side list ----
  const show = (id: string) => { state.group = id; state.folder = null; state.picked.clear(); act.redraw(); };
  const count = (types: ThingType[] | null) => everything.filter(t => !types || types.includes(t.type)).length;
  const groups = GROUPS.filter(g => g.id !== 'audio' || count(g.types)).map(g => {
    const b = sideButton(g.icon, g.color, el('span', { textContent: g.label }), state.group === g.id && !state.folder);
    b.onclick = () => show(g.id);
    return b;
  });
  const gear = el('button', { className: 'side settings', 'aria-pressed': settings, title: 'Ajustes' });
  gear.innerHTML = GEAR;
  gear.append(el('span', { textContent: 'Ajustes' }));
  gear.onclick = () => show('ajustes');
  const sideFolders = el('div', { className: 'side-folders' });
  const nav = sidebar('Tipos', act.redraw, ...groups, el('h4', { textContent: 'Carpetas' }), sideFolders, gear);

  if (settings) {
    sideFolders.previousElementSibling!.remove();
    root.replaceChildren(nav, settingsPage(state, act));
    return;
  }

  // Dropping on "new folder" files the things into one.
  const gather = (moving: string[]) => {
    const next = groupThings(state_(), moving);
    state.folder = null;
    state.group = 'todo';
    state.renaming = next.folder;
    act.apply(next);
  };
  const folderCommands = (folder: string, label: HTMLElement): Command[] => [
    { label: 'Renombrar', run: () => editName(label, folder, value => {
      const next = value === null ? library : renameFolder(act.library(), folder, value);
      if (next === library) return act.redraw();
      const name = value!.trim().slice(0, 60);
      if (state.folder === folder) state.folder = name;
      act.apply({ library: next, session: refileCanvases(act.session(), folder, name) });
    }) },
    { label: 'Eliminar carpeta', danger: true, confirm: 'Confirmar (lo de adentro va a General)', run: () => act.apply({ library: removeFolder(act.library(), folder), session: refileCanvases(act.session(), folder, 'General') }) },
  ];

  sideFolders.replaceChildren(...library.folders.map(folder => {
    const label = el('span', { textContent: folder });
    const b = sideButton('carpeta', hue(folder), label, state.folder === folder);
    b.onclick = () => { state.folder = folder; state.group = 'todo'; state.picked.clear(); act.redraw(); };
    if (folder !== 'General') b.oncontextmenu = e => { e.preventDefault(); showMenu(menu, e.clientX, e.clientY, folderCommands(folder, label)); };
    dropTarget(b, moving => move(moving, folder), false);
    return b;
  }));

  // ---- the things ----
  const picked = (key: string) => (state.picked.has(key) ? [...state.picked] : [key]);
  const paint = () => nodes.forEach((n, i) => n.setAttribute('aria-selected', String(state.picked.has(keys[i]))));
  const pick = (key: string, e: MouseEvent | KeyboardEvent) => {
    if (e.shiftKey && state.anchor && keys.includes(state.anchor)) {
      const [a, b] = [keys.indexOf(state.anchor), keys.indexOf(key)].sort((x, y) => x - y);
      state.picked = new Set(keys.slice(a, b + 1));
    } else if (e.ctrlKey || e.metaKey) {
      if (!state.picked.delete(key)) state.picked.add(key);
      state.anchor = key;
    } else { state.picked = new Set([key]); state.anchor = key; }
    paint();
  };

  const commands = (thing: Thing, label: HTMLElement): Command[] => {
    const moving = picked(thing.key), many = moving.length > 1;
    return [
      { label: 'Abrir', keys: 'Enter', disabled: many, run: () => act.open(thing, keys) },
      { label: 'Renombrar', keys: 'F2', disabled: many, run: () => editName(label, thing.name, value => (value === null ? act.redraw() : act.rename(thing, value))) },
      { label: 'Poner en canvas', sub: [
        { label: 'Canvas nuevo', run: () => act.send(moving, 'new') },
        null,
        ...[...act.session().tabs, ...act.session().closed].map(t => ({ label: t.name, run: () => act.send(moving, t.id) })),
      ] },
      { label: 'Mover a carpeta', sub: act.library().folders.map(f => ({ label: f, run: () => move(moving, f) })) },
      { label: 'Agrupar en carpeta nueva', keys: 'Ctrl+G', run: () => { const next = groupThings(state_(), moving); state.group = 'todo'; state.folder = null; state.renaming = next.folder; act.apply(next); } },
      ...(thing.tab && !many ? [{ label: 'Duplicar', run: () => act.duplicate(thing.tab!.id) }] : []),
      null,
      { label: many ? `Eliminar (${moving.length})` : 'Eliminar', keys: 'Supr', danger: true, confirm: 'Confirmar: eliminar', run: () => act.remove(moving) },
    ];
  };

  const nodes = things.map(thing => {
    const name = el('span', { className: 'name', textContent: thing.name });
    const big = state.view === 'grid';
    const node: HTMLElement = el(big ? 'figure' : 'div', { className: `thing ${thing.type}`, draggable: true, tabIndex: 0, role: 'option', 'aria-selected': state.picked.has(thing.key), 'aria-label': thing.name },
      el('div', { className: 'look' }, preview(thing, act, big)), name,
      ...(big ? [] : [el('span', { textContent: TYPE_NAMES[thing.type] }), el('span', { textContent: thing.folder }), el('span', { textContent: ago(thing.date) })]));
    node.onclick = e => pick(thing.key, e);
    node.ondblclick = () => act.open(thing, keys);
    node.oncontextmenu = e => {
      e.preventDefault();
      if (!state.picked.has(thing.key)) pick(thing.key, e);
      showMenu(menu, e.clientX, e.clientY, commands(thing, name));
    };
    node.onkeydown = e => {
      if (e.target !== node) return;
      if (e.key === 'Enter') act.open(thing, keys);
      else if (e.key === 'F2') editName(name, thing.name, value => (value === null ? act.redraw() : act.rename(thing, value)));
      else if (e.key === 'Delete') showMenu(menu, node.getBoundingClientRect().left + 40, node.getBoundingClientRect().bottom, commands(thing, name).slice(-1));
      else if (e.key === ' ') { e.preventDefault(); pick(thing.key, e); }
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const next = nodes[keys.indexOf(thing.key) + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1)];
        if (next) { next.focus(); pick(keys[nodes.indexOf(next)], e); }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); state.picked = new Set(keys); paint(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && state.picked.size) { e.preventDefault(); const next = groupThings(state_(), [...state.picked]); state.renaming = next.folder; act.apply(next); }
    };
    node.ondragstart = e => {
      if (!state.picked.has(thing.key)) pick(thing.key, e);
      e.dataTransfer!.setData(DRAG_TYPE, JSON.stringify(picked(thing.key)));
      e.dataTransfer!.effectAllowed = 'all';
    };
    // Onto a canvas: put it there. Onto anything else: the two share a new folder.
    dropTarget(node, moving => {
      if (moving.includes(thing.key)) return;
      if (thing.tab && !moving.some(k => k.startsWith('c:'))) return act.send(moving, thing.tab.id);
      const next = groupThings(state_(), [thing.key, ...moving]);
      state.renaming = next.folder;
      act.apply(next);
    }, !!thing.tab);
    return node;
  });

  // ---- toolbar ----
  const button = (label: string, run: () => void, primary = false) => { const b = el('button', { className: primary ? 'tool primary' : 'tool', textContent: label }); b.onclick = run; return b; };
  const filter = el('input', { id: 'filter', placeholder: 'Filtrar', value: state.query, 'aria-label': 'Filtrar' });
  filter.oninput = () => { state.query = filter.value; act.redraw(); root.querySelector<HTMLInputElement>('#filter')!.focus(); };
  const sort = el('select', { 'aria-label': 'Ordenar' }, el('option', { value: 'date', textContent: 'Recientes' }), el('option', { value: 'name', textContent: 'Nombre' }), el('option', { value: 'type', textContent: 'Tipo' }));
  sort.value = state.sort;
  sort.onchange = () => { state.sort = sort.value as HomeState['sort']; act.redraw(); };
  const view = button(state.view === 'list' ? 'Cuadricula' : 'Lista', () => { state.view = state.view === 'list' ? 'grid' : 'list'; act.redraw(); });

  // ---- folders as big tiles ----
  const open = (folder: string | null) => { state.folder = folder; state.group = 'todo'; state.picked.clear(); act.redraw(); };
  const labels = new Map<string, HTMLElement>();
  const tile = (folder: string) => {
    const inside = everything.filter(t => t.folder === folder);
    const shots = inside.filter(t => t.entry && (t.type === 'imagen' || t.type === 'gif')).slice(0, 4);
    const label = el('b', { textContent: folder });
    labels.set(folder, label);
    const node = el('button', { className: `folder n${shots.length}`, draggable: true, 'aria-label': `Carpeta ${folder}` },
      el('span', { className: 'collage' }, ...(shots.length ? shots.map(t => picture(t.entry!.source, t.type)) : [svg('carpeta')])),
      el('span', { className: 'title' }, label, el('small', { textContent: `${inside.length}` })));
    node.style.setProperty('--c', hue(folder));
    node.onclick = () => open(folder);
    if (folder !== 'General') node.oncontextmenu = e => {
      e.preventDefault();
      showMenu(menu, e.clientX, e.clientY, folderCommands(folder, label));
    };
    node.ondragstart = e => {
      e.dataTransfer!.setData(DRAG_TYPE, JSON.stringify(inside.map(t => t.key)));
      e.dataTransfer!.setData(FOLDER_DRAG, folder);
    };
    dropTarget(node, moving => move(moving, folder), false);
    return node;
  };
  const addName = el('b', { textContent: 'Carpeta nueva' });
  const addTile = el('button', { className: 'folder add' }, el('span', { className: 'collage', textContent: '+' }), el('span', { className: 'title' }, addName, el('small', { textContent: 'o suelta algo aqui' })));
  addTile.onclick = () => editName(addName, '', value => {
    if (!value?.trim()) return act.redraw();
    act.apply({ library: addFolder(act.library(), value), session: act.session() });
  });
  dropTarget(addTile, gather, false);

  // ---- the last canvas, big ----
  const hero = () => {
    const last = [...session.tabs, ...session.closed].sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0))[0];
    if (!last) return null;
    const canvas = el('canvas', { width: 1200, height: 360 });
    void act.board(last.id).then(board => drawThumbnail(canvas, board, act.library()));
    const node = el('button', { className: 'hero', 'aria-label': `Abrir ${last.name}` }, canvas,
      el('span', {}, el('b', { textContent: last.name }), el('small', { textContent: last.updated ? `Sigue donde quedaste, ${ago(last.updated)}` : 'Sigue donde quedaste' })));
    node.onclick = () => act.open(everything.find(t => t.key === `c:${last.id}`)!, keys);
    dropTarget(node, moving => act.send(moving, last.id), true);
    return node;
  };

  // ---- sections that fold ----
  const mini = (thing: Thing) => {
    const box = el('span', { className: `mini ${thing.type}` });
    if (thing.tab) {
      const canvas = el('canvas', { width: 76, height: 76 });
      void act.board(thing.tab.id).then(board => drawThumbnail(canvas, board, act.library()));
      box.append(canvas);
    } else if (thing.note) box.textContent = thing.note.text.slice(0, 60);
    else box.append(preview(thing, act, false));
    return box;
  };
  const section = (name: string, color: string, total: number, on: boolean, minis: () => Node[], body: () => HTMLElement) => {
    const dot = el('i');
    dot.style.setProperty('--c', color);
    const head = el('button', { className: 'fold', 'aria-expanded': on }, el('h3', {}, dot, name, el('small', { textContent: String(total) })),
      ...(on ? [] : [el('span', { className: 'minis' }, ...minis())]));
    head.insertAdjacentHTML('beforeend', CHEVRON);
    head.disabled = !overview;
    head.onclick = () => { setUnfolded(name, !on); act.redraw(); };
    return el('section', {}, head, ...(on ? [el('div', { className: 'fold-body' }, body())] : []));
  };

  const title = state.folder ?? group.label;
  const list = el('div', { className: `things ${list_ ? 'list' : 'board'}`, role: 'listbox', 'aria-label': title, 'aria-multiselectable': 'true' });
  if (list_) {
    if (things.length) list.append(el('div', { className: 'head' }, el('span'), ...['Nombre', 'Tipo', 'Carpeta', 'Cambiado'].map(t => el('span', { textContent: t }))));
    list.append(...nodes);
  } else {
    if (start) {
      const banner = coverBanner(menu, {
        name: act.name, redraw: act.redraw,
        pictures: moving => everything.filter(t => moving.includes(t.key) && t.entry).map(t => t.entry!.source),
      });
      if (banner) list.append(banner);
      const big = hero();
      if (big) list.append(big);
    }
    if (overview) {
      // A folder just made has to be in view to be named.
      if (state.renaming) setUnfolded('Carpetas', true);
      list.append(section('Carpetas', '#b7a4f7', library.folders.length, unfolded().has('Carpetas'),
        () => library.folders.slice(0, 4).map(folder => { const m = el('span', { className: 'mini' }, svg('carpeta')); m.style.color = hue(folder); return m; }),
        () => el('div', { className: 'folders-row' }, ...library.folders.map(tile), addTile)));
    }
    for (const { name, color, shape, mine, open: on } of sections) {
      const body = () => el('div', { className: shape === 'feed' ? 'feed' : `cards ${shape}` }, ...nodes.filter((_, i) => mine.includes(things[i])));
      list.append(start ? el('section', { className: 'latest' }, el('h3', { textContent: name }), body()) : section(name, color, mine.length, on, () => mine.slice(0, 4).map(mini), body));
    }
    // Things settle in one after another when the view changes, not on every redraw.
    const view = `${state.group}|${state.folder}`;
    if (root.dataset.view !== view) {
      root.dataset.view = view;
      list.classList.add('enter');
      nodes.slice(0, 24).forEach((n, i) => n.style.setProperty('--n', String(i)));
    }
  }
  if (!listed.length) list.append(el('p', { className: 'muted', textContent: 'Nada por aqui. Arrastra o pega archivos, o crea una nota.' }));
  list.onclick = e => { if (e.target === list) { state.picked.clear(); paint(); } };
  let base = new Set<string>();
  marquee(list, () => nodes, additive => { base = additive ? new Set(state.picked) : new Set(); if (!additive) { state.picked.clear(); paint(); } },
    hit => { state.picked = new Set([...base, ...hit.map(i => keys[i])]); paint(); });
  list.oncontextmenu = e => {
    // Things and folders bring their own menu.
    if ((e.target as Element).closest('.thing, .folder, .cover')) return;
    e.preventDefault();
    showMenu(menu, e.clientX, e.clientY, [
      { label: 'Canvas nuevo', keys: 'Ctrl+T', run: act.newCanvas },
      { label: 'Nota rapida', keys: 'N', run: act.newNote },
      { label: 'Importar archivos…', keys: 'Ctrl+O', run: act.importFiles },
      ...(start && loadCover().hidden ? [{ label: 'Mostrar portada', run: () => { saveCover({ ...loadCover(), hidden: false }); act.redraw(); } }] : []),
    ]);
  };

  const scroll = root.querySelector('.things')?.scrollTop ?? 0;
  root.replaceChildren(
    nav,
    el('section', { className: 'browse' },
      el('header', {}, ...(state.folder ? [button('← Todo', () => open(null))] : []), el('h2', { textContent: title }), ...(start ? [] : [el('small', { textContent: `${listed.length}` })]), el('span', { className: 'grow' }),
        button('+ Canvas', act.newCanvas, true), button('+ Nota', act.newNote), button('Importar', act.importFiles), ...(start ? [] : [sort, view, filter])),
      list));
  list.scrollTop = scroll;
  // A folder just made by dropping is named right away.
  if (state.renaming) {
    const made = state.renaming;
    state.renaming = '';
    const label = labels.get(made);
    if (label) editName(label, made, value => {
      const next = value === null ? act.library() : renameFolder(act.library(), made, value);
      if (next === act.library()) return act.redraw();
      act.apply({ library: next, session: refileCanvases(act.session(), made, value!.trim().slice(0, 60)) });
    });
  }
}
