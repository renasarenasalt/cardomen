/** Numbers in and out of the background removal model (IS-Net general use). */
export const SIDE = 1024;

/** RGBA pixels of a SIDE×SIDE picture to the model's input: channels first, centered on zero. */
export function toInput(rgba: Uint8ClampedArray): Float32Array {
  const count = rgba.length / 4;
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) out[c * count + i] = rgba[i * 4 + c] / 255 - 0.5;
  return out;
}

/** The model's answer stretched to 0–255, as the alpha of a white picture. */
export function toMask(prediction: Float32Array): Uint8ClampedArray<ArrayBuffer> {
  let low = Infinity, high = -Infinity;
  for (const v of prediction) { if (v < low) low = v; if (v > high) high = v; }
  const span = high - low || 1;
  const out = new Uint8ClampedArray(prediction.length * 4).fill(255);
  for (let i = 0; i < prediction.length; i++) out[i * 4 + 3] = ((prediction[i] - low) / span) * 255;
  return out;
}
