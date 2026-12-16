/** The room on screen: the "+" and the faces bottom left, the card with the code, and the cursors. */
import { el } from '../dom';
import { worldToScreen, type Camera, type Point } from '../camera';
import { showMenu } from '../menu';
import { avatarNode, type Profile } from '../profile';
import { desktop } from '../store';
import { cancel, connect } from './link';
import { COLORS, type Person } from './people';
import { hello, Room, type Cursor, type Hooks } from './room';

export type RoomDeps = {
  me(): Profile;
  camera(): Camera;
  /** The canvas in view, or null on other screens. */
  shown(): string | null;
  /** The canvas to share: the one in view. */
  current(): string;
  notice(text: string, action?: { label: string; run: () => void }): void;
  menu: HTMLElement;
  beforeShare(canvas: string): void;
  /** Drawing access for the canvas being shared. */
  hooks(canvas: () => string): Pick<Hooks, 'board' | 'outgoing' | 'readFile' | 'keepFile' | 'changed' | 'warn'>;
  /** Opens a new canvas for a room one is visiting; returns its id. */
  visit(title: string, state: Parameters<Hooks['welcome']>[1]): Promise<string>;
};

const code = () => [...crypto.getRandomValues(new Uint32Array(8))].map(n => n % 10).join('');
const spaced = (c: string) => `${c.slice(0, 4)} ${c.slice(4)}`;
const sounds = typeof Audio === 'undefined' ? null : { in: new Audio('/sounds/entra.wav'), out: new Audio('/sounds/sale.wav') };
function play(which: 'in' | 'out') {
  const sound = sounds?.[which].cloneNode() as HTMLAudioElement | undefined;
  if (sound) { sound.volume = 0.7; void sound.play().catch(() => {}); }
}

