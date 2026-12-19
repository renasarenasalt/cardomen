import type { Point } from './camera';
import type { Activity } from './activity';
import type { Cell } from './pixels';
import type { Blend } from './blend';
import { fillHit, insideRings, type FillData, type Ring } from './fill';
import { translate } from './select';
import { reroute, type Shape } from './shapes';
import { eraseStroke } from './erase';
import { contains } from './transform';

export type StrokeData = { color: string; size: number; pressure: boolean; points: [number, number, number][]; nib?: 'soft' | 'side'; clip?: Ring[] };
export type Source = { kind: 'file'; name: string } | { kind: 'link'; url: string; page: string; title: string };
/** `float` marks a picture lifted from a pixel layer, waiting to be painted back. */
export type ImageData = { source: Source; x: number; y: number; w: number; h: number; rot?: number; flip?: boolean; float?: boolean };
export type ShapeData = {
  shape: 'rect' | 'ellipse' | 'diamond' | 'line' | 'arrow' | 'text';
  x: number; y: number; w: number; h: number; color: string; size: number; font: number;
  text?: string; from?: string; to?: string; fill?: string;
  /** How a free text is set; labels inside shapes keep the plain style. */
  family?: string; bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right';
};
/** A note or a file that is not a picture. `ref` is the note id or the file name. */
export type CardData = { card: 'note' | 'video' | 'audio' | 'pdf'; ref: string; title: string; text?: string; x: number; y: number; w: number; h: number };
/** A pixel layer holds painted tiles instead of objects. */
export type Layer = { id: string; name: string; hidden?: boolean; locked?: boolean; mono?: boolean; blend?: Blend; raster?: boolean };
export const BASE_LAYER = 'base';
/** Cells are grid positions from (x, y), each `cell` wide. */
export type PixelData = { color: string; x: number; y: number; cell: number; cells: Cell[] };
/** Items without a layer belong to the first one. */
export type Item = { id: string; layer?: string } & (
  ({ kind: 'stroke' } & StrokeData) | ({ kind: 'image' } & ImageData) | ({ kind: 'shape' } & ShapeData) | ({ kind: 'pixels' } & PixelData)
  | ({ kind: 'card' } & CardData) | ({ kind: 'fill' } & FillData) | ({ kind: 'raster' } & { tx: number; ty: number; data: string }));

function distToSegment(p: Point, a: number[], b: number[]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / len)) : 0;
  return Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * dy);
}

export function strokeHit(s: StrokeData, p: Point, radius: number): boolean {
  // Paint held to a zone is not there outside it.
  if (s.clip && !insideRings(s.clip, p.x, p.y)) return false;
  const reach = radius + s.size / 2;
  return s.points.some((a, n) => distToSegment(p, a, s.points[n + 1] ?? a) <= reach);
}

/** The eraser takes a shape by its outline, not by its empty middle. */
export function shapeHit(s: Shape, p: Point, radius: number): boolean {
  const reach = radius + s.size / 2;
  if (s.shape === 'line' || s.shape === 'arrow') return distToSegment(p, [s.x, s.y], [s.x + s.w, s.y + s.h]) <= reach;
  if (s.shape === 'text') return p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h;
  const rx = s.w / 2 || 1, ry = s.h / 2 || 1, dx = p.x - s.x - s.w / 2, dy = p.y - s.y - s.h / 2;
  const u = Math.abs(dx) / rx, v = Math.abs(dy) / ry;
  const k = s.shape === 'ellipse' ? Math.hypot(u, v) : s.shape === 'diamond' ? u + v : Math.max(u, v);
  return Math.abs(k - 1) * Math.min(rx, ry) <= reach;
}

export type Snapshot = { items: Item[]; layers: Layer[] };
/** What changed between two states of a drawing, as sent between the people in a room. */
export type Op = { put?: Item[]; del?: string[]; order?: string[]; layers?: Layer[] };
/** Undo steps kept while a drawing is shared, so each change from others stays cheap to fold in. */
const SHARED_STEPS = 100;

export function validItem(i: any): i is Item {
  if (!i || typeof i.id !== 'string') return false;
  return (i.kind === 'stroke' && Array.isArray(i.points) && i.points.length > 0 && (!i.clip || Array.isArray(i.clip))) || (i.kind === 'image' && !!i.source?.kind)
    || (i.kind === 'shape' && typeof i.shape === 'string' && Number.isFinite(i.x + i.y + i.w + i.h))
    || (i.kind === 'pixels' && Array.isArray(i.cells) && i.cell > 0)
    || (i.kind === 'card' && typeof i.card === 'string' && Number.isFinite(i.x + i.y + i.w + i.h))
    || (i.kind === 'raster' && Number.isInteger(i.tx) && Number.isInteger(i.ty) && typeof i.data === 'string' && i.data.startsWith('data:image/png'))
    || (i.kind === 'fill' && typeof i.color === 'string' && Array.isArray(i.rings) && Number.isFinite(i.x + i.y + i.w + i.h));
}

