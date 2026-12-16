/** How notes and files that are not pictures look on a canvas. */
import type { Item } from './board';
import type { Library } from './library';

export type CardItem = Extract<Item, { kind: 'card' }>;
export type CardInfo = { title: string; body: string; label: string; accent: string; background: string; ink: string; soft: string; w: number; h: number };

const LABELS = { note: 'Nota', video: 'Video', audio: 'Audio', pdf: 'PDF' } as const;
const COLORS = { note: '#8a6a10', video: '#ff7a5c', audio: '#b18cff', pdf: '#ff5d5d' } as const;
export const CARD_SIZE = { note: [240, 200], video: [260, 110], audio: [260, 110], pdf: [220, 120] } as const;

/** A note shows what the library says now; the copy on the card is the fallback. */
export function cardInfo(item: CardItem, library: Library): CardInfo {
  const note = item.card === 'note' ? library.notes.find(n => n.id === item.ref) : undefined;
  const [w, h] = CARD_SIZE[item.card];
  return {
    title: note ? note.title : item.title,
    body: note ? note.text : item.text ?? '',
    label: LABELS[item.card],
    accent: item.card === 'note' ? '#8a6a10' : COLORS[item.card],
    background: item.card === 'note' ? '#ffe08a' : '#15171b',
    ink: item.card === 'note' ? '#342a08' : '#f2f3f5',
    soft: item.card === 'note' ? '#4d3f12' : '#c9cdd4',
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
