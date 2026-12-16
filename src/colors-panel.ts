/** Colors at hand in a window of its own: wheel, square, triangle or values, opacity, hex, eyedropper and palettes. */
import { fromHsv, parseHex, splitAlpha, toHsv, triangleAt, triangleSpot, wheelAt, wheelSpot, withAlpha, TRIANGLE, type Hsv } from './color';
import { editName, el } from './dom';
import { removePalette, savePalette, type Library, type Palette } from './library';

const ACTIVE = 'paleta-activa';
export function activePalette(library: Library): Palette | undefined {
  let id = '';
  try { id = localStorage.getItem(ACTIVE) ?? ''; } catch { /* storage unavailable */ }
  return library.palettes.find(p => p.id === id) ?? library.palettes[0];
}
const remember = (id: string) => { try { localStorage.setItem(ACTIVE, id); } catch { /* storage unavailable */ } };

/** Adds a color to the palette in use, making one the first time. */
export function keepColor(library: Library, color: string): { library: Library; name: string } {
  const palette = activePalette(library) ?? { id: crypto.randomUUID(), name: 'Gotero', colors: [], folder: library.selected, updated: 0 };
  remember(palette.id);
  return { library: savePalette(library, { ...palette, colors: [...palette.colors.filter(c => c !== color), color] }), name: palette.name };
}

export type ColorActions = {
  library: () => Library;
  change: (next: Library) => void;
  color: () => string;
  /** While a finger is still choosing: show it, change nothing on the board. */
  preview: (color: string) => void;
  use: (color: string) => void;
  close: () => void;
  pick: () => void;
  place: (colors: string[]) => void;
};

export function renderColors(root: HTMLElement, act: ColorActions) {
  const library = act.library();
  const current = activePalette(library);
  const redraw = () => renderColors(root, act);
  const save = (next: Library) => { act.change(next); redraw(); };

  const picker = colorPicker(act);
  const palettes = library.palettes.map(palette => {
    const name = el('button', { className: 'palette-name', textContent: palette.name, title: 'Doble clic para renombrar', 'aria-pressed': palette.id === current?.id });
    name.onclick = () => { remember(palette.id); root.querySelectorAll('.palette-name').forEach(n => n.setAttribute('aria-pressed', String(n === name))); };
    name.ondblclick = () => editName(name, palette.name, value => save(value?.trim() ? savePalette(act.library(), { ...palette, name: value.trim().slice(0, 60) }) : act.library()));
    const swatches = palette.colors.map(color => {
      const s = el('button', { className: 'chip-color', title: `${color.toUpperCase()} · clic derecho: quitar`, 'aria-label': `Usar ${color}` });
      s.style.setProperty('--paint', color);
      s.onclick = () => { act.use(color); redraw(); };
      s.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); save(savePalette(act.library(), { ...palette, colors: palette.colors.filter(c => c !== color) })); };
      return s;
    });
    const add = el('button', { textContent: '+', title: 'Agregar el color actual' });
    add.className = 'chip-color add';
    add.onclick = () => { remember(palette.id); save(savePalette(act.library(), { ...palette, colors: [...palette.colors, act.color()] })); };
    const place = el('button', { textContent: 'Poner en canvas', className: 'small', disabled: !palette.colors.length });
    place.onclick = () => act.place(palette.colors);
    const remove = el('button', { textContent: '✕', className: 'small', 'aria-label': `Eliminar ${palette.name}` });
    remove.onclick = () => { if (remove.textContent !== 'Eliminar') { remove.textContent = 'Eliminar'; return; } save(removePalette(act.library(), palette.id)); };
    return el('div', { className: 'palette' }, el('header', {}, name, el('span', { className: 'grow' }), place, remove), el('div', { className: 'swatches' }, ...swatches, add));
  });

  const create = el('button', { textContent: '+ Paleta nueva' });
  create.onclick = () => editName(create, '', value => {
    if (!value?.trim()) return redraw();
    const id = crypto.randomUUID();
    remember(id);
    save(savePalette(act.library(), { id, name: value.trim().slice(0, 60), colors: [act.color()], folder: act.library().selected }));
  });
  const scroll = root.scrollTop;
  const close = el('button', { textContent: '✕', className: 'small', 'aria-label': 'Cerrar colores' });
  close.onclick = act.close;
  const views = VIEWS.map(([view, label, path]) => {
    const b = el('button', { className: 'mode', title: label, 'aria-label': label, 'aria-pressed': view === shownView() });
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    b.onclick = () => { keepView(view); redraw(); };
    return b;
  });
  const grip = el('header', { className: 'grip' }, el('strong', { textContent: 'Color' }), el('span', { className: 'grow' }), ...views, close);
  grip.onpointerdown = e => {
    if ((e.target as Element).closest('button')) return;
    const x = root.offsetLeft - e.clientX, y = root.offsetTop - e.clientY, area = root.offsetParent as HTMLElement;
    drag(grip, e, ev => {
      root.style.right = 'auto';
      root.style.left = `${Math.max(0, Math.min(area.clientWidth - root.offsetWidth, ev.clientX + x))}px`;
      root.style.top = `${Math.max(0, Math.min(area.clientHeight - 48, ev.clientY + y))}px`;
    });
  };
  root.replaceChildren(grip, ...picker, ...palettes, create);
  root.scrollTop = scroll;
}

