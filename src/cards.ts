/** How notes and files that are not pictures look on a canvas. */
import type { Item, Source } from './board';
import { entryKey, type Library } from './library';
import { savedTheme } from './theme';

/** Blends two #rrggbb colors; `t` is how much of `b`. */
const mix = (a: string, b: string, t: number) => {
  const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};

export type CardItem = Extract<Item, { kind: 'card' }>;
export type CardInfo = { title: string; body: string; label: string; accent: string; background: string; ink: string; soft: string; w: number; h: number };

const LABELS = { note: 'Nota', video: 'Video', audio: 'Audio', pdf: 'PDF' } as const;
const COLORS = { note: '#8a6a10', video: '#ff7a5c', audio: '#b18cff', pdf: '#ff5d5d' } as const;
export const CARD_SIZE = { note: [240, 200], video: [260, 110], audio: [260, 110], pdf: [220, 120] } as const;

/** The file a card stands for. */
export const cardSource = (item: CardItem, library: Library): Source =>
  library.entries.find(e => entryKey(e.source) === item.ref)?.source ?? { kind: 'file', name: item.ref };

/** What must be loaded to draw an item, if anything. */
export const pictureOf = (item: Item, library: Library): Source | null =>
  item.kind === 'image' ? item.source : item.kind === 'card' && item.card === 'video' ? cardSource(item, library) : null;

/** A video card takes the shape of its video, inside a 300 square. */
export function videoSize(width: number, height: number): [number, number] {
  const k = 300 / Math.max(width, height);
  return [Math.round(width * k), Math.round(height * k)];
}

/** Where the play button sits, in the card's own units. */
export const PLAY = 26;

/** A note shows what the library says now; the copy on the card is the fallback. */
export function cardInfo(item: CardItem, library: Library): CardInfo {
  const note = item.card === 'note' ? library.notes.find(n => n.id === item.ref) : undefined;
  const theme = savedTheme();
  const [w, base] = CARD_SIZE[item.card];
  // A video card keeps its own shape, so its frame is never squashed.
  const h = item.card === 'video' && item.w > 0 ? w * item.h / item.w : base;
  return {
    title: note ? note.title : item.title,
    body: note ? note.text : item.text ?? '',
    label: LABELS[item.card],
    // A note takes the colors of the theme in use.
    accent: item.card === 'note' ? theme.accent : COLORS[item.card],
    background: item.card === 'note' ? mix(theme.panel, theme.accent, 0.2) : '#15171b',
    ink: item.card === 'note' ? theme.text : '#f2f3f5',
    soft: item.card === 'note' ? theme.muted : '#c9cdd4',
    w, h,
  };
}

export type Line = { text: string; x: number; y: number; size: number; color: string; bold?: boolean };

function wrap(text: string, chars: number, max: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (next.length <= chars) { line = next; continue; }
      if (line) out.push(line);
      line = word;
      while (line.length > chars) { out.push(line.slice(0, chars)); line = line.slice(chars); }
    }
    out.push(line);
    if (out.length > max) break;
  }
  return out.length > max ? [...out.slice(0, max - 1), `${out[max - 1].slice(0, chars - 1)}…`] : out;
}

/** Text of a card in its own units, ready for either renderer. */
export function cardLines(card: CardInfo): Line[] {
  const chars = Math.floor((card.w - 28) / 7);
  const lines: Line[] = [{ text: card.label.toUpperCase(), x: 14, y: 12, size: 10, color: card.accent, bold: true }];
  let y = 30;
  for (const text of wrap(card.title || 'Sin nombre', chars, 2)) { lines.push({ text, x: 14, y, size: 14, color: card.ink, bold: true }); y += 18; }
  y += 4;
  const room = Math.max(0, Math.floor((card.h - y - 8) / 17));
  if (card.body && room) for (const text of wrap(card.body, chars, room)) { lines.push({ text, x: 14, y, size: 13, color: card.soft }); y += 17; }
  return lines;
}
