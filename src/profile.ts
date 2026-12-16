/** Who the person is to others in a room. Kept on this PC. */
import { el } from './dom';
import { cleanAvatar, FIGURES, type Avatar } from './room/people';
import { readDoc, writeDoc } from './store';

/** `seen` is the latest welcome this person has been through. */
export type Profile = { name: string; avatar: Avatar; seen?: number };
export const WELCOME = 3;

export const defaultProfile = (): Profile => ({ name: '', avatar: { figure: 'gota' } });

/** Null when the welcome has not been seen yet. */
export async function readProfile(): Promise<Profile | null> {
  const text = await readDoc('perfil');
  if (!text) return null;
  try {
    const data = JSON.parse(text);
    return { name: typeof data.name === 'string' ? data.name.slice(0, 30) : '', avatar: cleanAvatar(data.avatar), seen: Number(data.seen) || 1 };
  } catch { return null; }
}
export const saveProfile = (p: Profile) => writeDoc('perfil', JSON.stringify(p));

/** A figure or a photo, filling whatever circle holds it. */
export function avatarNode(avatar: Avatar): Element {
  if (avatar.photo !== undefined) return el('img', { src: avatar.photo, alt: '', draggable: false });
  const figure = FIGURES[avatar.figure] ?? FIGURES.gota;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '9 8 28 28');
  svg.setAttribute('class', 'figure');
  path.setAttribute('d', figure.path);
  path.setAttribute('fill', figure.color);
  // Where part of the figure is bare lines, they need its color to show on dark.
  if (figure.lines) path.style.stroke = figure.color;
  svg.append(path);
  return svg;
}

/** The middle square of a picture, small enough to send to a room. */
export async function squarePhoto(file: Blob): Promise<string> {
  const picture = await createImageBitmap(file);
  const side = Math.min(picture.width, picture.height), size = 128;
  const canvas = el('canvas', { width: size, height: size });
  canvas.getContext('2d')!.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, size, size);
  picture.close();
  return canvas.toDataURL('image/webp', 0.85);
}