/** Replaces what is listed, drops what was removed and adds only what nobody had. */
function fold<T extends { id: string }>(list: T[], put: T[], gone: Set<string>, known: Set<string>): T[] {
  const byId = new Map(put.map(p => [p.id, p]));
  const kept = list.filter(x => !gone.has(x.id)).map(x => byId.get(x.id) ?? x);
  const has = new Set(list.map(x => x.id));
  return [...kept, ...put.filter(p => !has.has(p.id) && !known.has(p.id))];
}

export class Board {
  items: Item[] = [];
  /** Bottom first. There is always at least one. */
  layers: Layer[] = [{ id: BASE_LAYER, name: 'Capa 1' }];
  /** Where new things go; not part of undo. */
  active = BASE_LAYER;
  /** Time spent per area; not part of undo. */
  activity: Activity = {};
  private history: Snapshot[] = [];

  private future: Snapshot[] = [];

  /** Folds in someone else's change. The undo steps get it too, so undoing only undoes one's own. */
  applyRemote(op: Op) {
    const items = new Set(this.items.map(i => i.id)), layers = new Set(this.layers.map(l => l.id));
    const put = op.put ?? [], del = new Set(op.del);
    const goneLayers = new Set(op.layers ? this.layers.filter(l => !op.layers!.some(n => n.id === l.id)).map(l => l.id) : []);
    const rank = op.order && new Map(op.order.map((id, n) => [id, n]));
    const apply = (s: Snapshot, knownItems: Set<string>, knownLayers: Set<string>): Snapshot => {
      let nextLayers = s.layers;
      if (op.layers) {
        nextLayers = fold(s.layers, op.layers, goneLayers, knownLayers);
        const order = new Map(op.layers.map((l, n) => [l.id, n]));
        nextLayers = [...nextLayers].sort((a, b) => (order.get(a.id) ?? op.layers!.length) - (order.get(b.id) ?? op.layers!.length));
        if (!nextLayers.length) nextLayers = s.layers;
      }
      let nextItems = fold(s.items, put, del, knownItems);
      if (rank) nextItems = [...nextItems].sort((a, b) => (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size));
      return { items: reroute(this.sorted(nextItems, nextLayers)), layers: nextLayers };
    };
    const older = (s: Snapshot) => apply(s, items, layers);
    this.history = this.history.slice(-SHARED_STEPS).map(older);
    this.future = this.future.map(older);
    this.restore(apply(this.snapshot(), new Set(), new Set()));
  }

  private snapshot(): Snapshot { return { items: this.items, layers: this.layers }; }

  private save() { this.history.push(this.snapshot()); this.future = []; }

  layerOf(item: Item): Layer { return this.layers.find(l => l.id === item.layer) ?? this.layers[0]; }

  itemsOf(layerId: string): Item[] { return this.items.filter(i => this.layerOf(i).id === layerId); }

  /** Items are kept in painting order: by layer, then by their own order. */
  private sorted(items: Item[], layers = this.layers): Item[] {
    const rank = new Map(layers.map((l, n) => [l.id, n]));
    return [...items].sort((a, b) => (rank.get(a.layer ?? layers[0].id) ?? 0) - (rank.get(b.layer ?? layers[0].id) ?? 0));
  }

  private commit(items: Item[]) { this.items = reroute(this.sorted(items)); }

  visible(): Item[] { return this.layers.some(l => l.hidden) ? this.items.filter(i => !this.layerOf(i).hidden) : this.items; }

  /** What the pointer can pick, move or erase. */
  touchable(): Item[] {
    // Painted tiles are not objects: they are not picked, moved or selected.
    return this.items.filter(i => { const l = this.layerOf(i); return i.kind !== 'raster' && !l.hidden && !l.locked; });
  }

  /** The painted tiles that can be edited right now. */
  tiles(): Extract<Item, { kind: 'raster' }>[] {
    return this.items.filter((i): i is Extract<Item, { kind: 'raster' }> => { const l = i.kind === 'raster' ? this.layerOf(i) : null; return !!l && !l.hidden && !l.locked; });
  }

