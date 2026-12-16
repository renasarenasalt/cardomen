import { describe, it, expect } from 'vitest';
import { screenToWorld, worldToScreen, panBy, zoomAt, MIN_ZOOM, MAX_ZOOM } from '../src/camera';
const cam = { x: 10, y: 20, zoom: 2 };
describe('camera', () => {
  it('converts both ways', () => {
    expect(worldToScreen(cam, screenToWorld(cam, { x: 100, y: 50 }))).toEqual({ x: 100, y: 50 });
  });
  it('pans in screen pixels', () => expect(panBy(cam, 5, -5)).toEqual({ x: 15, y: 15, zoom: 2 }));
  it('keeps the point under the cursor fixed while zooming', () => {
    const at = { x: 300, y: 200 };
    const before = screenToWorld(cam, at);
    const after = screenToWorld(zoomAt(cam, 1.5, at), at);
    expect(after.x).toBeCloseTo(before.x); expect(after.y).toBeCloseTo(before.y);
  });
  it('clamps zoom', () => {
    expect(zoomAt(cam, 1000, { x: 0, y: 0 }).zoom).toBe(MAX_ZOOM);
    expect(zoomAt(cam, 0.0001, { x: 0, y: 0 }).zoom).toBe(MIN_ZOOM);
  });
});