/** Follows a pointer from press to release. */
function drag(node: HTMLElement, e: PointerEvent, move: (e: PointerEvent) => void, done?: () => void) {
  e.preventDefault();
  node.setPointerCapture(e.pointerId);
  node.onpointermove = move;
  node.onlostpointercapture = () => { node.onpointermove = node.onlostpointercapture = null; done?.(); };
}

type View = 'wheel' | 'square' | 'triangle' | 'values';
const VIEW = 'color-vista';
const VIEWS: [View, string, string][] = [
  ['wheel', 'Rueda', 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 9a3 3 0 100 6 3 3 0 000-6z'],
  ['square', 'Cuadrado', 'M4 4h16v16H4z'],
  ['triangle', 'Triángulo', 'M12 3l9 16H3z'],
  ['values', 'Valores', 'M4 7h16M4 12h16M4 17h16M8 5v4M15 10v4M10 15v4'],
];
let view: View | null = null;
function shownView(): View {
  if (view) return view;
  let saved = '';
  try { saved = localStorage.getItem(VIEW) ?? ''; } catch { /* storage unavailable */ }
  return (view = VIEWS.find(v => v[0] === saved)?.[0] ?? 'wheel');
}
const keepView = (next: View) => { view = next; try { localStorage.setItem(VIEW, next); } catch { /* storage unavailable */ } };

const HUES = 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)';
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Ring and triangle share one box; these are fractions of its half width. */
const RING = 0.93, INNER = 0.8, SIDE = 216;