  /** Puts painted tiles in a layer, or takes them out when `data` is null: one undo step. */
  setTiles(layer: string, tiles: { id: string; tx: number; ty: number; data: string | null }[], fresh = true) {
    if (fresh) this.save();
    const byId = new Map(tiles.map(t => [t.id, t]));
    const kept = this.items.flatMap((i): Item[] => {
      const t = byId.get(i.id);
      if (!t) return [i];
      return t.data === null ? [] : [{ ...i, data: t.data } as Item];
    });
    const had = new Set(this.items.map(i => i.id));
    const added = tiles.filter(t => t.data !== null && !had.has(t.id)).map((t): Item => ({ kind: 'raster', id: t.id, layer, tx: t.tx, ty: t.ty, data: t.data! }));
    this.commit([...kept, ...added]);
  }

  /** Adds ready-made items to the drawing. No undo step: call checkpoint() first. */
  putItems(items: Item[]) { this.commit([...this.items, ...items]); }

  /** Removes items. No undo step: call checkpoint() first. */
  discard(ids: string[]) { const gone = new Set(ids); this.commit(this.items.filter(i => !gone.has(i.id))); }

  /** A layer's objects become painted tiles, in one undo step. */
  convertLayer(id: string, gone: string[], tiles: { id: string; tx: number; ty: number; data: string }[]) {
    this.layers = this.layers.map(l => (l.id === id ? { ...l, raster: true } : l));
    const out = new Set(gone);
    this.commit([...this.items.filter(i => !out.has(i.id)), ...tiles.map((t): Item => ({ kind: 'raster', id: t.id, layer: id, tx: t.tx, ty: t.ty, data: t.data }))]);
  }

  isMono(item: Item): boolean { return !!this.layerOf(item).mono; }

  private add(item: Item): Item {
    this.save();
    const layer = this.layers.some(l => l.id === this.active) ? this.active : this.layers[0].id;
    const placed = { ...item, layer } as Item;
    this.commit([...this.items, placed]);
    return this.items.find(i => i.id === item.id)!;
  }

  addStroke(data: StrokeData): Item { return this.add({ kind: 'stroke', id: crypto.randomUUID(), ...data }); }
  addImage(data: ImageData): Item { return this.add({ kind: 'image', id: crypto.randomUUID(), ...data }); }
  addShape(data: ShapeData): Item { return this.add({ kind: 'shape', id: crypto.randomUUID(), ...data }); }
  addPixels(data: PixelData): Item { return this.add({ kind: 'pixels', id: crypto.randomUUID(), ...data }); }
  /** A bucket fill goes under its layer's lines, or on top when it covers something drawn. */
  addFill(data: FillData, under: boolean): Item {
    if (!under) return this.add({ kind: 'fill', id: crypto.randomUUID(), ...data });
    this.save();
    const layer = this.layers.some(l => l.id === this.active) ? this.active : this.layers[0].id;
    const item: Item = { kind: 'fill', id: crypto.randomUUID(), layer, ...data };
    this.commit([item, ...this.items]);
    return this.items.find(i => i.id === item.id)!;
  }
  addCard(data: CardData): Item { return this.add({ kind: 'card', id: crypto.randomUUID(), ...data }); }

  /** Adds ready-made items to the active layer, in one undo step. */
  paste(items: Item[]): Item[] {
    this.save();
    const layer = this.layers.some(l => l.id === this.active) ? this.active : this.layers[0].id;
    this.commit([...this.items, ...items.map(i => ({ ...i, layer }) as Item)]);
    const ids = new Set(items.map(i => i.id));
    return this.items.filter(i => ids.has(i.id));
  }

  imageAt(p: Point) {
    return [...this.items].reverse().find(
      (i): i is Extract<Item, { kind: 'image' }> =>
        i.kind === 'image' && contains(i, p),
    );
  }

  /** Call once when a drag starts, so the whole drag undoes in one step. */
  checkpoint() { this.save(); }

  update(id: string, patch: Partial<ImageData> | Partial<ShapeData> | Partial<CardData>) {
    this.items = reroute(this.items.map(i => (i.id === id && (i.kind === 'image' || i.kind === 'shape' || i.kind === 'card') ? ({ ...i, ...patch } as Item) : i)));
  }

  /** Swaps in changed items by id. No undo step: call checkpoint() first. */
  patch(changed: Item[]) {
    const byId = new Map(changed.map(i => [i.id, i]));
    this.items = reroute(this.items.map(i => byId.get(i.id) ?? i));
  }

  /** Replaces some items with one, where the topmost of them was. */
  replace(ids: string[], item: ImageData, layer: string): Item {
    this.save();
    const gone = new Set(ids);
    const added = { kind: 'image', id: crypto.randomUUID(), layer, ...item } as Item;
    this.commit([...this.items.filter(i => !gone.has(i.id)), added]);
    return added;
  }

