import { describe, expect, it } from 'vitest';
import { Board, type Item } from '../src/board';
import { diff, cleanOp } from '../src/room/sync';
import { cleanAvatar } from '../src/room/people';
import { hello, Room, type Hooks, type Link, type LinkEvent, type Me } from '../src/room/room';

const stroke = (x: number) => ({ color: '#fff', size: 2, pressure: false, points: [[x, 0, 0.5]] as [number, number, number][] });
const xs = (b: Board) => b.items.map(i => (i.kind === 'stroke' ? i.points[0][0] : -1));
const state = (b: Board) => ({ items: b.items, layers: b.layers });
const FILE = 'ab'.repeat(32) + '.png';

type Side = { room: Room; board: Board; files: Map<string, Blob>; log: string[] };

/** A host and guests joined by queues that only move when `settle` is called. */
function table() {
  const wire: (() => unknown)[] = [];
  const sides = new Map<number, Side>();
  const admitted = new Set<number>();
  const bytes = (data: Uint8Array) => new Uint8Array(data);
  const deliver = (to: number, e: LinkEvent) => wire.push(() => sides.get(to)?.room.receive(e));
  const link = (id: number): Link => ({
    async send(to, data) {
      for (const p of to) if (id || admitted.has(p)) deliver(p, { kind: 'message', peer: id, data: bytes(data) });
    },
    admit: p => void admitted.add(p),
    expel: (p, why) => deliver(p, { kind: 'gone', peer: 0, data: new TextEncoder().encode(why) }),
    async leave() { if (id) deliver(0, { kind: 'gone', peer: id, data: new Uint8Array() }); },
  });
  const side = (id: number, role: 'host' | 'guest', me: Me) => {
    const s = { board: new Board(), files: new Map<string, Blob>(), log: [] as string[] } as Side;
    let shared = role === 'host';
    const hooks: Hooks = {
      board: () => (shared ? s.board : null),
      outgoing: items => items,
      readFile: async name => s.files.get(name)!,
      keepFile: async blob => { s.files.set(FILE, blob); return FILE; },
      changed: () => {}, people: () => {}, waiting: () => {}, cursor: () => {},
      joined: p => s.log.push(`+${p.name}`), left: p => s.log.push(`-${p.name}`),
      welcome: async (_title, st) => { s.board.load(JSON.stringify({ items: st.items, layers: st.layers })); shared = true; },
      ended: why => s.log.push(why), warn: t => s.log.push(t),
    };
    s.room = new Room(role, link(id), hooks, me, 'Mesa');
    sides.set(id, s);
    return s;
  };
  const settle = async () => {
    for (let quiet = 0; quiet < 5;) {
      for (const s of sides.values()) s.room.flush();
      await new Promise(r => setTimeout(r, 0));
      const job = wire.shift();
      if (job) { await job(); quiet = 0; } else quiet++;
    }
  };
  const host = side(0, 'host', { name: 'Renas', avatar: { figure: 'gato' } });
  const join = async (id: number, name: string, admit = true) => {
    const guest = side(id, 'guest', { name, avatar: { figure: 'pez' } });
    deliver(0, { kind: 'knock', peer: id, data: new TextEncoder().encode(hello({ name, avatar: { figure: 'pez' } })) });
    await settle();
    if (admit) { host.room.admit(id); await settle(); }
    return guest;
  };
  /** Moves one message, if any: lets changes happen while others are still travelling. */
  const step = async () => { for (const s of sides.values()) s.room.flush(); await new Promise(r => setTimeout(r, 0)); await wire.shift()?.(); };
  return { host, join, settle, step };
}

describe('sync', () => {
  it('describes changes and ignores what did not change', () => {
    const b = new Board();
    const a = b.addStroke(stroke(1));
    const before = state(b);
    expect(diff(before, state(b))).toBeNull();
    b.addStroke(stroke(2));
    b.remove(a.id);
    const op = diff(before, state(b))!;
    expect(op.put).toHaveLength(1);
    expect(op.del).toEqual([a.id]);
    expect(op.order).toBeUndefined();
  });
  it('drops what a stranger should not be able to send', () => {
    const bad = { put: [{ id: 'x', kind: 'image', source: { kind: 'file', name: '../../secreto' }, x: 0, y: 0, w: 1, h: 1 }, { kind: 'nada' }], del: [3] };
    expect(cleanOp(bad)).toEqual({ put: [], del: undefined, order: undefined, layers: undefined });
    expect(cleanAvatar({ photo: 'javascript:alert(1)' })).toEqual({ figure: 'gota' });
    expect(cleanAvatar({ figure: 'toString' })).toEqual({ figure: 'gota' });
  });
});

