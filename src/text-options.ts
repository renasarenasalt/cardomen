/** The text panel: family, size, bold, italic and alignment, like the fonts panel of a Mac. */
import { el } from './dom';
import { familyCss, fontList, type Align, type TextStyle } from './text-style';

export type TextPanel = { style: () => TextStyle; apply: (patch: Partial<TextStyle>) => void; color: () => string; pickColor: () => void; done?: () => void };

const ALIGN: [Align, string][] = [['left', 'M4 6h16M4 10h10M4 14h16M4 18h10'], ['center', 'M4 6h16M7 10h10M4 14h16M7 18h10'], ['right', 'M4 6h16M10 10h10M4 14h16M10 18h10']];
const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

export function setupTextPanel(root: HTMLElement, panel: TextPanel) {
  let listOpen = false, last = '';
  const draw = () => {
    const now = panel.style();
    last = JSON.stringify([now, panel.color(), listOpen]);
    const fonts = fontList();
    // Keeping the focus where it is lets the text box stay open while a choice is made.
    const press = (b: HTMLElement) => b.addEventListener('mousedown', e => e.preventDefault());
    const button = (label: string, on: boolean, run: () => void, extra = '', tip = '') => {
      const b = el('button', { textContent: label, className: extra, type: 'button', title: tip, 'aria-pressed': on });
      press(b);
      b.onclick = () => { run(); draw(); };
      return b;
    };
    // Font: one drop-down; the wheel flips through the fonts without opening it.
    const at = Math.max(0, fonts.findIndex(f => f.family === now.family));
    const pick = (by: number) => { const f = fonts[Math.min(fonts.length - 1, Math.max(0, at + by))]; if (f) panel.apply({ family: f.family }); };
    const family = el('button', { className: 'tp-family', type: 'button', title: 'Fuente', 'aria-haspopup': 'listbox', 'aria-expanded': listOpen });
    family.append(el('span', { textContent: fonts[at]?.name ?? 'Sistema' }), el('i', { textContent: '▾' }));
    family.style.fontFamily = familyCss(now.family);
    press(family);
    family.onclick = () => { listOpen = !listOpen; draw(); };
    family.onwheel = e => { e.preventDefault(); pick(e.deltaY > 0 ? 1 : -1); draw(); };
    const list = el('div', { className: 'tp-list', role: 'listbox', hidden: !listOpen }, ...fonts.map(f => {
      const b = button(f.name, f.family === now.family, () => { listOpen = false; panel.apply({ family: f.family }); });
      b.style.fontFamily = familyCss(f.family);
      b.setAttribute('role', 'option');
      return b;
    }));
    // Size: a number to type, arrows or the wheel to change it.
    const size = el('input', { className: 'tp-size', type: 'number', min: '4', max: '999', value: String(now.size), title: 'Tamaño', 'aria-label': 'Tamaño' }) as HTMLInputElement;
    const set = (n: number) => { if (Number.isFinite(n)) panel.apply({ size: Math.min(999, Math.max(4, Math.round(n))) }); };
    size.onchange = () => set(size.valueAsNumber);
    size.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); set(size.valueAsNumber); panel.done?.(); } e.stopPropagation(); };
    size.onwheel = e => { e.preventDefault(); set(now.size + (e.deltaY < 0 ? 1 : -1)); };
    const stepper = el('span', { className: 'tp-stepper' },
      button('−', false, () => set(now.size - 1), 'tp-step', 'Más pequeño'), size,
      button('+', false, () => set(now.size + 1), 'tp-step', 'Más grande'));
    const swatch = el('button', { className: 'tp-color', type: 'button', title: 'Color del texto', 'aria-label': 'Color del texto' });
    swatch.style.setProperty('--c', panel.color());
    press(swatch);
    swatch.onclick = () => panel.pickColor();
    const aligns = ALIGN.map(([a, d]) => {
      const b = button('', now.align === a, () => panel.apply({ align: a }), '', { left: 'Izquierda', center: 'Centro', right: 'Derecha' }[a]);
      b.innerHTML = icon(d);
      return b;
    });
    root.replaceChildren(
      el('div', { className: 'tp-bar' }, family, el('b'), stepper, el('b'), swatch, el('b'),
        button('N', now.bold, () => panel.apply({ bold: !now.bold }), 'tp-b', 'Negrita'),
        button('K', now.italic, () => panel.apply({ italic: !now.italic }), 'tp-i', 'Cursiva'), el('b'), ...aligns),
      list);
  };
  return {
    refresh: () => {
      if (root.hidden || root.contains(document.activeElement)) return;
      if (JSON.stringify([panel.style(), panel.color(), listOpen]) !== last) draw(); // only when something changed
    },
    toggle(open = root.hidden) { root.hidden = !open; listOpen = false; if (open) draw(); },
  };
}
