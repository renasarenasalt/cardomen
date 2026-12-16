/** How a layer mixes with what is under it. The ids are the ones the 2D canvas uses. */
import type { Layer } from './board';

/** `f` mixes one channel: b is what is below, s is the layer. */
export const BLENDS = [
  { id: 'multiply', name: 'Multiplicar', f: 'return b * s;' },
  { id: 'darken', name: 'Oscurecer', f: 'return min(b, s);' },
  { id: 'color-burn', name: 'Subexponer color', f: 'return b >= 1.0 ? 1.0 : s <= 0.0 ? 0.0 : 1.0 - min(1.0, (1.0 - b) / s);' },
  { id: 'screen', name: 'Trama', f: 'return b + s - b * s;' },
  { id: 'lighten', name: 'Aclarar', f: 'return max(b, s);' },
  { id: 'color-dodge', name: 'Sobreexponer color', f: 'return b <= 0.0 ? 0.0 : s >= 1.0 ? 1.0 : min(1.0, b / (1.0 - s));' },
  { id: 'overlay', name: 'Superponer', f: 'return b <= 0.5 ? 2.0 * b * s : 1.0 - 2.0 * (1.0 - b) * (1.0 - s);' },
  { id: 'soft-light', name: 'Luz suave', f: 'float d = b <= 0.25 ? ((16.0 * b - 12.0) * b + 4.0) * b : sqrt(b); return s <= 0.5 ? b - (1.0 - 2.0 * s) * b * (1.0 - b) : b + (2.0 * s - 1.0) * (d - b);' },
  { id: 'hard-light', name: 'Luz fuerte', f: 'return s <= 0.5 ? 2.0 * b * s : 1.0 - 2.0 * (1.0 - b) * (1.0 - s);' },
  { id: 'difference', name: 'Diferencia', f: 'return abs(b - s);' },
] as const;
export type Blend = (typeof BLENDS)[number]['id'];

export const blendOf = (layer: Layer): Blend | undefined => BLENDS.find(b => b.id === layer.blend)?.id;