describe('room', () => {
  it('nobody gets the drawing before being admitted', async () => {
    const { host, join } = table();
    host.board.addStroke(stroke(1));
    const guest = await join(1, 'Ana', false);
    expect(host.room.waiting.map(p => p.name)).toEqual(['Ana']);
    expect(guest.board.items).toEqual([]);
    host.room.reject(1);
  });

  it('copies the drawing and its files, with a color for each person', async () => {
    const { host, join } = table();
    host.files.set(FILE, new Blob(['png']));
    host.board.addImage({ source: { kind: 'file', name: FILE }, x: 0, y: 0, w: 1, h: 1 });
    const ana = await join(1, 'Ana');
    const luis = await join(2, 'Luis');
    expect(ana.board.items).toEqual(host.board.items);
    expect(ana.files.has(FILE)).toBe(true);
    const colors = luis.room.people.map(p => p.color);
    expect(new Set(colors).size).toBe(3);
    expect(ana.log).toContain('+Luis');
    expect(host.log).toEqual(['+Ana', '+Luis']);
  });

  it('keeps everyone equal and lets each undo only their own', async () => {
    const { host, join, settle } = table();
    const ana = await join(1, 'Ana');
    const luis = await join(2, 'Luis');
    host.board.addStroke(stroke(10));
    ana.board.addStroke(stroke(20));
    luis.board.addStroke(stroke(30));
    await settle();
    expect(xs(ana.board)).toEqual(xs(host.board));
    expect(xs(luis.board)).toEqual(xs(host.board));
    expect([...xs(host.board)].sort()).toEqual([10, 20, 30]);
    ana.board.undo();
    await settle();
    expect([...xs(host.board)].sort()).toEqual([10, 30]);
    expect(xs(luis.board)).toEqual(xs(host.board));
    host.board.undo();
    await settle();
    expect(xs(ana.board)).toEqual([30]);
  });

  it('ends equal when two move the same thing at once', async () => {
    const { host, join, settle } = table();
    host.board.addStroke(stroke(1));
    const ana = await join(1, 'Ana');
    const move = (b: Board, x: number) => { b.checkpoint(); b.patch([{ ...b.items[0], points: [[x, 0, 0.5]] } as Item]); };
    move(ana.board, 5);
    move(host.board, 9);
    ana.room.flush();
    move(ana.board, 6);
    await settle();
    expect(xs(ana.board)).toEqual(xs(host.board));
  });

  it('shares layers and order', async () => {
    const { host, join, settle } = table();
    host.board.addStroke(stroke(1));
    host.board.addStroke(stroke(2));
    const ana = await join(1, 'Ana');
    ana.board.reorder(ana.board.items[0].id, 'front');
    await settle();
    expect(xs(host.board)).toEqual([2, 1]);
    host.board.addLayer('Tinta');
    host.board.addStroke(stroke(3));
    await settle();
    expect(ana.board.layers.map(l => l.name)).toEqual(['Capa 1', 'Tinta']);
    expect(xs(ana.board)).toEqual(xs(host.board));
  });

  it('tells the visitor why it ended and the others who left', async () => {
    const { host, join, settle } = table();
    const ana = await join(1, 'Ana');
    const luis = await join(2, 'Luis');
    host.room.expel(1);
    await settle();
    expect(ana.log).toContain('expulsado');
    expect(luis.log).toContain('-Ana');
    await luis.room.leave();
    await settle();
    expect(host.room.people.map(p => p.name)).toEqual(['Renas']);
  });

  it('ends equal after many changes crossing each other', async () => {
    for (let seed = 1; seed <= 25; seed++) {
      let n = seed * 7919;
      const random = (max: number) => (n = (n * 48271) % 2147483647) % max;
      const { host, join, settle, step } = table();
      const all = [host, await join(1, 'Ana'), await join(2, 'Luis')];
      for (let turn = 0; turn < 60; turn++) {
        const b = all[random(3)].board;
        const one = b.items[random(b.items.length || 1)];
        const what = random(9);
        if (what < 3 || !one) b.addStroke(stroke(turn));
        else if (what === 3) b.remove(one.id);
        else if (what === 4) { b.checkpoint(); b.patch([{ ...one, points: [[1000 + turn, 0, 0.5]] } as Item]); }
        else if (what === 5) b.reorder(one.id, random(2) ? 'front' : 'back');
        else if (what === 6) b.undo();
        else if (what === 7) b.redo();
        else b.group([one.id]);
        for (let k = random(4); k > 0; k--) await step();
      }
      await settle();
      for (const s of all.slice(1)) {
        expect(xs(s.board), `seed ${seed}`).toEqual(xs(host.board));
        expect(s.board.layers.map(l => l.id), `seed ${seed}`).toEqual(host.board.layers.map(l => l.id));
      }
    }
  }, 60000);
});
