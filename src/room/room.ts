/**
 * A shared drawing. The host keeps the original and passes every change on; its order
 * is the one everybody ends up with. This file knows nothing about the screen or the
 * network: those come in through `Link` and `Hooks`.
 */
import type { Board, Item, Op, Snapshot } from '../board';
import { cleanAvatar, cleanName, COLORS, type Avatar, type Person } from './people';
import { cleanOp, diff, filesOf, FILE_NAME, Pending } from './sync';

export type LinkEvent = { kind: 'knock' | 'message' | 'gone'; peer: number; data: Uint8Array };
export type Link = {
  send(to: number[], data: Uint8Array): Promise<void>;
  admit(peer: number): void;
  expel(peer: number, why: string): void;
  leave(): Promise<void>;
};
export type Cursor = { x: number; y: number } | null;
export type Hooks = {
  /** The shared drawing, once there is one. */
  board(): Board | null;
  /** Items as others should get them (a note card carries its current text). */
  outgoing(items: Item[]): Item[];
  readFile(name: string): Promise<Blob>;
  /** Stores a received file and returns the name it was given. */
  keepFile(blob: Blob): Promise<string>;
  /** Someone else changed the drawing. */
  changed(): void;
  people(): void;
  waiting(): void;
  cursor(id: number, at: Cursor): void;
  joined(person: Person): void;
  left(person: Person): void;
  /** The visitor was let in and got the drawing. */
  welcome(title: string, state: Snapshot): Promise<void>;
  ended(why: 'rechazado' | 'expulsado' | 'cerrada' | 'llena' | 'perdida'): void;
  warn(text: string): void;
};

export type Me = { name: string; avatar: Avatar };
const MAX_FILE = 60 * 1024 * 1024;
const text = new TextEncoder(), decode = new TextDecoder();

export const json = (value: unknown) => {
  const body = text.encode(JSON.stringify(value));
  const out = new Uint8Array(body.length + 1);
  out[0] = 74; // J
  out.set(body, 1);
  return out;
};
export function fileFrame(name: string, bytes: Uint8Array) {
  const id = text.encode(name);
  const out = new Uint8Array(2 + id.length + bytes.length);
  out[0] = 70; // F
  out[1] = id.length;
  out.set(id, 2);
  out.set(bytes, 2 + id.length);
  return out;
}
export const hello = (me: Me) => JSON.stringify({ t: 'hello', v: 1, name: me.name, avatar: me.avatar });

export class Room {
  /** Everyone inside, this side included. */
  people: Person[] = [];
  /** Visitors at the door (host only). */
  waiting: Person[] = [];
  myId = 0;
  private last: Snapshot | null = null;
  private pending = new Pending();
  /** Which files each side already has, so none is sent twice. */
  private has = new Map<number, Set<string>>();
  private outbox: Promise<unknown> = Promise.resolve();
  private inbox: Promise<unknown> = Promise.resolve();
  private over = false;

  constructor(readonly role: 'host' | 'guest', private link: Link, private hooks: Hooks, me: Me, private title = '') {
    if (role === 'host') {
      this.people = [{ id: 0, ...me, color: COLORS[5] }];
      this.last = this.state();
    }
  }

  private state(): Snapshot | null {
    const b = this.hooks.board();
    return b ? { items: b.items, layers: b.layers } : null;
  }
  private get guests() { return this.people.filter(p => p.id !== 0).map(p => p.id); }
  private known(peer: number) {
    let set = this.has.get(peer);
    if (!set) this.has.set(peer, (set = new Set()));
    return set;
  }

  /** Everything goes out through one queue, so it arrives in the order it happened. */
  private post(job: () => Promise<void> | void) {
    this.outbox = this.outbox.then(() => (this.over ? undefined : job())).catch(error => this.hooks.warn(`No se pudo enviar: ${error}`));
  }
  private async pass(to: number[], value: unknown) { if (to.length) await this.link.send(to, json(value)); }
  private async passFiles(to: number[], names: string[]) {
    for (const name of names) {
      const missing = to.filter(p => !this.known(p).has(name));
      if (!missing.length) continue;
      try {
        const bytes = new Uint8Array(await (await this.hooks.readFile(name)).arrayBuffer());
        if (bytes.length > MAX_FILE) { this.hooks.warn('Un archivo de mas de 60 MB no se compartio'); continue; }
        await this.link.send(missing, fileFrame(name, bytes));
        missing.forEach(p => this.known(p).add(name));
      } catch { this.hooks.warn('Un archivo ya no esta disponible y no se compartio'); }
    }
  }
  private sendOp(op: Op, from: number) {
    this.post(async () => {
      const to = this.role === 'host' ? this.guests : [0];
      await this.passFiles(to, filesOf(op.put ?? []));
      await this.pass(to, { t: 'ops', from, op });
    });
  }

