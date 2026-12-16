/** Dominant colors of an image, from its RGBA pixels. */
export function palette(data: Uint8ClampedArray, n = 5): string[] {
  const buckets = new Map<number, [number, number, number, number]>(); // count, r, g, b sums
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const b = buckets.get(key) ?? [0, 0, 0, 0];
    b[0]++; b[1] += data[i]; b[2] += data[i + 1]; b[3] += data[i + 2];
    buckets.set(key, b);
  }
  const chosen: number[][] = [];
  for (const [count, r, g, b] of [...buckets.values()].sort((x, y) => y[0] - x[0])) {
    const color = [r / count, g / count, b / count];
    if (chosen.every(c => Math.hypot(c[0] - color[0], c[1] - color[1], c[2] - color[2]) > 40)) chosen.push(color);
    if (chosen.length === n) break;
  }
  return chosen.map(c => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`);
}

export type Family = 'rojo' | 'naranja' | 'verde' | 'azul' | 'violeta' | 'gris';

export function colorFamily(hex: string): Family {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), spread = max - Math.min(r, g, b);
  if (spread < 0.1) return 'gris';
  const sector = max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  const hue = sector * 60;
  if (hue < 15 || hue >= 340) return 'rojo';
  if (hue < 65) return 'naranja';
  if (hue < 170) return 'verde';
  if (hue < 255) return 'azul';
  return 'violeta';
}