  reorder(ids: string | string[], to: 'front' | 'back') {
    const chosen = new Set([ids].flat());
    const moved = this.items.filter(i => chosen.has(i.id));
    if (!moved.length) return;
    this.save();
    const rest = this.items.filter(i => !chosen.has(i.id));
    this.commit(to === 'front' ? [...rest, ...moved] : [...moved, ...rest]);
  }

  // ---- layers ----
  private freeName() {
    let n = this.layers.length + 1;
    while (this.layers.some(l => l.name === `Capa ${n}`)) n++;
    return `Capa ${n}`;
  }

  /** A new empty layer above the active one, which it replaces as active. */
  addLayer(name = this.freeName(), raster = false): Layer {
    this.save();
    const layer: Layer = { id: crypto.randomUUID(), name, ...(raster ? { raster: true } : {}) };
    const at = this.layers.findIndex(l => l.id === this.active);
    this.layers = [...this.layers.slice(0, at + 1), layer, ...this.layers.slice(at + 1)];
    this.active = layer.id;
    return layer;
  }

  /** Looks are saved with undo; renaming and switching are too. */
  setLayer(id: string, patch: Partial<Omit<Layer, 'id'>>) {
    this.save();
    this.layers = this.layers.map(l => (l.id === id ? { ...l, ...patch } : l));
  }

  /** `to` is the position counted from the bottom. */
  moveLayer(id: string, to: number) {
    const from = this.layers.findIndex(l => l.id === id);
    const at = Math.max(0, Math.min(this.layers.length - 1, to));
    if (from < 0 || from === at) return;
    this.save();
    const next = [...this.layers];
    next.splice(at, 0, ...next.splice(from, 1));
    // Items keep their layer, so the ones without a name need one first.
    const first = this.layers[0].id;
    const items = this.items.map(i => (i.layer ? i : { ...i, layer: first }));
    this.layers = next;
    this.commit(items);
  }

  /** Deletes a layer and what is in it. The last one is only emptied. */
  removeLayer(id: string) {
    this.save();
    const gone = new Set(this.itemsOf(id).map(i => i.id));
    const items = this.items.filter(i => !gone.has(i.id));
    if (this.layers.length > 1) {
      const at = this.layers.findIndex(l => l.id === id);
      const first = this.layers[0].id;
      const named = items.map(i => (i.layer ? i : { ...i, layer: first }));
      this.layers = this.layers.filter(l => l.id !== id);
      if (this.active === id) this.active = this.layers[Math.max(0, at - 1)].id;
      this.commit(named);
    } else this.commit(items);
  }

  /** Puts the chosen items in a layer of their own. */
  group(ids: string[], name = this.freeName()): Layer | undefined {
    const chosen = new Set(ids);
    if (!this.items.some(i => chosen.has(i.id))) return;
    const top = [...this.items].reverse().find(i => chosen.has(i.id))!;
    this.active = this.layerOf(top).id;
    const layer = this.addLayer(name);
    this.commit(this.items.map(i => (chosen.has(i.id) ? { ...i, layer: layer.id } : i)));
    return layer;
  }

  /** No undo step: call checkpoint() first. */
  moveToLayer(ids: string[], layer: string) {
    const chosen = new Set(ids), first = this.layers[0].id;
    this.commit(this.items.map(i => (chosen.has(i.id) ? { ...i, layer } : i.layer ? i : { ...i, layer: first })));
  }

  /** Moves a layer's content into the one below it. */
  mergeDown(id: string) {
    const at = this.layers.findIndex(l => l.id === id);
    if (at < 1) return;
    this.save();
    const below = this.layers[at - 1].id;
    const inside = new Set(this.itemsOf(id).map(i => i.id));
    const first = this.layers[0].id;
    const items = this.items.map(i => (inside.has(i.id) ? { ...i, layer: below } : i.layer ? i : { ...i, layer: first }));
    this.layers = this.layers.filter(l => l.id !== id);
    if (this.active === id) this.active = below;
    this.commit(items);
  }

  duplicateLayer(id: string): Layer | undefined {
    const source = this.layers.find(l => l.id === id);
    if (!source) return;
    const inside = this.itemsOf(id);
    this.active = id;
    const layer = this.addLayer(`${source.name} copia`);
    this.layers = this.layers.map(l => (l.id === layer.id ? { ...l, blend: source.blend, mono: source.mono, raster: source.raster } : l));
    this.commit([...this.items, ...this.copies(inside, 0).map(i => ({ ...i, layer: layer.id }) as Item)]);
    return layer;
  }

