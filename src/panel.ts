export const DEFAULT_WIDTH = 440;
const MIN = 320, CANVAS_MIN = 320;

/** Panel width that fits in `room` (canvas plus panel). */
export const clampPanel = (width: number, room: number) => Math.round(Math.max(MIN, Math.min(width, room - CANVAS_MIN)));

/** Widest if it is not already, otherwise back to the width it had. */
export function toggleWidth(current: number, previous: number, room: number) {
  const max = clampPanel(Infinity, room);
  if (current < max) return max;
  return clampPanel(previous < max ? previous : DEFAULT_WIDTH, room);
}
