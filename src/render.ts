import 'pixi.js/unsafe-eval'; // lets Pixi run under the window's strict CSP
import 'pixi.js/gif';
import { kindOf } from './media';
import { loadPoster } from './thumbs';
import { GifSource, GifSprite } from 'pixi.js/gif';
import { Application, ColorMatrixFilter, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { getStroke, getStrokePoints } from 'perfect-freehand';
import { oneCap, STREAMLINE, uncross } from './outline';
import type { Item, Layer, PixelData, ShapeData, Source, StrokeData } from './board';
import { cardLines, PLAY, type CardInfo, type CardItem } from './cards';
import { gray } from './color';
import { blendOf, type Blend } from './blend';
import { blendFilter } from './blend-filter';
import { paintItem } from './paint';
import type { Ring } from './fill';
import { dashes } from './zone';
import { FONT, labelAt, outline, pixelRects } from './draw-shapes';
import { familyCss } from './text-style';
import { isLine } from './shapes';
import { readImage, sourceKey } from './store';
import { corners, rotateHandle } from './transform';
import type { Camera } from './camera';
import { boundsOf, type Rect } from './select';
import { canvasOf, DENSITY, TILE } from './raster';

/** Color of selection outlines; the theme sets it. */
let chosenColor = '#f4f1f6';
export const setSelectionColor = (color: string) => { chosenColor = color; };

export function drawStroke(g: Graphics, s: StrokeData) {
  const options = {
    size: s.size,
    thinning: s.pressure ? 0.7 : 0,
    smoothing: 0.5,
    streamline: STREAMLINE,
    simulatePressure: false,
    last: true,
  };
  g.clear();
  for (const points of uncross(s.points, s.size)) {
    const outline = getStroke(points, options);
    // Only a see-through color shows overlaps, so solid strokes skip the trimming.
    const shape = s.color.length > 7 && outline.length > 2
      ? oneCap(outline, getStrokePoints(points, options).at(-1)!.point as [number, number])
      : outline;
    if (shape.length > 2) g.poly(shape.flat()).fill(s.color);
    else g.circle(points[0][0], points[0][1], s.size / 2).fill(s.color);
  }
}

/**
 * Soft brushes and fills are painted on a canvas of their own and shown as a picture:
 * the same painter as the exported file, with no seams or triangle glitches.
 */
function painted(item: Item, detail: number): Sprite {
  const box = boundsOf([item])!;
  const pad = 2 + ('size' in item ? item.size : 0) * 0.3;
  const x = box.x - pad, y = box.y - pad, w = box.w + 2 * pad, h = box.h + 2 * pad;
  const scale = Math.min(detail, 2048 / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  g.translate(-x, -y);
  paintItem(g, item, { picture: () => null, card: () => { throw new Error('no cards here'); } });
  const sprite = new Sprite(Texture.from(canvas, true));
  sprite.position.set(x, y);
  sprite.scale.set(1 / scale);
  return sprite;
}
const unpaint = (sprite: Sprite) => sprite.destroy({ texture: true, textureSource: true });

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
    const text = new Text({ text: s.text, style: { fontFamily: familyCss(s.family), fontSize: s.font, fontWeight: s.bold ? '700' : '400', fontStyle: s.italic ? 'italic' : 'normal', fill: s.color, align: s.align ?? 'center', lineHeight: s.font * 1.25, wordWrap: wrap, wordWrapWidth: Math.max(40, s.w - 16) } });
    text.anchor.set(0.5);
    text.resolution = Math.min(4, devicePixelRatio * 2);
    const at = labelAt(s);
    text.position.set(at.x, at.y);
    node.addChild(text);
  }
  return node;
}

/** The video's still with a play button over it. */
function videoNode(info: CardInfo, still: Texture): Container {
  const node = new Container();
  node.addChild(new Graphics().roundRect(0, 0, info.w, info.h, 12).fill('#0d0e10'));
  const picture = new Sprite(still);
  const fit = Math.min(info.w / still.width, info.h / still.height);
  picture.setSize(still.width * fit, still.height * fit);
  picture.position.set((info.w - picture.width) / 2, (info.h - picture.height) / 2);
  const mask = new Graphics().roundRect(0, 0, info.w, info.h, 12).fill('#ffffff');
  picture.mask = mask;
  const x = info.w / 2, y = info.h / 2;
  node.addChild(picture, mask, new Graphics().circle(x, y, PLAY).fill({ color: '#000000', alpha: 0.55 })
    .poly([x - 7, y - 11, x + 12, y, x - 7, y + 11]).fill('#ffffff'));
  return node;
}