function colorPicker(act: ColorActions): HTMLElement[] {
  const start = splitAlpha(act.color());
  let hsv: Hsv = toHsv(start.base), alpha = start.a;
  const color = () => withAlpha(fromHsv(hsv), alpha);
  const paints: (() => void)[] = [];
  let from: Element | null = null;

  const show = (source: Element | null = null) => { from = source; paints.forEach(p => p()); };
  const preview = (source: Element | null = null) => { show(source); act.preview(color()); };
  const commit = () => act.use(color());

  /** A range that previews while held, commits on release and hands the keyboard back. */
  const slider = (label: string, max: number, className: string, read: () => number, write: (v: number) => void, track?: () => string) => {
    const input = el('input', { type: 'range', min: '0', max: String(max), className, 'aria-label': label });
    input.oninput = () => { write(Number(input.value)); preview(input); };
    input.onchange = commit;
    input.onpointerup = () => input.blur();
    paints.push(() => { if (from !== input) input.value = String(Math.round(read())); if (track) input.style.setProperty('--track', track()); });
    return input;
  };
  const marker = () => el('b', { className: 'pin' });
  /** A pad chosen with a finger or with the arrows. */
  const pad = (node: HTMLElement, press: (e: PointerEvent) => (x: number, y: number) => void, keys: (dx: number, dy: number) => void) => {
    node.tabIndex = 0;
    node.onpointerdown = e => {
      const take = press(e);
      const at = (ev: PointerEvent) => {
        const r = node.getBoundingClientRect();
        take((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
        preview();
      };
      at(e);
      drag(node, e, at, commit);
    };
    node.onkeydown = e => {
      const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      if (!step) return;
      e.preventDefault();
      e.stopPropagation();
      keys(...step);
      preview();
      commit();
    };
    return node;
  };
  // A dark color would make the wheel look dead: choosing a hue lights it up.
  const hueSat = (h: number, s: number) => { hsv = { h, s, v: hsv.v < 0.15 ? 1 : hsv.v }; };

  const selector = (): HTMLElement[] => {
    const shown = shownView();
    if (shown === 'wheel') {
      const shade = el('i'), pin = marker();
      const wheel = pad(el('div', { className: 'wheel', role: 'slider', 'aria-label': 'Rueda de color' }, shade, pin),
        () => (x, y) => { const p = wheelAt(x * 2 - 1, y * 2 - 1); hueSat(p.h, p.s); },
        (dx, dy) => hueSat((hsv.h + dx * 4 + 360) % 360, clamp(hsv.s - dy * 0.04)));
      paints.push(() => {
        const spot = wheelSpot(hsv);
        shade.style.opacity = String(1 - hsv.v);
        pin.style.left = `${50 + spot.x * 50}%`;
        pin.style.top = `${50 + spot.y * 50}%`;
      });
      return [wheel, slider('Brillo', 100, 'strip light', () => hsv.v * 100, v => (hsv = { ...hsv, v: v / 100 }), () => `linear-gradient(90deg,#000,${fromHsv({ ...hsv, v: 1 })})`)];
    }
    if (shown === 'square') {
      const pin = marker();
      const square = pad(el('div', { className: 'sv', role: 'slider', 'aria-label': 'Saturacion y brillo' }, pin),
        () => (x, y) => { hsv = { ...hsv, s: clamp(x), v: 1 - clamp(y) }; },
        (dx, dy) => (hsv = { ...hsv, s: clamp(hsv.s + dx * 0.04), v: clamp(hsv.v - dy * 0.04) }));
      paints.push(() => {
        square.style.setProperty('--hue', fromHsv({ h: hsv.h, s: 1, v: 1 }));
        pin.style.left = `${hsv.s * 100}%`;
        pin.style.top = `${(1 - hsv.v) * 100}%`;
      });
      return [square, slider('Tono', 359, 'strip', () => hsv.h, h => (hsv = { ...hsv, h }), () => HUES)];
    }
    if (shown === 'triangle') {
      const canvas = el('canvas', { width: SIDE, height: SIDE }), huePin = marker(), pin = marker();
      let ring = false, painted = -1;
      const centred = (x: number, y: number) => ({ x: x * 2 - 1, y: y * 2 - 1 });
      const box = pad(el('div', { className: 'tri', role: 'slider', 'aria-label': 'Triangulo de color' }, el('div', { className: 'ring' }), canvas, huePin, pin),
        e => {
          const r = box.getBoundingClientRect(), p = centred((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
          ring = Math.hypot(p.x, p.y) > (INNER + 0.04);
          return (x, y) => {
            const at = centred(x, y);
            if (ring) hsv = { ...hsv, h: (Math.atan2(at.y, at.x) * 180 / Math.PI + 360) % 360 };
            else hsv = { ...hsv, ...triangleAt(at.x / INNER, at.y / INNER) };
          };
        },
        (dx, dy) => (hsv = { ...hsv, h: (hsv.h + dx * 4 + 360) % 360, v: clamp(hsv.v - dy * 0.04) }));
      const put = (node: HTMLElement, x: number, y: number) => { node.style.left = `${50 + x * 50}%`; node.style.top = `${50 + y * 50}%`; };
      paints.push(() => {
        if (Math.round(hsv.h) !== painted) { painted = Math.round(hsv.h); paintTriangle(canvas, painted); }
        const a = hsv.h * Math.PI / 180, spot = triangleSpot(hsv);
        put(huePin, Math.cos(a) * RING, Math.sin(a) * RING);
        put(pin, spot.x * INNER, spot.y * INNER);
      });
      return [box];
    }
    const rgb = () => [1, 3, 5].map(i => parseInt(fromHsv(hsv).slice(i, i + 2), 16));
    const channels = (['H', 'S', 'V', 'R', 'G', 'B'] as const).map((name, n) => {
      const max = n === 0 ? 359 : n < 3 ? 100 : 255;
      const read = () => (n === 0 ? hsv.h : n === 1 ? hsv.s * 100 : n === 2 ? hsv.v * 100 : rgb()[n - 3]);
      const write = (v: number) => {
        const value = Math.max(0, Math.min(max, v));
        if (n === 0) hsv = { ...hsv, h: value };
        else if (n < 3) hsv = { ...hsv, [n === 1 ? 's' : 'v']: value / 100 };
        else { const next = rgb(); next[n - 3] = value; hsv = toHsv(`#${next.map(c => Math.round(c).toString(16).padStart(2, '0')).join('')}`); }
      };
      const track = () => {
        if (n === 0) return HUES;
        const end = (v: number) => {
          if (n < 3) return fromHsv({ ...hsv, [n === 1 ? 's' : 'v']: v / max });
          const next = rgb(); next[n - 3] = v;
          return `rgb(${next.join(',')})`;
        };
        return `linear-gradient(90deg,${end(0)},${end(max)})`;
      };
      const number = el('input', { type: 'number', min: '0', max: String(max), 'aria-label': `${name} en numero` });
      number.oninput = () => { if (number.value !== '') { write(Number(number.value)); preview(number); } };
      number.onchange = () => { commit(); };
      paints.push(() => { if (from !== number) number.value = String(Math.round(read())); });
      return el('div', { className: 'val' }, el('span', { textContent: name }), slider(name, max, 'strip', read, write, track), number);
    });
    return channels;
  };
  const shape = selector();

  const opacity = slider('Opacidad', 100, 'strip alpha', () => alpha * 100, v => (alpha = v / 100), () => `linear-gradient(90deg,transparent,${fromHsv(hsv)})`);
  const now = el('i', { className: 'now' });
  const text = el('input', { type: 'text', maxLength: 7, spellcheck: false, 'aria-label': 'Codigo hex' });
  const percent = el('input', { type: 'number', min: '0', max: '100', 'aria-label': 'Opacidad en %', title: 'Opacidad' });
  const dropper = el('button', { title: 'Gotero (I)', 'aria-label': 'Gotero', className: 'dropper' });
  dropper.innerHTML = '<svg viewBox="0 0 24 24"><path d="M14 4l6 6M17 7l-9 9-4 4 4-4 9-9zM12 6l6 6"/></svg>';
  dropper.onclick = act.pick;
  paints.push(() => {
    now.style.setProperty('--paint', color());
    if (from !== text) { text.value = fromHsv(hsv).toUpperCase(); text.removeAttribute('aria-invalid'); }
    if (from !== percent) percent.value = String(Math.round(alpha * 100));
  });
  text.oninput = () => {
    const typed = parseHex(text.value);
    text.setAttribute('aria-invalid', String(!typed));
    if (typed) { hsv = toHsv(typed); preview(text); }
  };
  // Enter or leaving the field: take what was typed, or go back to the current color.
  text.onchange = () => { if (parseHex(text.value)) commit(); show(); };
  percent.oninput = () => { if (percent.value !== '') { alpha = clamp(Number(percent.value) / 100); preview(percent); } };
  percent.onchange = () => { commit(); show(); };
  for (const field of [text, percent]) field.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') field.blur(); };
  show();
  return [...shape, opacity, el('div', { className: 'hexrow' }, now, text, percent, dropper)];
}

/** The triangle of one hue: each point is that hue mixed with white and black. */
function paintTriangle(canvas: HTMLCanvasElement, hue: number) {
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(SIDE, SIDE);
  const pure = fromHsv({ h: hue, s: 1, v: 1 });
  const channel = [1, 3, 5].map(i => parseInt(pure.slice(i, i + 2), 16));
  const [a, b, c] = TRIANGLE.map(([x, y]) => [(x * INNER + 1) * SIDE / 2, (y * INNER + 1) * SIDE / 2]);
  const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const wa = ((b[1] - c[1]) * (x + 0.5 - c[0]) + (c[0] - b[0]) * (y + 0.5 - c[1])) / d;
    const wb = ((c[1] - a[1]) * (x + 0.5 - c[0]) + (a[0] - c[0]) * (y + 0.5 - c[1])) / d;
    if (wa < -0.004 || wb < -0.004 || 1 - wa - wb < -0.004) continue;
    const i = (y * SIDE + x) * 4;
    for (let k = 0; k < 3; k++) image.data[i + k] = wa * channel[k] + wb * 255;
    image.data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
}
