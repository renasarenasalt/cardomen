/** How a room reaches the others: through the Rust side, or between tabs when run in a browser. */
import { Channel, invoke } from '@tauri-apps/api/core';
import { desktop } from '../store';
import type { Link, LinkEvent } from './room';

const KINDS = ['knock', 'message', 'gone'] as const;

/** Gives up on whatever is being opened. */
export const cancel = async () => { if (desktop) await invoke('room_leave'); };

export async function connect(role: 'host' | 'guest', code: string, hello: string, onEvent: (e: LinkEvent) => void): Promise<Link> {
  return desktop ? overNetwork(role, code, hello, onEvent) : betweenTabs(role, code, hello, onEvent);
}

async function overNetwork(role: 'host' | 'guest', code: string, hello: string, onEvent: (e: LinkEvent) => void): Promise<Link> {
  let open = true;
  const channel = new Channel<ArrayBuffer>();
  channel.onmessage = raw => {
    const bytes = new Uint8Array(raw);
    if (open) onEvent({ kind: KINDS[bytes[0]], peer: new DataView(bytes.buffer).getUint32(1, true), data: bytes.subarray(5) });
  };
  if (role === 'host') await invoke('room_host', { code, onEvent: channel });
  else await invoke('room_join', { code, hello, onEvent: channel });
  return {
    send: (to, data) => invoke('room_send', data, { headers: { to: to.join(',') } }),
    admit: peer => void invoke('room_admit', { peer }),
    expel: (peer, why) => void invoke('room_expel', { peer, why }),
    leave: async () => { open = false; await invoke('room_leave'); },
  };
}

/** Stands in for the network during development: no door is as strict as the real one. */
function betweenTabs(role: 'host' | 'guest', code: string, hello: string, onEvent: (e: LinkEvent) => void): Promise<Link> {
  const wire = new BroadcastChannel(`sala-${code}`);
  const me = role === 'host' ? 0 : 1 + Math.floor(Math.random() * 1e6);
  const inside = new Set<number>(role === 'host' ? [] : [0]);
  const text = new TextEncoder();
  const post = (to: number, kind: LinkEvent['kind'] | 'found', data = new Uint8Array()) => wire.postMessage({ to, from: me, kind, data });
  return new Promise((resolve, reject) => {
    const link: Link = {
      async send(to, data) { to.filter(p => inside.has(p)).forEach(p => post(p, 'message', data.slice())); },
      admit: p => void inside.add(p),
      expel: (p, why) => { inside.delete(p); post(p, 'gone', text.encode(why)); },
      async leave() {
        if (role === 'host') inside.forEach(p => post(p, 'gone', text.encode('cerrada')));
        else post(0, 'gone');
        wire.close();
      },
    };
    const timer = role === 'guest' ? setTimeout(() => { wire.close(); reject(new Error('no se encontro ninguna sala con ese codigo')); }, 2000) : undefined;
    wire.onmessage = ({ data: m }) => {
      if (m.to !== me) return;
      if (m.kind === 'found') { clearTimeout(timer); return resolve(link); }
      if (role === 'host') {
        if (m.kind === 'knock') post(m.from, 'found');
        else if (m.kind === 'message' && !inside.has(m.from)) return;
        else if (m.kind === 'gone') inside.delete(m.from);
      }
      onEvent({ kind: m.kind, peer: m.from, data: m.data });
    };
    if (role === 'host') resolve(link);
    else post(0, 'knock', text.encode(hello));
  });
}