export function setupRoom(deps: RoomDeps) {
  const bar = document.querySelector<HTMLElement>('#room')!;
  const faces = document.querySelector<HTMLElement>('#faces')!;
  const card = document.querySelector<HTMLElement>('#room-card')!;
  const layer = document.querySelector<HTMLElement>('#cursors')!;
  const plus = document.querySelector<HTMLElement>('#invite')!;

  let room: Room | null = null;
  let shared = '';
  let myCode = '';
  let status: 'off' | 'opening' | 'hosting' | 'knocking' | 'visiting' = 'off';
  let timer: number | undefined;
  const cursors = new Map<number, { node: HTMLElement; at: Point }>();

  // ---- faces ----
  const nodes = new Map<string, HTMLElement>();
  /** Keeps the faces in step with who is here, popping the new and the gone. */
  function drawFaces() {
    const list: { key: string; person: Person; waiting: boolean }[] = !room || status === 'knocking' ? [] : [
      ...room.people.filter(p => p.id !== room!.myId).map(person => ({ key: `p${person.id}`, person, waiting: false })),
      ...room.waiting.map(person => ({ key: `p${person.id}`, person, waiting: true })),
    ];
    for (const [key, node] of nodes) if (!list.some(x => x.key === key)) {
      nodes.delete(key);
      node.classList.add('leaving');
      setTimeout(() => node.remove(), 450);
    }
    for (const { key, person, waiting } of list) {
      let node = nodes.get(key);
      if (!node) {
        node = el('button', { className: 'face', type: 'button' });
        nodes.set(key, node);
        faces.append(node);
      }
      node.classList.toggle('waiting', waiting);
      node.style.setProperty('--c', person.color || 'var(--muted)');
      const label = waiting ? `${person.name} quiere entrar` : person.name;
      node.setAttribute('aria-label', label);
      node.replaceChildren(avatarNode(person.avatar), el('span', { className: 'tip', textContent: label }));
      node.onclick = () => faceMenu(node!, person, waiting);
    }
  }
  function faceMenu(node: HTMLElement, person: Person, waiting: boolean) {
    if (!room || room.role !== 'host') return;
    const r = node.getBoundingClientRect();
    showMenu(deps.menu, r.left, r.top - (waiting ? 78 : 42), waiting ? [
      { label: `Dejar entrar a ${person.name}`, run: () => room?.admit(person.id) },
      { label: 'Rechazar', danger: true, run: () => room?.reject(person.id) },
    ] : [{ label: `Sacar a ${person.name}`, danger: true, run: () => room?.expel(person.id) }]);
  }

  // ---- cursors ----
  function moveCursor(id: number, at: Cursor) {
    const person = room?.people.find(p => p.id === id);
    let c = cursors.get(id);
    if (!at || !person) { c?.node.remove(); cursors.delete(id); return; }
    if (!c) {
      const node = el('div', { className: 'cursor' });
      layer.append(node);
      cursors.set(id, (c = { node, at }));
      dress(node, person);
    }
    c.at = at;
    place();
  }
  function dress(node: HTMLElement, person: Person) {
    node.style.setProperty('--c', person.color);
    const arrow = el('span', { className: 'arrow' });
    arrow.innerHTML = '<svg viewBox="0 0 20 20"><path d="M2 2l15 6.5-6.5 2.3L8 17z"/></svg>';
    node.replaceChildren(arrow, el('span', { className: 'who' }, avatarNode(person.avatar)));
  }
  /** Cursors stay with the drawing as this view moves. */
  function place() {
    const here = !!room && deps.shown() === shared;
    layer.hidden = !here;
    if (!here) return;
    const camera = deps.camera();
    for (const { node, at } of cursors.values()) {
      const p = worldToScreen(camera, at);
      node.style.transform = `translate(${p.x}px,${p.y}px)`;
    }
  }

  // ---- card ----
  function drawCard() {
    if (card.hidden) return;
    const parts: (Node | null)[] = [];
    const title = (text: string) => el('small', { textContent: text });
    const action = (textContent: string, run: () => void, className = 'quiet') => {
      const b = el('button', { type: 'button', textContent, className });
      b.onclick = run;
      return b;
    };
    if (status === 'knocking') {
      parts.push(el('p', { textContent: 'Esperando a que te dejen entrar…' }), action('Cancelar', () => void end()));
    } else if (status === 'visiting') {
      parts.push(el('p', { textContent: `Estás en la sala de ${room?.people.find(p => p.id === 0)?.name ?? ''}` }), action('Salir de la sala', () => void end()));
    } else if (status === 'off') {
      // Opening failed or a visit was turned down: say so and offer another go.
      parts.push(el('p', { textContent: 'No hay una sala abierta.' }), action('Abrir mi sala', () => void open('host', code())), joinBoxes());
    } else {
      const copy = action('Copiar', () => void navigator.clipboard.writeText(myCode).then(() => (copy.textContent = 'Copiado'), () => deps.notice('No se pudo copiar')));
      parts.push(title('Tu código'), el('div', { className: 'code' }, el('strong', { textContent: status === 'hosting' ? spaced(myCode) : 'Abriendo…' }), copy), joinBoxes());
    }
    if (status === 'hosting' || status === 'visiting') {
      const mine = room!.people.find(p => p.id === room!.myId)?.color;
      parts.push(title('Tu color en esta sala'), el('div', { className: 'swatches' }, ...COLORS.map(color => {
        const taken = room!.people.some(p => p.color === color && p.id !== room!.myId);
        const b = el('button', { type: 'button', disabled: taken, 'aria-label': `Color ${color}`, 'aria-pressed': String(color === mine) });
        b.style.background = color;
        b.onclick = () => room?.setColor(color);
        return b;
      })));
    }
    if (status === 'hosting') parts.push(action('Dejar de compartir', () => { void end(); card.hidden = true; }));
    card.replaceChildren(...parts.filter(p => p !== null));
  }

  function joinBoxes() {
    const boxes = Array.from({ length: 8 }, (_, n) => el('input', { inputMode: 'numeric', maxLength: 1, 'aria-label': `Número ${n + 1}` }));
    const typed = () => boxes.map(b => b.value).join('');
    const fill = (from: number, digits: string) => {
      [...digits].slice(0, 8 - from).forEach((d, n) => (boxes[from + n].value = d));
      boxes[Math.min(7, from + digits.length)].focus();
      if (/^\d{8}$/.test(typed())) void join(typed());
    };
    boxes.forEach((box, n) => {
      box.oninput = () => { const d = box.value.replace(/\D/g, ''); box.value = ''; if (d) fill(n, d); };
      box.onkeydown = e => { if (e.key === 'Backspace' && !box.value && n) { e.preventDefault(); boxes[n - 1].value = ''; boxes[n - 1].focus(); } };
      box.onpaste = e => {
        e.preventDefault();
        e.stopPropagation();
        const d = e.clipboardData?.getData('text').replace(/\D/g, '') ?? '';
        if (d) fill(d.length >= 8 ? 0 : n, d);
      };
    });
    return el('div', {}, el('small', { textContent: 'Unirte con un código' }), el('div', { className: 'boxes' }, ...boxes));
  }

  // ---- life of a room ----
  function hooks(role: 'host' | 'guest'): Hooks {
    return {
      ...deps.hooks(() => shared),
      people: () => { drawFaces(); drawCard(); for (const [id, c] of cursors) { const p = room?.people.find(x => x.id === id); if (p) dress(c.node, p); } },
      waiting: () => {
        drawFaces();
        const last = room?.waiting.at(-1);
        if (last) deps.notice(`${last.name} quiere entrar`, { label: 'Dejar entrar', run: () => room?.admit(last.id) });
      },
      cursor: moveCursor,
      joined: () => play('in'),
      left: () => play('out'),
      welcome: async (title, state) => {
        if (role !== 'guest') return;
        shared = await deps.visit(title, state);
        status = 'visiting';
        card.hidden = true;
        drawFaces();
        start();
      },
      ended: why => {
        const text = { rechazado: 'No te dejaron entrar', expulsado: 'Te sacaron de la sala', cerrada: 'La sala se cerró', llena: 'La sala está llena', perdida: 'Se perdió la conexión con la sala' }[why];
        deps.notice(status === 'visiting' ? `${text}. Te quedas con una copia del canvas.` : text);
        if (status === 'visiting') play('out');
        void end();
        card.hidden = true;
      },
    };
  }

  function start() {
    clearInterval(timer);
    timer = window.setInterval(() => room?.flush(), 60);
    place();
  }

  async function end() {
    const old = room, opening = !old && status !== 'off';
    room = null;
    status = 'off';
    shared = '';
    clearInterval(timer);
    cursors.forEach(c => c.node.remove());
    cursors.clear();
    drawFaces();
    drawCard();
    await (opening ? cancel() : old?.leave())?.catch(() => {});
  }

  /** Every attempt gets a number, so a slow one that was given up on changes nothing. */
  let attempt = 0;
  async function open(role: 'host' | 'guest', withCode: string) {
    const turn = ++attempt;
    await end();
    status = role === 'host' ? 'opening' : 'knocking';
    if (role === 'host') { shared = deps.current(); myCode = withCode; deps.beforeShare(shared); }
    const me = { name: deps.me().name || 'Invitado', avatar: deps.me().avatar };
    let current: Room | null = null;
    const early: Parameters<Room['receive']>[0][] = [];
    drawCard();
    try {
      const link = await connect(role, withCode, hello(me), e => { if (current) void current.receive(e); else early.push(e); });
      // Given up on: on the desktop the other side of the app already dropped it.
      if (turn !== attempt) return void (desktop ? null : link.leave());
      current = room = new Room(role, link, hooks(role), me, me.name);
      early.forEach(e => void current!.receive(e));
      if (role === 'host') { status = 'hosting'; start(); }
      drawCard();
    } catch (error) {
      if (turn !== attempt) return;
      status = 'off';
      deps.notice(`${role === 'host' ? 'No se pudo abrir la sala' : 'No se pudo entrar'}: ${error instanceof Error ? error.message : error}`);
      if (role === 'guest') card.hidden = true;
      drawCard();
    }
  }
  const join = (digits: string) => {
    if (digits === myCode && status === 'hosting') return deps.notice('Ese es tu propio código');
    return void open('guest', digits);
  };

  plus.onclick = () => {
    card.hidden = !card.hidden;
    plus.setAttribute('aria-expanded', String(!card.hidden));
    if (card.hidden) return;
    if (status === 'off') void open('host', code());
    else drawCard();
  };
  addEventListener('pointerdown', e => { if (!(e.target as Element).closest('#room, #room-card, .menu, #notice')) card.hidden = true; }, true);

  // ---- own pointer ----
  let sent = 0;
  let trailing: number | undefined;
  function pointer(at: Point | null) {
    if (!room || (status !== 'hosting' && status !== 'visiting')) return;
    clearTimeout(trailing);
    const send = () => { sent = performance.now(); room?.moveCursor(deps.shown() === shared ? at : null); };
    const wait = 40 - (performance.now() - sent);
    if (wait <= 0 || !at) send();
    else trailing = window.setTimeout(send, wait);
  }

  return {
    place,
    pointer,
    /** The shared canvas was deleted: nothing left to share. */
    removed(canvas: string) { if (room && canvas === shared) { void end(); deps.notice('Se dejó de compartir ese canvas'); } },
    flush: () => room?.flush(),
    shared: () => (room ? shared : ''),
    bar,
  };
}
