/** The Cardomen mark: a C that is a fish, and the name that goes with it. */
import { el } from './dom';

const FISH = '<svg class="fish" viewBox="21 36 141 129" aria-hidden="true"><path fill-rule="evenodd" d="M160 50C112 24 58 40 36 76L22 100L36 124C58 160 112 176 160 150L140 126C96 138 78 116 78 100S96 62 140 74ZM56 74a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z"/></svg>';

export function wordmark(): HTMLElement {
  const name = el('div', { className: 'wordmark', role: 'img', 'aria-label': 'Cardomen' });
  name.innerHTML = `${FISH}<span aria-hidden="true">ardomen</span>`;
  return name;
}
