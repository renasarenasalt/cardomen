/** The text panel: family, size, bold, italic and alignment, like the fonts panel of a Mac. */
import { el } from './dom';
import { familyCss, fontList, SIZES, type Align, type TextStyle } from './text-style';

export type TextPanel = { style: () => TextStyle; apply: (patch: Partial<TextStyle>) => void };

const ALIGN: [Align, string][] = [['left', 'M4 6h16M4 10h10M4 14h16M4 18h10'], ['center', 'M4 6h16M7 10h10M4 14h16M7 18h10'], ['right', 'M4 6h16M10 10h10M4 14h16M10 18h10']];
const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function setupTextPanel(root: HTMLElement, panel: TextPanel) {
  const draw = () => {
    const now = panel.style();
    // Keeping the focus where it is lets the text box stay open while a choice is made.
    const press = (b: HTMLElement) => b.addEventListener('mousedown', e => e.preventDefault());
    const choice = (label: string, on: boolean, run: () => void, extra = '') => {
      const b = el('button', { textContent: label, className: extra, type: 'button', 'aria-pressed': on });
      press(b);
      b.onclick = () => { run(); draw(); };
      return b;
    };
    const fonts = el('div', { className: 'tp-fonts', role: 'listbox', 'aria-label': 'Fuente' }, ...fontList().map(f => {
      const b = choice(f.name, f.family === now.family, () => panel.apply({ family: f.family }));
      b.style.fontFamily = familyCss(f.family);
      b.setAttribute('role', 'option');
      return b;
    }));
    const step = (by: number) => {
      const next = SIZES.find(s => (by > 0 ? s > now.size : s < now.size)) ;
      const list = by > 0 ? SIZES : [...SIZES].reverse();
      return list.find(s => (by > 0 ? s > now.size : s < now.size)) ?? next ?? now.size;
    };
    const minus = choice('−', false, () => panel.apply({ size: step(-1) }), 'tp-step');
    const plus = choice('+', false, () => panel.apply({ size: step(1) }), 'tp-step');
    minus.setAttribute('aria-label', 'Más pequeño');
    plus.setAttribute('aria-label', 'Más grande');
    const sizes = el('div', { className: 'tp-sizes' }, ...SIZES.map(s => choice(String(s), s === now.size, () => panel.apply({ size: s }))));
    const bold = choice('N', now.bold, () => panel.apply({ bold: !now.bold }), 'tp-b');
    bold.title = 'Negrita';
    const italic = choice('K', now.italic, () => panel.apply({ italic: !now.italic }), 'tp-i');
    italic.title = 'Cursiva';
    const aligns = ALIGN.map(([a, d]) => {
      const b = choice('', now.align === a, () => panel.apply({ align: a }));
      b.innerHTML = icon(d);
      b.title = { left: 'Izquierda', center: 'Centro', right: 'Derecha' }[a];
      return b;
    });
    root.replaceChildren(
      el('h4', { textContent: 'Texto' }), fonts,
      el('div', { className: 'tp-row' }, minus, el('output', { textContent: `${now.size} pt` }), plus), sizes,
      el('div', { className: 'tp-row' }, bold, italic, el('i'), ...aligns));
  };
  return {
    refresh: () => { if (!root.hidden) draw(); },
    toggle(open = root.hidden) { root.hidden = !open; if (open) draw(); },
  };
}
