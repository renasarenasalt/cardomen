import 'pixi.js/unsafe-eval'; // lets Pixi run under the window's strict CSP
import { Application, ColorMatrixFilter, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { getStroke, getStrokePoints } from 'perfect-freehand';
import { oneCap } from './outline';
import type { Item, PixelData, ShapeData, Source, StrokeData } from './board';
import { cardLines, type CardInfo, type CardItem } from './cards';
import { gray } from './color';
import { FONT, labelAt, outline, pixelRects } from './draw-shapes';
import { isLine } from './shapes';
import { readImage, sourceKey } from './store';
import { corners, rotateHandle } from './transform';
import type { Camera } from './camera';
import { boundsOf, type Rect } from './select';

/** Color of selection outlines; the theme sets it. */
let chosenColor = '#f4f1f6';
export const setSelectionColor = (color: string) => { chosenColor = color; };

export function drawStroke(g: Graphics, s: StrokeData) {
  const options = {
    size: s.size,
    thinning: s.pressure ? 0.7 : 0,
    smoothing: 0.5,
    streamline: 0.4,
    simulatePressure: false,
    last: true,
  };
  const outline = getStroke(s.points, options);
  g.clear();
  // Only a see-through color shows overlaps, so solid strokes skip the trimming.
  const shape = s.color.length > 7 && outline.length > 2
    ? oneCap(outline, getStrokePoints(s.points, options).at(-1)!.point as [number, number])
    : outline;
  if (shape.length > 2) g.poly(shape.flat()).fill(s.color);
  else g.circle(s.points[0][0], s.points[0][1], s.size / 2).fill(s.color);
}

export function drawShape(g: Graphics, s: ShapeData, keep = false) {
  if (!keep) g.clear();
  if (s.shape === 'text') return;
  outline({
    moveTo: (x, y) => g.moveTo(x, y), lineTo: (x, y) => g.lineTo(x, y),
    ellipse: (x, y, rx, ry) => void g.ellipse(x, y, rx, ry), box: (x, y, w, h, r) => void g.roundRect(x, y, w, h, r),
  }, s);
  if (s.fill) g.fill(s.fill);
  g.stroke({ color: s.color, width: s.size, cap: 'round', join: 'round' });
}

export function drawPixels(g: Graphics, p: PixelData) {
  g.clear();
  pixelRects(p, (x, y, w, h) => void g.rect(x, y, w, h));
  g.fill(p.color);
}

function shapeNode(s: ShapeData, labelled: boolean): Container {
  const node = new Container(), g = new Graphics();
  drawShape(g, s);
  node.addChild(g);
  if (labelled && s.text) {
    const wrap = s.shape === 'rect' || s.shape === 'ellipse' || s.shape === 'diamond';
    const text = new Text({ text: s.text, style: { fontFamily: FONT, fontSize: s.font, fill: s.color, align: 'center', lineHeight: s.font * 1.25, wordWrap: wrap, wordWrapWidth: Math.max(40, s.w - 16) } });
    text.anchor.set(0.5);
    text.resolution = Math.min(4, devicePixelRatio * 2);
    const at = labelAt(s);
    text.position.set(at.x, at.y);
    node.addChild(text);
  }
  return node;
}

function cardNode(info: CardInfo): Container {
  const node = new Container();
  node.addChild(new Graphics().roundRect(0, 0, info.w, info.h, 12).fill(info.background));
  for (const line of cardLines(info)) {
    const text = new Text({ text: line.text, style: { fontFamily: FONT, fontSize: line.size, fill: line.color, fontWeight: line.bold ? '600' : '400' } });
    text.resolution = Math.min(4, devicePixelRatio * 2);
    text.position.set(line.x, line.y);
    node.addChild(text);
  }
  return node;
}

export type Look = { mono: (item: Item) => boolean; card: (item: CardItem) => CardInfo };

export async function createRenderer(host: HTMLElement) {
  const app = new Application();
  await app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, autoDensity: true, resolution: devicePixelRatio });
  host.append(app.canvas);
  const world = new Container();
  app.stage.addChild(world);
  const live = new Graphics();
  const nodes = new Map<string, Container>();
  const textures = new Map<string, Texture>();
  const drawn = new Map<string, Item>(); // what each drawn node was made from
  const looks = new Map<string, string>(); // color mode and card text each node was drawn with
  const monochrome = new ColorMatrixFilter();
  monochrome.desaturate();
  let hidden: string | null = null; // label being typed
  const missing = new Set<string>();
  const selection = new Graphics();
  world.addChild(selection, live);

  return {
    live,
    setCamera(c: Camera) {
      world.position.set(c.x, c.y);
      world.scale.set(c.zoom);
    },
    /** Loads an image once; rejects when it cannot be read. */
    async load(source: Source): Promise<Texture> {
      const key = sourceKey(source);
      const known = textures.get(key);
      if (known) return known;
      const url = URL.createObjectURL(await readImage(source));
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const texture = Texture.from(img);
        textures.set(key, texture);
        return texture;
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    /** Shows a box for images that could not be loaded. */
    markMissing(source: Source) { missing.add(sourceKey(source)); },
    sync(items: Item[], selected: Set<string> = new Set(), marquee: Rect | null = null, marks: { highlight?: string; editing?: string } = {}, look?: Look) {
      if (hidden !== (marks.editing ?? null)) {
        for (const id of [hidden, marks.editing]) if (id) drawn.delete(id);
        hidden = marks.editing ?? null;
      }
      const ids = new Set(items.map(i => i.id));
      for (const [id, node] of nodes) if (!ids.has(id)) { node.destroy({ children: true }); nodes.delete(id); drawn.delete(id); looks.delete(id); }
      items.forEach((item, index) => {
        let node = nodes.get(item.id);
        const texture = item.kind === 'image' ? textures.get(sourceKey(item.source)) : undefined;
        const broken = item.kind === 'image' && !texture && missing.has(sourceKey(item.source));
        const mono = look?.mono(item) ?? false;
        const info = item.kind === 'card' ? look?.card(item) : undefined;
        const signature = `${mono}${info ? JSON.stringify(info) : ''}`;
        if (node && looks.get(item.id) !== signature) { node.destroy({ children: true }); node = undefined; }
        // Swap the grey box for the picture once it arrives.
        if (node && texture && !(node instanceof Sprite)) { node.destroy(); node = undefined; }
        // Anything drawn has to be drawn again when it changes.
        if (node && item.kind !== 'image' && drawn.get(item.id) !== item) { node.destroy({ children: true }); node = undefined; }
        if (!node) {
          const tone = <T extends { color: string; fill?: string }>(v: T): T => (mono ? { ...v, color: gray(v.color), fill: v.fill && gray(v.fill) } : v);
          if (item.kind === 'stroke') { const g = new Graphics(); drawStroke(g, tone(item)); node = g; }
          else if (item.kind === 'pixels') { const g = new Graphics(); drawPixels(g, tone(item)); node = g; }
          else if (item.kind === 'shape') node = shapeNode(tone(item), item.id !== hidden);
          else if (item.kind === 'card') node = info ? cardNode(info) : new Container();
          else if (texture) node = new Sprite(texture);
          else node = new Graphics().rect(0, 0, 100, 100).fill('#2a2d32');
          if (mono && item.kind === 'image') node.filters = [monochrome];
          drawn.set(item.id, item);
          looks.set(item.id, signature);
          nodes.set(item.id, node);
          world.addChild(node);
        }
        if (broken && node instanceof Graphics) node.clear().rect(0, 0, 100, 100).fill('#3a2224').moveTo(30, 30).lineTo(70, 70).moveTo(70, 30).lineTo(30, 70).stroke({ color: '#ff8a7a', width: 3 });
        if (item.kind === 'image') {
          const flip = item.flip ? -1 : 1;
          if (node instanceof Sprite) {
            node.anchor.set(0.5);
            node.setSize(item.w, item.h);
            node.scale.x = Math.abs(node.scale.x) * flip;
          } else { node.pivot.set(50, 50); node.scale.set(item.w / 100, item.h / 100); }
          node.position.set(item.x + item.w / 2, item.y + item.h / 2);
          node.rotation = item.rot ?? 0;
        }
        if (item.kind === 'card' && info) {
          node.position.set(item.x, item.y);
          node.scale.set(item.w / info.w, item.h / info.h);
        }
        world.setChildIndex(node, index);
      });
      const chosen = items.filter(i => selected.has(i.id));
      selection.clear();
      // Lines and handles keep the same size on screen at any zoom.
      const px = 1 / world.scale.x;
      const line = { color: chosenColor, width: 2 * px };
      const handle = (p: { x: number; y: number }) => selection.circle(p.x, p.y, 6 * px).fill('#000000').stroke(line);
      const one = chosen.length === 1 ? chosen[0] : null;
      const only = one?.kind === 'image' ? one : null;
      const target = items.find(i => i.id === marks.highlight);
      if (target && (target.kind === 'image' || target.kind === 'shape' || target.kind === 'card')) selection.poly(corners(target).flatMap(p => [p.x, p.y])).stroke({ color: chosenColor, width: 3 * px, alpha: 0.7 });
      if (one && isLine(one)) {
        handle({ x: one.x, y: one.y });
        handle({ x: one.x + one.w, y: one.y + one.h });
      } else if (one?.kind === 'shape' || one?.kind === 'card') {
        selection.poly(corners(one).flatMap(p => [p.x, p.y])).stroke(line);
        for (const p of corners(one)) handle(p);
      } else if (only) {
        const points = corners(only), top = rotateHandle(only, 28 * px);
        selection.poly(points.flatMap(p => [p.x, p.y])).stroke(line);
        const mid = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
        selection.moveTo(mid.x, mid.y).lineTo(top.x, top.y).stroke(line);
        for (const p of [...points, top]) handle(p);
      } else if (chosen.length) {
        for (const item of chosen) if (item.kind === 'image') selection.poly(corners(item).flatMap(p => [p.x, p.y])).stroke({ color: chosenColor, width: px, alpha: 0.6 });
        const box = boundsOf(chosen)!;
        selection.rect(box.x, box.y, box.w, box.h).stroke(line);
        for (const p of corners(box)) handle(p);
      }
      if (marquee) {
        selection.rect(Math.min(marquee.x, marquee.x + marquee.w), Math.min(marquee.y, marquee.y + marquee.h), Math.abs(marquee.w), Math.abs(marquee.h))
          .fill({ color: chosenColor, alpha: 0.1 }).stroke({ color: chosenColor, width: px });
      }
      world.setChildIndex(selection, world.children.length - 1);
      world.setChildIndex(live, world.children.length - 1);
    },
  };
}
