/** The school of fish on the greeting: it swims in once and stays. */
import { el } from './dom';

/** x, y, size, lean in degrees, striped. Every fish faces right, along an arch. */
const FISH: [number, number, number, number, boolean?][] = [
  [218, 640, .72, -34], [243, 562, 1, -30], [322, 578, .92, -32], [428, 548, .76, -20],
  [323, 449, 1, -26], [373, 489, 1.02, -22, true], [488, 489, .94, -8], [458, 385, 1.02, -14],
  [508, 430, 1.16, -6], [601, 389, 1.04, 6], [619, 474, 1.02, 12, true], [637, 533, 1.08, 14],
  [717, 437, .88, 24], [756, 506, 1.04, 26], [762, 573, .86, 34], [810, 480, .78, 38],
];

const BODY = 'M-44-6C-34-11-26-15-16-17L-12-27C-2-27 6-23 12-19C38-18 56-10 67 0C54 12 32 19 8 19L-6 29L-13 18C-27 16-36 11-44 6L-73 21C-66 11-63 5-63 0C-63-5-66-11-73-21Z';
const GILL = 'M32-15C24-6 24 8 32 17';
const STRIPE = 'M-40 1C-14-4 10-5 27-4';

export function shoal(): HTMLElement {
  const box = el('div', { className: 'shoal', 'aria-hidden': 'true' });
  const fish = FISH.map(([x, y, size, lean, striped], n) =>
    `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${size * .84})"><g class="fin" style="--n:${n}">`
    + `<path class="under" d="${BODY}" transform="translate(2.5 4)"/><path class="skin" d="${BODY}"/>`
    + `<path class="cut" d="${GILL}"/>${striped ? `<path class="cut" d="${STRIPE}"/>` : ''}<circle class="eye" cx="47" cy="-4" r="3.2"/></g></g>`);
  box.innerHTML = `<svg viewBox="150 345 715 330">${fish.join('')}</svg>`;
  return box;
}
