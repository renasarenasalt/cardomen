/** Text typed in the search bar: a web address, or else a search. */
export function toAddress(text: string, scope: 'web' | 'pinterest' = 'web'): string {
  const t = text.trim();
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[^\s/]+\.[a-z]{2,}(\/\S*)?$/i.test(t)) return `https://${t}`;
  const q = encodeURIComponent(t);
  return scope === 'pinterest' ? `https://www.pinterest.com/search/pins/?q=${q}` : `https://www.google.com/search?tbm=isch&q=${q}`;
}
