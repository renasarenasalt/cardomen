export type Point = { x: number; y: number };
export type Camera = { x: number; y: number; zoom: number };
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

export const screenToWorld = (c: Camera, p: Point): Point => ({ x: (p.x - c.x) / c.zoom, y: (p.y - c.y) / c.zoom });
export const worldToScreen = (c: Camera, p: Point): Point => ({ x: p.x * c.zoom + c.x, y: p.y * c.zoom + c.y });
export const panBy = (c: Camera, dx: number, dy: number): Camera => ({ ...c, x: c.x + dx, y: c.y + dy });

export function zoomAt(c: Camera, factor: number, at: Point): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.zoom * factor));
  const world = screenToWorld(c, at);
  return { zoom, x: at.x - world.x * zoom, y: at.y - world.y * zoom };
}