  /** Sends what changed here since the last time. Call it often; it is cheap when nothing did. */
  flush() {
    const now = this.state();
    if (!now || !this.last || (now.items === this.last.items && now.layers === this.last.layers)) return;
    const before = this.last, op = diff(before, now);
    this.last = now;
    if (!op) return;
    this.placeNew(op, before.items, now.items);
    if (op.put) op.put = this.hooks.outgoing(op.put);
    if (this.role === 'guest') this.pending.sent(op);
    this.sendOp(op, this.myId);
  }

  /**
   * Two people adding at once would each see their own thing first. So whenever something
   * is new, the host also says the order it has.
   */
  private placeNew(op: Op, before: Item[], after: Item[]) {
    if (this.role !== 'host' || !op.put) return;
    const had = new Set(before.map(i => i.id));
    if (op.put.some(i => !had.has(i.id))) op.order = after.map(i => i.id);
  }

  private apply(op: Op) {
    const board = this.hooks.board();
    if (!board) return;
    board.applyRemote(op);
    this.last = this.state();
    this.hooks.changed();
  }

  /** Feed it what the network reports. Handled one at a time, in order. */
  receive(e: LinkEvent): Promise<unknown> {
    this.inbox = this.inbox.then(() => (this.over ? undefined : this.handle(e))).catch(error => this.hooks.warn(`Llego algo que no se pudo leer: ${error}`));
    return this.inbox;
  }

  private async handle(e: LinkEvent) {
    if (e.kind === 'gone') return this.gone(e);
    if (e.kind === 'knock') return this.knock(e);
    if (e.data[0] === 70) return this.gotFile(e);
    if (e.data[0] !== 74) return;
    const m = JSON.parse(decode.decode(e.data.subarray(1)));
    if (this.role === 'host') this.fromGuest(e.peer, m);
    else await this.fromHost(m);
  }

  private async gotFile(e: LinkEvent) {
    const name = decode.decode(e.data.subarray(2, 2 + e.data[1]));
    if (!FILE_NAME.test(name)) return;
    const kept = await this.hooks.keepFile(new Blob([e.data.slice(2 + e.data[1])]));
    // The name is the hash of the contents: anything else is not what it claims to be.
    if (kept === name) this.known(e.peer).add(name);
  }

  private knock(e: LinkEvent) {
    if (this.role !== 'host') return;
    let m: any;
    try { m = JSON.parse(decode.decode(e.data)); } catch { m = null; }
    if (m?.t !== 'hello') return this.link.expel(e.peer, 'saludo');
    this.waiting = [...this.waiting, { id: e.peer, name: cleanName(m.name), avatar: cleanAvatar(m.avatar), color: '' }];
    this.hooks.waiting();
  }

  private gone(e: LinkEvent) {
    if (this.role === 'guest') {
      this.over = true;
      const why = decode.decode(e.data);
      const found = (['rechazado', 'expulsado', 'cerrada', 'llena'] as const).find(w => why.includes(w));
      return this.hooks.ended(found ?? 'perdida');
    }
    this.has.delete(e.peer);
    if (this.waiting.some(p => p.id === e.peer)) {
      this.waiting = this.waiting.filter(p => p.id !== e.peer);
      this.hooks.waiting();
    }
    this.remove(e.peer);
  }

  private remove(id: number) {
    const person = this.people.find(p => p.id === id);
    if (!person) return;
    this.people = this.people.filter(p => p !== person);
    this.hooks.cursor(id, null);
    this.hooks.left(person);
    this.tellPeople();
  }

  private tellPeople() {
    this.hooks.people();
    this.post(() => this.pass(this.guests, { t: 'people', people: this.people }));
  }

