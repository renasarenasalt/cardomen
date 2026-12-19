/** Paints canvas items with the 2D context: thumbnails, exports and flattened layers. */
import { getStroke } from 'perfect-freehand';
import { STREAMLINE } from './outline';
import type { Item } from './board';
import { FONT, labelAt, outline, pixelRects } from './draw-shapes';
import { blendOf } from './blend';
import type { Layer } from './board';
import { gray } from './color';
import type { FillData, Ring } from './fill';
import { mapRings } from './zone';
import { alphaOf, paintNib } from './nib';
import { cardLines, type CardInfo } from './cards';
import { canvasOf, TILE } from './raster';

export type PaintContext = {
  picture: (item: Extract<Item, { kind: 'image' }>) => CanvasImageSource | null;
  card: (item: Extract<Item, { kind: 'card' }>) => CardInfo;
  still?: (item: Extract<Item, { kind: 'card' }>) => HTMLImageElement | null;
  mono?: (item: Item) => boolean;
};

/** Closed outlines as one path. */
export function ringsPath(g: CanvasRenderingContext2D, rings: Ring[]) {
  g.beginPath();
  for (const ring of rings) {
    ring.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  }
}

export function paintFill(g: CanvasRenderingContext2D, f: FillData, color: string) {
  g.fillStyle = color;
  ringsPath(g, mapRings(f.rings, (x, y) => [f.x + x * f.w, f.y + y * f.h]));
  g.fill('evenodd');
}

/** Items in their stacking order, each blended layer mixed in as one sheet. */
export function paintAll(g: CanvasRenderingContext2D, items: Item[], env: Parameters<typeof paintItem>[2], layerOf: (i: Item) => Layer) {
  for (let n = 0; n < items.length;) {
    const layer = layerOf(items[n]), blend = blendOf(layer);
    if (!blend) { paintItem(g, items[n++], env); continue; }
    const sheet = document.createElement('canvas');
    sheet.width = g.canvas.width;
    sheet.height = g.canvas.height;
    const s = sheet.getContext('2d')!;
    s.setTransform(g.getTransform());
    while (n < items.length && layerOf(items[n]).id === layer.id) paintItem(s, items[n++], env);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = blend;
    g.drawImage(sheet, 0, 0);
    g.restore();
  }
}

export function paintItem(g: CanvasRenderingContext2D, item: Item, env: PaintContext) {
  const mono = env.mono?.(item) ?? false;
  const tone = (color: string) => (mono ? gray(color) : color);
  g.save();
  if (item.kind === 'stroke' && item.clip) {
    ringsPath(g, item.clip);
    g.clip('evenodd');
  }
  if (mono) g.filter = 'grayscale(1)';
  if (item.kind === 'image') {
    g.translate(item.x + item.w / 2, item.y + item.h / 2);
    g.rotate(item.rot ?? 0);
    if (item.flip) g.scale(-1, 1);
    const picture = env.picture(item);
    if (picture) g.drawImage(picture, -item.w / 2, -item.h / 2, item.w, item.h);
    else { g.fillStyle = '#2a2d32'; g.fillRect(-item.w / 2, -item.h / 2, item.w, item.h); }
  } else if (item.kind === 'card') {
    const info = env.card(item);
    g.translate(item.x, item.y);
    g.scale(item.w / info.w, item.h / info.h);
    g.fillStyle = info.background;
    g.beginPath();
    g.roundRect(0, 0, info.w, info.h, 12);
    g.fill();
    const still = env.still?.(item);
    if (still) {
      g.clip();
      g.fillStyle = '#0d0e10';
      g.fillRect(0, 0, info.w, info.h);
      const fit = Math.min(info.w / still.naturalWidth, info.h / still.naturalHeight);
      const w = still.naturalWidth * fit, h = still.naturalHeight * fit;
      g.drawImage(still, (info.w - w) / 2, (info.h - h) / 2, w, h);
    } else {
      g.textBaseline = 'top';
      for (const line of cardLines(info)) {
        g.font = `${line.bold ? '600 ' : ''}${line.size}px ${FONT}`;
        g.fillStyle = tone(line.color);
        g.fillText(line.text, line.x, line.y);
      }
    }
  } else if (item.kind === 'pixels') {
    g.fillStyle = tone(item.color);
    pixelRects(item, (x, y, w, h) => g.fillRect(x, y, w, h));
  } else if (item.kind === 'shape') {
    g.strokeStyle = tone(item.color);
    g.lineWidth = item.size;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    outline({
      moveTo: (x, y) => g.moveTo(x, y), lineTo: (x, y) => g.lineTo(x, y),
      ellipse: (x, y, rx, ry) => { g.moveTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, 7); },
      box: (x, y, w, h, r) => g.roundRect(x, y, w, h, r),
    }, item);
    if (item.fill) { g.fillStyle = tone(item.fill); g.fill(); }
    g.stroke();
    if (item.text) {
      const lines = item.text.split('\n'), at = labelAt(item);
      g.fillStyle = tone(item.color);
      g.font = `${item.font}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      lines.forEach((line, i) => g.fillText(line, at.x, at.y + (i - (lines.length - 1) / 2) * item.font * 1.25));
    }
  } else if (item.kind === 'raster') {
    const tile = canvasOf(item);
    if (tile) g.drawImage(tile, item.tx * TILE, item.ty * TILE, TILE, TILE);
  } else if (item.kind === 'fill') {
    paintFill(g, item, tone(item.color));
  } else if (item.nib) {
    g.globalAlpha *= alphaOf(item.color);
    paintNib(g, { ...item, color: tone(item.color.slice(0, 7)) });
  } else {
    const shape = getStroke(item.points, { size: item.size, thinning: item.pressure ? 0.7 : 0, smoothing: 0.5, streamline: STREAMLINE, simulatePressure: false, last: true });
    g.fillStyle = tone(item.color);
    g.beginPath();
    if (shape.length > 2) shape.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    else g.arc(item.points[0][0], item.points[0][1], item.size / 2, 0, 7);
    g.fill();
  }
  g.restore();
}