/** A GIF sprite shares its frames: passing destroy options would free them for every copy. */
const rasters = new WeakSet<Container>(); // nodes that own their texture
const drop = (node: Container) => (rasters.has(node) ? unpaint(node as Sprite) : node instanceof GifSprite ? node.destroy() : node.destroy({ children: true }));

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

export type Look = { mono: (item: Item) => boolean; card: (item: CardItem) => CardInfo; source: (item: CardItem) => Source };

const GIF_LIMIT = 25e6;

export async function createRenderer(host: HTMLElement) {
  const app = new Application();
  await app.init({ preference: 'webgl', useBackBuffer: true, resizeTo: host, backgroundAlpha: 0, antialias: true, autoDensity: true, resolution: devicePixelRatio });
  host.append(app.canvas);
  const world = new Container();
  app.stage.addChild(world);
  const live = new Graphics();
  const nodes = new Map<string, Container>();
  const textures = new Map<string, Texture>();
  const gifs = new Map<string, GifSource>(); // the ones that move
  const drawn = new Map<string, Item>(); // what each drawn node was made from
  const looks = new Map<string, string>(); // color mode and card text each node was drawn with
  const monochrome = new ColorMatrixFilter();
  monochrome.desaturate();
  let hidden: string | null = null; // label being typed
  const missing = new Set<string>();
  const selection = new Graphics();
  world.addChild(selection, live);
  const fence = new Graphics(); // the border of the zone, over everything
  let fenced: Ring[] = [];
  const drawFence = () => {
    fence.clear();
    if (!fenced.length) return;
    const px = 1 / world.scale.x;
    for (const [color, width] of [['#000000', 3], ['#ffffff', 1.4]] as const) {
      for (const [ax, ay, bx, by] of dashes(fenced, 6 * px, 4 * px)) fence.moveTo(ax, ay).lineTo(bx, by);
      fence.stroke({ color, width: width * px });
    }
  };
  world.addChild(fence);
  let wet: Sprite | null = null; // the soft stroke being drawn
  const dry = () => { if (wet) { unpaint(wet); wet = null; } };
  // Each layer is a group of its own, so that it can mix with the ones under it as a whole.
  const groups = new Map<string, { node: Container; blend?: Blend }>();
  let painting: Container = world; // where the stroke being drawn shows: its layer, if that one is blended
  function group(id: string, blend?: Blend) {
    let known = groups.get(id);
    if (!known) { known = { node: new Container() }; groups.set(id, known); world.addChild(known.node); }
    if (known.blend !== blend) {
      known.node.filters?.forEach(f => f.destroy());
      known.node.filters = blend ? [blendFilter(blend)] : [];
      known.blend = blend;
    }
    return known.node;
  }

  return {
    live,
    /** A tile that was read after it was first drawn needs drawing again. */
    invalidate(id: string) { drawn.delete(id); },
    /** A tile's canvas changed under the same picture: send it to the screen again. */
    touch(id: string) { const n = nodes.get(id); if (n instanceof Sprite) n.texture.source.update(); },
    /** Shows a soft or one-sided stroke while it is drawn. */
    wet(stroke: StrokeData) {
      dry();
      wet = painted({ kind: 'stroke', id: 'live', ...stroke }, world.scale.x);
      painting.addChild(wet);
    },
    clearLive() { live.clear(); dry(); },
    setCamera(c: Camera) {
      world.position.set(c.x, c.y);
      world.scale.set(c.zoom);
      drawFence();
    },
    zone(rings: Ring[] | null) {
      fenced = rings ?? [];
      drawFence();
      world.setChildIndex(fence, world.children.length - 1);
    },
    /** Loads an image once; rejects when it cannot be read. */
    async load(source: Source): Promise<Texture> {
      const key = sourceKey(source);
      const known = textures.get(key);
      if (known) return known;
      if (kindOf(source) === 'video') {
        const texture = Texture.from(await loadPoster(source));
        textures.set(key, texture);
        return texture;
      }
      const blob = await readImage(source);
      // Every frame is kept in memory, so a huge GIF stays still.
      if (blob.size <= GIF_LIMIT && (await blob.slice(0, 4).text()) === 'GIF8') {
        try {
          const gif = GifSource.from(await blob.arrayBuffer());
          const texture = gif.textures[0] as Texture;
          if (gif.totalFrames > 1) gifs.set(key, gif);
          textures.set(key, texture);
          return texture;
        } catch { /* shown as a still below */ }
      }
      const url = URL.createObjectURL(blob);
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
    sync(items: Item[], selected: Set<string> = new Set(), marquee: Rect | null = null, marks: { highlight?: string; editing?: string; layers?: Layer[]; active?: string } = {}, look?: Look) {
      if (hidden !== (marks.editing ?? null)) {
        for (const id of [hidden, marks.editing]) if (id) drawn.delete(id);
        hidden = marks.editing ?? null;
      }
      const ids = new Set(items.map(i => i.id));
      for (const [id, node] of nodes) if (!ids.has(id)) { drop(node); nodes.delete(id); drawn.delete(id); looks.delete(id); }
      const layers = marks.layers ?? [{ id: '', name: '' }];
      const inGroup = layers.map(l => group(l.id, blendOf(l)));
      const counts = layers.map(() => 0);
      items.forEach(item => {
        const at = Math.max(0, layers.findIndex(l => l.id === item.layer)), parent = inGroup[at], index = counts[at]++;
        let node = nodes.get(item.id);
        const info = item.kind === 'card' ? look?.card(item) : undefined;
        const source = item.kind === 'image' ? item.source : item.kind === 'card' && item.card === 'video' ? look?.source(item) : undefined;
        const texture = source ? textures.get(sourceKey(source)) : undefined;
        const broken = item.kind === 'image' && !texture && missing.has(sourceKey(item.source));
        const mono = look?.mono(item) ?? false;
        const signature = `${mono}${info ? JSON.stringify(info) : ''}${info && texture ? 'still' : ''}`;
        if (node && looks.get(item.id) !== signature) { drop(node); node = undefined; }
        // Swap the grey box for the picture once it arrives.
        if (node && item.kind === 'image' && texture && !(node instanceof Sprite)) { node.destroy(); node = undefined; }
        // Anything drawn has to be drawn again when it changes.
        if (node && item.kind !== 'image' && drawn.get(item.id) !== item) { drop(node); node = undefined; }
        if (!node) {
          const tone = <T extends { color: string; fill?: string }>(v: T): T => (mono ? { ...v, color: gray(v.color), fill: v.fill && gray(v.fill) } : v);
          if (item.kind === 'fill' || (item.kind === 'stroke' && (item.nib || item.clip))) {
            node = painted(mono ? { ...item, color: gray(item.color) } : item, 2);
            rasters.add(node);
          }
          else if (item.kind === 'stroke') { const g = new Graphics(); drawStroke(g, tone(item)); node = g; }
          else if (item.kind === 'pixels') { const g = new Graphics(); drawPixels(g, tone(item)); node = g; }
          else if (item.kind === 'shape') node = shapeNode(tone(item), item.id !== hidden);
          else if (item.kind === 'raster') {
            const tile = canvasOf(item);
            if (tile) {
              const sprite = new Sprite(Texture.from(tile, true));
              sprite.position.set(item.tx * TILE, item.ty * TILE);
              sprite.scale.set(1 / DENSITY);
              node = sprite;
              rasters.add(node);
            } else node = new Container();
          }
          else if (item.kind === 'card') node = !info ? new Container() : texture ? videoNode(info, texture) : cardNode(info);
          else if (texture) {
            const gif = gifs.get(sourceKey(item.source));
            node = gif ? new GifSprite({ source: gif }) : new Sprite(texture);
          }
          else node = new Graphics().rect(0, 0, 100, 100).fill('#2a2d32');
          if (mono && (item.kind === 'image' || item.kind === 'raster' || (item.kind === 'card' && texture))) node.filters = [monochrome];
          drawn.set(item.id, item);
          looks.set(item.id, signature);
          nodes.set(item.id, node);
          parent.addChild(node);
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
        if (node.parent !== parent) parent.addChild(node);
        parent.setChildIndex(node, index);
      });
      const active = layers.find(l => l.id === marks.active);
      painting = active && blendOf(active) ? inGroup[layers.indexOf(active)] : world;
      painting.addChild(live);
      inGroup.forEach((node, n) => world.setChildIndex(node, n));
      for (const [id, g] of groups) if (!layers.some(l => l.id === id)) { g.node.filters?.forEach(f => f.destroy()); g.node.destroy(); groups.delete(id); }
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
      if (painting === world) world.setChildIndex(live, world.children.length - 1);
      world.setChildIndex(fence, world.children.length - 1);
    },
  };
}
