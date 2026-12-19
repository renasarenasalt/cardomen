import type { Source } from './board';
import { extOf, ICONS, kindOf, MIME } from './media';
import { readImage, readThumb, saveThumb, sourceKey } from './store';

const SIZE = 480;
const small = new Map<string, Promise<string>>();
const full = new Map<string, Promise<string>>(); // the last few originals

const decode = async (url: string) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

const KIND_COLORS: Record<string, string> = { video: '#d98c72', audio: '#a695c9', pdf: '#c9776f' };

/** Files that are not pictures show their kind instead. */
function badge(kind: string): Blob {
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -8 48 40" width="240" height="200"><rect x="-12" y="-8" width="48" height="40" fill="#0d0e10"/><path d="${ICONS[kind]}" fill="none" stroke="${KIND_COLORS[kind] ?? '#f4f5f7'}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`], { type: 'image/svg+xml' });
}

/** A frame from a video, a moment in so it is not the black first one. */
async function frameOf(blob: Blob, type: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([blob], { type }));
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  try {
    await new Promise<void>((done, fail) => {
      // A codec the webview cannot play may never answer.
      const late = window.setTimeout(() => fail(new Error('el video no responde')), 8000);
      const ready = () => { clearTimeout(late); done(); };
      video.onerror = () => { clearTimeout(late); fail(new Error('no se pudo leer el video')); };
      video.onloadeddata = () => {
        const at = Math.min(1, (video.duration || 0) / 10);
        if (at > 0 && Number.isFinite(at)) { video.onseeked = ready; video.currentTime = at; } else ready();
      };
      video.src = url;
    });
    const scale = Math.min(1, SIZE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/webp', 0.85));
    if (!out) throw new Error('no se pudo leer el video');
    return out;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** The still that stands for a video; rejects when the video cannot be read. */
async function poster(source: Source): Promise<Blob> {
  const key = sourceKey(source);
  const stored = await readThumb(encodeURIComponent(key)).catch(() => null);
  if (stored?.size) return stored;
  const name = source.kind === 'file' ? source.name : source.url.split(/[?#]/)[0];
  const blob = await frameOf(await readImage(source), MIME[extOf(name) ?? ''] ?? 'video/mp4');
  await saveThumb(key, blob).catch(() => {});
  return blob;
}

async function shrink(source: Source): Promise<Blob> {
  const kind = kindOf(source);
  if (kind === 'video') return poster(source).catch(() => badge(kind));
  if (kind === 'audio' || kind === 'pdf') return badge(kind);
  const key = sourceKey(source);
  const stored = await readThumb(encodeURIComponent(key)).catch(() => null);
  if (stored?.size) return stored;
  const original = await readImage(source);
  // A still copy would stop an animation, so GIFs stay as they are.
  if ((await original.slice(0, 4).text()) === 'GIF8') return original;
  const url = URL.createObjectURL(original);
  try {
    const img = await decode(url);
    const scale = SIZE / Math.max(img.naturalWidth, img.naturalHeight);
    if (scale >= 1) return original;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/webp', 0.85));
    if (!blob) return original;
    await saveThumb(key, blob).catch(() => {});
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

/** An object URL for the small copy of a picture. */
export function thumbUrl(source: Source): Promise<string> {
  const key = sourceKey(source);
  let url = small.get(key);
  if (!url) {
    url = shrink(source).then(blob => URL.createObjectURL(blob));
    url.catch(() => small.delete(key));
    small.set(key, url);
  }
  return url;
}

/** An object URL for the original; older ones are released. */
export function fullUrl(source: Source): Promise<string> {
  const key = sourceKey(source);
  let url = full.get(key);
  if (!url) {
    // Players and the PDF viewer go by the type, which a stored file does not carry.
    const type = source.kind === 'file' ? MIME[extOf(source.name) ?? ''] : undefined;
    url = readImage(source).then(blob => URL.createObjectURL(type ? new Blob([blob], { type }) : blob));
    url.catch(() => full.delete(key));
    full.set(key, url);
    const oldest = full.keys().next().value!;
    if (full.size > 8) { full.get(oldest)!.then(URL.revokeObjectURL, () => {}); full.delete(oldest); }
  }
  return url;
}

export const loadImage = async (source: Source) => decode(await thumbUrl(source));

export const loadPoster = async (source: Source) => {
  const url = URL.createObjectURL(await poster(source));
  try { return await decode(url); }
  finally { URL.revokeObjectURL(url); }
};

/** The original, for reading its size and colors. Not kept in memory. */
export async function withOriginal<T>(source: Source, use: (img: HTMLImageElement) => T): Promise<T> {
  const url = URL.createObjectURL(await readImage(source));
  try { return use(await decode(url)); }
  finally { URL.revokeObjectURL(url); }
}
