/** Rubber-band selection: drag over empty space and everything the box touches is picked. */
const SKIP = 'figure, .thing, .folder, .cover, button, input, textarea, select, a, label';

export function marquee(
  host: HTMLElement,
  items: () => HTMLElement[],
  begin: (additive: boolean) => void,
  touch: (hit: number[]) => void,
) {
  host.addEventListener('pointerdown', down => {
    if (down.button !== 0 || (down.target as Element).closest(SKIP)) return;
    // Not on the scrollbar.
    const edge = host.getBoundingClientRect();
    if (down.clientX > edge.left + host.clientWidth || down.clientY > edge.top + host.clientHeight) return;
    const x0 = down.clientX, y0 = down.clientY;
    begin(down.ctrlKey || down.metaKey || down.shiftKey);
    let box: HTMLDivElement | null = null;
    const move = (e: PointerEvent) => {
      if (!box) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
        box = document.createElement('div');
        box.className = 'marquee';
        document.body.append(box);
        document.body.classList.add('marquee-on');
        getSelection()?.removeAllRanges();
      }
      const l = Math.min(x0, e.clientX), t = Math.min(y0, e.clientY), r = Math.max(x0, e.clientX), b = Math.max(y0, e.clientY);
      Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
      touch(items().flatMap((n, i) => {
        const q = n.getBoundingClientRect();
        return q.right >= l && q.left <= r && q.bottom >= t && q.top <= b ? [i] : [];
      }));
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      box?.remove();
      document.body.classList.remove('marquee-on');
      // The click that ends a drag must not clear what it just picked.
      if (box) addEventListener('click', e => e.stopPropagation(), { capture: true, once: true });
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  });
}
