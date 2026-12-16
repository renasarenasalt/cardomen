/** Small color helpers. */
const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export const hex = (r: number, g: number, b: number) => `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** The same lightness without the hue. */
export function gray(color: string): string {
  const [r, g, b] = channels(color);
  const v = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return hex(v, v, v) + color.slice(7);
}

/** Black or white, whichever reads on the given color. */
export function inkOn(color: string): string {
  const [r, g, b] = channels(color);
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? '#141517' : '#f2f3f5';
}

export type Hsv = { h: number; s: number; v: number };

/** What someone types as a color: six or three hex digits, with or without '#'. */
export function parseHex(text: string): string | null {
  let digits = text.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(digits)) digits = [...digits].map(d => d + d).join('');
  return /^[0-9a-f]{6}$/i.test(digits) ? `#${digits.toLowerCase()}` : null;
}

export function toHsv(color: string): Hsv {
  const [r, g, b] = channels(color).map(c => c / 255);
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const sixth = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: sixth * 60, s: v ? d / v : 0, v };
}

export function fromHsv({ h, s, v }: Hsv): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); };
  return hex(f(5), f(3), f(1));
}

/** Point on the wheel, measured from its centre in radii, y downwards. */
export const wheelAt = (x: number, y: number) => ({ h: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(x, y)) });
export const wheelSpot = ({ h, s }: { h: number; s: number }) => ({ x: Math.cos(h * Math.PI / 180) * s, y: Math.sin(h * Math.PI / 180) * s });

/** '#rrggbb' when solid, '#rrggbbaa' otherwise. */
export function withAlpha(color: string, a: number): string {
  const byte = Math.round(Math.max(0, Math.min(1, a)) * 255);
  return color.slice(0, 7) + (byte === 255 ? '' : byte.toString(16).padStart(2, '0'));
}
export const splitAlpha = (color: string) => ({ base: color.slice(0, 7), a: color.length > 7 ? parseInt(color.slice(7, 9), 16) / 255 : 1 });

/** Saturation/value triangle inside the hue ring, in units of its circle: pure hue, white, black. */
export const TRIANGLE: [number, number][] = [[1, 0], [-0.5, -Math.sqrt(3) / 2], [-0.5, Math.sqrt(3) / 2]];

export function triangleAt(x: number, y: number): { s: number; v: number } {
  const [[ax, ay], [bx, by], [cx, cy]] = TRIANGLE;
  const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  let a = Math.max(0, ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d);
  let b = Math.max(0, ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d);
  let c = Math.max(0, 1 - ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d - ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d);
  const sum = a + b + c || 1;
  a /= sum; b /= sum; c /= sum;
  const v = a + b;
  return { s: v > 1e-9 ? Math.min(1, a / v) : 0, v: Math.min(1, v) };
}

export function triangleSpot({ s, v }: { s: number; v: number }) {
  const weights = [s * v, v - s * v, 1 - v];
  return { x: weights.reduce((t, w, i) => t + w * TRIANGLE[i][0], 0), y: weights.reduce((t, w, i) => t + w * TRIANGLE[i][1], 0) };
}
