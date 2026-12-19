/** The app's own icon: its colors, plain white, or the colors in motion. */
import { invoke, isTauri } from '@tauri-apps/api/core';
import original from '../src-tauri/icons/128x128.png';
import type { IconStyle } from './prefs';

/** Blue, green, a greenish white and navy. */
export const LIVE = ['#2f86c9', '#3fbf8f', '#e4fff2', '#1f3f8f'];
const SIZE = 48, STEP = 160, TURN = 4800;
const FISH = 'M160 50C112 24 58 40 36 76L22 100L36 124C58 160 112 176 160 150L140 126C96 138 78 116 78 100S96 62 140 74ZM56 74a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z';

let timer: number | undefined;
let picture: HTMLImageElement | null = null;
let touched = false; // until another style is chosen, the icon the installer set stays

async function paint(style: IconStyle, time: number): Promise<Uint8ClampedArray> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  if (style === 'color') {
    if (!picture) { picture = new Image(); picture.src = original; }
    await picture.decode();
    g.drawImage(picture, 0, 0, SIZE, SIZE);
  } else {
    g.fillStyle = '#1b1b1f';
    g.beginPath(); g.roundRect(1, 1, SIZE - 2, SIZE - 2, 11); g.fill();
    // The mark spans 141 x 129 from (21, 36).
    g.translate(SIZE / 2, SIZE / 2);
    g.scale((SIZE * 0.72) / 141, (SIZE * 0.72) / 141);
    g.translate(-91.5, -100.5);
    if (style === 'vivo') {
      const angle = (time / TURN) * Math.PI * 2;
      const sweep = g.createConicGradient(angle, 91.5, 100.5);
      [...LIVE, LIVE[0]].forEach((c, i) => sweep.addColorStop(i / LIVE.length, c));
      g.fillStyle = sweep;
    } else g.fillStyle = '#ffffff';
    g.fill(new Path2D(FISH), 'evenodd');
  }
  return g.getImageData(0, 0, SIZE, SIZE).data;
}

/** Puts the style on the logo in the page and, in the installed app, on the window and taskbar. */
export function applyIconStyle(style: IconStyle) {
  document.documentElement.dataset.appIcon = style;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.lite === 'true';
  const gradients = document.querySelector<SVGSVGElement>('#gradients');
  if (still) gradients?.pauseAnimations();
  clearInterval(timer);
  timer = undefined;
  if (!isTauri() || (style === 'color' && !touched)) return;
  touched = true;
  let busy = false;
  const send = async () => {
    if (busy) return;
    busy = true;
    try { await invoke('app_icon', { rgba: Array.from(await paint(style, performance.now())), size: SIZE }); }
    catch { clearInterval(timer); } // the page still shows the choice
    finally { busy = false; }
  };
  void send();
  if (style === 'vivo' && !still) timer = window.setInterval(send, STEP);
}
