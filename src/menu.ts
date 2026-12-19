import { shownKeys } from './store';

export type Command = {
  label: string; keys?: string; danger?: boolean; confirm?: string; disabled?: boolean;
  run?: () => void; sub?: Command[];
} | null;

/** Closes the menu and every submenu. */
export function closeMenu(menu: HTMLElement) {
  menu.hidden = true;
  document.querySelectorAll('.submenu').forEach(s => s.remove());
}

function place(node: HTMLElement, x: number, y: number, leftOf?: number) {
  // A submenu that does not fit on the right opens on the left of its parent.
  if (x + node.offsetWidth > innerWidth - 4 && leftOf !== undefined) x = leftOf - node.offsetWidth;
  node.style.left = `${Math.max(4, Math.min(x, innerWidth - node.offsetWidth - 4))}px`;
  node.style.top = `${Math.max(4, Math.min(y, innerHeight - node.offsetHeight - 4))}px`;
}

function fill(root: HTMLElement, node: HTMLElement, commands: Command[], depth: number) {
  const closeDeeper = () => document.querySelectorAll<HTMLElement>('.submenu').forEach(s => { if (Number(s.dataset.depth) > depth) s.remove(); });
  node.replaceChildren(...commands.map(c => {
    if (!c) return document.createElement('hr');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    button.disabled = !!c.disabled;
    if (c.danger) button.className = 'danger';
    const label = document.createElement('span'), keys = document.createElement('kbd');
    label.textContent = c.label;
    keys.textContent = c.sub ? '›' : c.keys ? shownKeys(c.keys) : '';
    button.append(label, keys);
    const openSub = () => {
      closeDeeper();
      if (!c.sub || c.disabled) return;
      const sub = document.createElement('div');
      sub.className = 'menu submenu';
      sub.setAttribute('role', 'menu');
      sub.dataset.depth = String(depth + 1);
      document.body.append(sub);
      fill(root, sub, c.sub, depth + 1);
      const r = button.getBoundingClientRect();
      place(sub, r.right + 2, r.top - 5, r.left - 2);
    };
    button.onpointerenter = openSub;
    button.onclick = () => {
      if (c.sub) return openSub();
      // Deleting asks for a second click.
      if (c.confirm && label.textContent !== c.confirm) { label.textContent = c.confirm; return; }
      closeMenu(root);
      c.run?.();
    };
    return button;
  }));
}

/** A menu at a window position, kept inside the window. */
export function showMenu(menu: HTMLElement, x: number, y: number, commands: Command[]) {
  closeMenu(menu);
  fill(menu, menu, commands, 0);
  menu.hidden = false;
  place(menu, x, y);
}
