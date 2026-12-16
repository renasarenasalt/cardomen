type Props = Record<string, unknown>;

/** Small helper to build elements. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Node | string | null)[]) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('aria-') || key === 'role') node.setAttribute(key, String(value));
    else (node as unknown as Props)[key] = value;
  }
  node.append(...children.filter(c => c !== null));
  return node;
}

/** Turns a label into a text box; Enter or leaving keeps, Escape cancels. */
export function editName(label: HTMLElement, value: string, done: (name: string | null) => void) {
  const input = el('input', { value, className: 'rename', 'aria-label': 'Nombre' });
  let finished = false;
  const end = (keep: boolean) => { if (!finished) { finished = true; done(keep ? input.value : null); } };
  input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); };
  input.onblur = () => end(true);
  input.onclick = e => e.stopPropagation();
  label.replaceWith(input);
  input.select();
}

export function ago(time: number | undefined, now = Date.now()): string {
  if (!time) return '';
  const minutes = Math.floor((now - time) / 60000);
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 1440) return `hace ${Math.floor(minutes / 60)} h`;
  if (minutes < 2880) return 'ayer';
  return new Date(time).toLocaleDateString('es', { day: 'numeric', month: 'short' });
}
