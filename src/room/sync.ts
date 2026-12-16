import { validItem, type Item, type Layer, type Op, type Snapshot } from '../board';

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** What to tell the others to get them from `before` to `after`. */
export function diff(before: Snapshot, after: Snapshot): Op | null {
  if (before.items === after.items && before.layers === after.layers) return null;
  const old = new Map(before.items.map(i => [i.id, i]));
  const put = after.items.filter(i => !same(old.get(i.id), i));
  const here = new Set(after.items.map(i => i.id));
  const del = before.items.filter(i => !here.has(i.id)).map(i => i.id);
  // Without an explicit order, new things go on top of what was there.
  const expected = [...before.items.filter(i => here.has(i.id)).map(i => i.id), ...after.items.filter(i => !old.has(i.id)).map(i => i.id)];
  const order = after.items.some((i, n) => i.id !== expected[n]) ? after.items.map(i => i.id) : undefined;
  const layers = same(before.layers, after.layers) ? undefined : after.layers;
  if (!put.length && !del.length && !order && !layers) return null;
  return { ...(put.length && { put }), ...(del.length && { del }), ...(order && { order }), ...(layers && { layers }) };
}

const keys = (op: Op) => [...(op.put?.map(i => i.id) ?? []), ...(op.del ?? []), ...(op.order ? ['#order'] : []), ...(op.layers ? ['#layers'] : [])];

/**
 * A visitor's changes that the host has not sent back yet. The host's order decides:
 * while something of ours is on its way, what arrives about it is older and is skipped.
 */
export class Pending {
  private count = new Map<string, number>();
  sent(op: Op) { for (const k of keys(op)) this.count.set(k, (this.count.get(k) ?? 0) + 1); }
  came(op: Op) {
    for (const k of keys(op)) {
      const n = (this.count.get(k) ?? 0) - 1;
      if (n > 0) this.count.set(k, n); else this.count.delete(k);
    }
  }
  filter(op: Op): Op {
    const free = (k: string) => !this.count.has(k);
    return {
      put: op.put?.filter(i => free(i.id)),
      del: op.del?.filter(free),
      order: free('#order') ? op.order : undefined,
      layers: free('#layers') ? op.layers : undefined,
    };
  }
}

const layer = (l: any): l is Layer => typeof l?.id === 'string' && typeof l.name === 'string';
const strings = (v: unknown) => Array.isArray(v) && v.every(x => typeof x === 'string');

/** Keeps only what is well formed in a change that came from outside. */
export function cleanOp(op: any): Op {
  return {
    put: Array.isArray(op?.put) ? (op.put as unknown[]).filter(validItem).filter(safeSource) : undefined,
    del: strings(op?.del) ? op.del : undefined,
    order: strings(op?.order) ? op.order : undefined,
    layers: Array.isArray(op?.layers) && op.layers.length && op.layers.every(layer) ? op.layers : undefined,
  };
}

export const FILE_NAME = /^[a-f0-9-]{8,64}\.[a-z0-9]{2,5}$/;
/** A picture or card from outside may only name a plain file or a web link. */
export function safeSource(item: Item): boolean {
  if (item.kind === 'image') {
    const s = item.source;
    return s.kind === 'file' ? FILE_NAME.test(s.name) : s.kind === 'link' && /^https?:\/\//.test(s.url);
  }
  if (item.kind === 'card' && item.card !== 'note') return FILE_NAME.test(item.ref) || /^https?:\/\//.test(item.ref);
  return true;
}

/** The files a change needs the other side to have. */
export function filesOf(items: Item[]): string[] {
  const names = items.map(i => (i.kind === 'image' ? (i.source.kind === 'file' ? i.source.name : '')
    : i.kind === 'card' && i.card !== 'note' && FILE_NAME.test(i.ref) ? i.ref : ''));
  return [...new Set(names.filter(Boolean))];
}