  // ---- host ----
  admit(id: number) {
    const visitor = this.waiting.find(p => p.id === id);
    if (!visitor || this.role !== 'host') return;
    const color = COLORS.find(c => !this.people.some(p => p.color === c));
    if (!color) return this.hooks.warn('La sala esta llena');
    this.flush();
    this.waiting = this.waiting.filter(p => p !== visitor);
    this.hooks.waiting();
    const person = { ...visitor, color };
    this.link.admit(id);
    // Taken now, so nothing that happens while the files travel is lost or repeated.
    const state = this.state()!;
    const items = this.hooks.outgoing(state.items);
    const others = this.guests;
    this.people = [...this.people, person];
    const people = this.people;
    this.post(async () => {
      await this.passFiles([id], filesOf(items));
      await this.pass([id], { t: 'welcome', you: id, title: this.title, items, layers: state.layers, people });
      await this.pass(others, { t: 'people', people });
    });
    this.hooks.people();
    this.hooks.joined(person);
  }
  reject(id: number) {
    this.waiting = this.waiting.filter(p => p.id !== id);
    this.hooks.waiting();
    this.link.expel(id, 'rechazado');
  }
  expel(id: number) {
    if (this.role !== 'host' || id === 0) return;
    this.link.expel(id, 'expulsado');
    this.has.delete(id);
    this.remove(id);
  }

  private fromGuest(id: number, m: any) {
    if (!this.people.some(p => p.id === id)) return;
    if (m.t === 'ops') {
      const op = cleanOp(m.op);
      this.flush();
      const before = this.state()?.items ?? [];
      this.apply(op);
      this.placeNew(op, before, this.state()?.items ?? []);
      // Back to everyone, the sender too: that is how it learns where its change landed.
      this.sendOp(op, id);
    } else if (m.t === 'cursor') {
      const at = point(m);
      this.hooks.cursor(id, at);
      this.post(() => this.pass(this.guests.filter(g => g !== id), { t: 'cursor', from: id, ...at }));
    } else if (m.t === 'color') this.paint(id, m.color);
  }

  private paint(id: number, color: unknown) {
    if (typeof color !== 'string' || !COLORS.includes(color) || this.people.some(p => p.color === color)) return;
    this.people = this.people.map(p => (p.id === id ? { ...p, color } : p));
    this.tellPeople();
  }

  // ---- both ----
  setColor(color: string) {
    if (this.role === 'host') this.paint(0, color);
    else this.post(() => this.pass([0], { t: 'color', color }));
  }

  moveCursor(at: Cursor) {
    this.post(() => (this.role === 'host'
      ? this.pass(this.guests, { t: 'cursor', from: 0, ...at })
      : this.pass([0], { t: 'cursor', ...at })));
  }

  // ---- guest ----
  private async fromHost(m: any) {
    if (m.t === 'welcome') {
      const clean = cleanOp({ put: m.items, layers: m.layers });
      this.myId = m.you;
      this.setPeople(m.people);
      await this.hooks.welcome(cleanName(m.title), { items: clean.put ?? [], layers: clean.layers ?? [] });
      this.last = this.state();
    } else if (!this.last) return;
    else if (m.t === 'people') this.setPeople(m.people);
    else if (m.t === 'cursor') { if (m.from !== this.myId) this.hooks.cursor(m.from, point(m)); }
    else if (m.t === 'ops') {
      const op = cleanOp(m.op);
      this.flush();
      // Our own change coming back is already here.
      if (m.from === this.myId) {
        this.pending.came(op);
        if (op.order) this.apply(this.pending.filter({ order: op.order }));
      } else this.apply(this.pending.filter(op));
    }
  }

  private setPeople(list: unknown) {
    if (!Array.isArray(list)) return;
    const next: Person[] = list.slice(0, COLORS.length).map((p: any) => ({
      id: Number(p?.id), name: cleanName(p?.name), avatar: cleanAvatar(p?.avatar),
      color: COLORS.includes(p?.color) ? p.color : COLORS[0],
    }));
    const before = this.people;
    this.people = next;
    this.hooks.people();
    if (before.length) {
      for (const p of next) if (!before.some(o => o.id === p.id)) this.hooks.joined(p);
      for (const p of before) if (!next.some(o => o.id === p.id)) { this.hooks.cursor(p.id, null); this.hooks.left(p); }
    } else {
      const me = next.find(p => p.id === this.myId);
      if (me) this.hooks.joined(me);
    }
  }

  async leave() {
    this.over = true;
    await this.link.leave();
  }
}

const point = (m: any): Cursor => (Number.isFinite(m?.x) && Number.isFinite(m?.y) ? { x: m.x, y: m.y } : null);