  private copies(originals: Item[], offset: number): Item[] {
    const renamed = new Map(originals.map(i => [i.id, crypto.randomUUID() as string]));
    return originals.map(i => {
      const copy = { ...translate(i, offset, offset), id: renamed.get(i.id)! };
      // Arrows join the copies, not the originals.
      if (copy.kind === 'shape') for (const end of ['from', 'to'] as const) {
        const next = copy[end] && renamed.get(copy[end]!);
        if (next) copy[end] = next; else delete copy[end];
      }
      return copy;
    });
  }

  duplicateMany(ids: string[]): Item[] {
    const chosen = new Set(ids);
    const originals = this.items.filter(i => chosen.has(i.id));
    if (!originals.length) return [];
    const copies = this.copies(originals, 24);
    const added = new Set(copies.map(c => c.id));
    this.save();
    this.commit([...this.items, ...copies]);
    return this.items.filter(i => added.has(i.id));
  }

  duplicate(id: string): Item | undefined { return this.duplicateMany([id])[0]; }

  /**
   * Takes away what the eraser touches: pixels and the part of a stroke under it. Shapes and fills go whole.
   * `fresh` makes this the start of one undo step; the rest of the same drag passes false.
   */
  eraseAt(p: Point, radius: number, fresh = true): boolean {
    let changed = false;
    const reachable = new Set(this.touchable());
    const kept: Item[] = [];
    for (const i of this.items) {
      if (!reachable.has(i)) kept.push(i);
      else if (i.kind === 'pixels') {
        const cells = i.cells.filter(([cx, cy]) => {
          const dx = Math.max(i.x + cx * i.cell - p.x, 0, p.x - i.x - (cx + 1) * i.cell);
          const dy = Math.max(i.y + cy * i.cell - p.y, 0, p.y - i.y - (cy + 1) * i.cell);
          return Math.hypot(dx, dy) > radius;
        });
        if (cells.length !== i.cells.length) changed = true;
        if (cells.length === i.cells.length) kept.push(i); else if (cells.length) kept.push({ ...i, cells });
      } else if (i.kind === 'stroke') {
        const left = eraseStroke(i, p, radius);
        if (!left) kept.push(i);
        else {
          changed = true;
          // The first piece keeps the stroke's name; the others are new strokes in the same place.
          left.forEach((piece, n) => kept.push({ ...piece, kind: 'stroke', id: n ? crypto.randomUUID() : i.id, layer: i.layer } as Item));
        }
      } else if ((i.kind === 'fill' && fillHit(i, p.x, p.y)) || (i.kind === 'shape' && shapeHit(i, p, radius))) changed = true;
      else kept.push(i);
    }
    if (!changed) return false;
    if (fresh) this.save();
    this.items = reroute(kept);
    return true;
  }

  remove(ids: string | string[]) {
    const chosen = new Set([ids].flat());
    this.save();
    this.items = reroute(this.items.filter(i => !chosen.has(i.id)));
  }

  serialize(): string {
    const activity = Object.keys(this.activity).length ? this.activity : undefined;
    const plain = this.layers.length === 1 && this.layers[0].id === BASE_LAYER && JSON.stringify(this.layers[0]) === '{"id":"base","name":"Capa 1"}';
    return JSON.stringify({ version: 1, items: this.items, layers: plain ? undefined : this.layers, active: plain ? undefined : this.active, activity });
  }

  /** Throws on a damaged file, leaving the board as it was. */
  load(text: string) {
    const data = JSON.parse(text);
    const items = data?.items;
    const valid = Array.isArray(items) && items.every(i => validItem({ id: '', ...i }));
    if (!valid) throw new Error('canvas file is damaged');
    const layers = Array.isArray(data.layers) && data.layers.length && data.layers.every((l: Layer) => l?.id && typeof l.name === 'string')
      ? data.layers as Layer[] : [{ id: BASE_LAYER, name: 'Capa 1' }];
    this.layers = layers;
    this.active = layers.some(l => l.id === data.active) ? data.active : layers[layers.length - 1].id;
    this.items = items;
    this.activity = data.activity && typeof data.activity === 'object' ? data.activity : {};
    this.history = [];
    this.future = [];
  }

  private restore(s: Snapshot) {
    this.items = s.items;
    this.layers = s.layers;
    if (!this.layers.some(l => l.id === this.active)) this.active = this.layers[this.layers.length - 1].id;
  }

  undo() {
    const previous = this.history.pop();
    if (previous) { this.future.push(this.snapshot()); this.restore(previous); }
  }

  redo() {
    const next = this.future.pop();
    if (next) { this.history.push(this.snapshot()); this.restore(next); }
  }
}
