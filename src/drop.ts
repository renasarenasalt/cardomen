/** What a picture dragged from a web page brings with it. */
import type { Capture } from './browser';

/** The embedded browser marks its drags with this; see inject.js. */
export const MARK = 'ref-capture:';
export type Dragged = { plain: string; html: string; uriList: string };

const web = (u: unknown): u is string => typeof u === 'string' && /^https?:\/\//i.test(u);

function sizes(url: string): string[] {
  const pin = url.match(/^(https:\/\/i\.pinimg\.com\/)[^/]+(\/.+)$/);
  return pin ? [...new Set([`${pin[1]}originals${pin[2]}`, `${pin[1]}736x${pin[2]}`, url])] : [url];
}

const attribute = (tag: string, name: string) =>
  (tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'))?.slice(2).find(v => v !== undefined) ?? '')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

export function draggedCapture({ plain, html, uriList }: Dragged): Capture | null {
  if (plain.startsWith(MARK)) {
    try {
      const c = JSON.parse(plain.slice(MARK.length));
      const urls: string[] = c.urls.filter(web).slice(0, 4);
      if (!urls.length) return null;
      return { urls, page: web(c.page) ? c.page : urls[0], title: String(c.title ?? '').slice(0, 200) };
    } catch { return null; }
  }
  const link = uriList.split(/\r?\n/).find(l => l && !l.startsWith('#')) ?? '';
  const img = html.match(/<img\b[^>]*>/i)?.[0] ?? '';
  let src = attribute(img, 'src');
  let page = link;
  if (!web(src)) {
    // A bare link only counts when it clearly is a picture.
    src = web(link) && (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(link) || link.startsWith('https://i.pinimg.com/')) ? link : '';
    page = src;
  }
  if (!src) return null;
  return { urls: sizes(src), page: web(page) ? page : src, title: attribute(img, 'alt').slice(0, 200) };
}
