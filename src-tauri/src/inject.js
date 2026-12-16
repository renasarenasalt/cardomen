// Runs inside every page of the embedded browser. It can only hand back
// image links, the page link and the title.
(() => {
  if (window.top !== window || window.__refs) return;
  window.__refs = true;

  const chosen = new Map(); // image url -> capture
  let many = false;
  let hovered = null;
  let scrolling = false;

  const best = img => {
    let src = img.currentSrc || img.src || '';
    const set = (img.getAttribute('srcset') || '').split(/,\s+/).map(s => s.trim().split(/\s+/))
      .filter(s => s[0]).sort((a, b) => parseFloat(b[1] || 0) - parseFloat(a[1] || 0));
    if (set.length) src = set[0][0];
    if (!/^https?:/.test(src = src && new URL(src, location.href).href)) return null;
    const pin = src.match(/^(https:\/\/i\.pinimg\.com\/)[^/]+(\/.+)$/);
    return pin ? [`${pin[1]}originals${pin[2]}`, `${pin[1]}736x${pin[2]}`, src] : [src];
  };

  const describe = img => {
    const urls = best(img);
    if (!urls) return null;
    const pin = img.closest('a[href*="/pin/"]');
    return { urls, page: pin ? pin.href : location.href, title: img.alt || document.title };
  };

  const bigEnough = img => img.getBoundingClientRect().width >= 80 && img.getBoundingClientRect().height >= 80;

  function send(list) {
    for (let i = 0; i < list.length; i += 20) {
      const data = encodeURIComponent(JSON.stringify(list.slice(i, i + 20)));
      // Spaced out so one navigation does not cancel the next.
      setTimeout(() => { location.href = `https://ref-capture.invalid/?d=${data}`; }, (i / 20) * 300);
    }
  }

  const host = document.createElement('div');
  host.id = '__refs';
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    *{box-sizing:border-box;font:600 12px "Segoe UI",sans-serif}
    button{border:0;border-radius:9px;min-height:34px;padding:0 12px;cursor:pointer;background:#2a2d32;color:#f2f3f5}
    button.go{background:#b8f36b;color:#141517}
    button:disabled{opacity:.45;cursor:default}
    #bar{position:fixed;z-index:2147483647;left:50%;bottom:12px;transform:translateX(-50%);display:flex;gap:6px;padding:6px;background:#1c1e21;border:1px solid #2c2f34;border-radius:14px;white-space:nowrap}
    #plus{position:fixed;z-index:2147483647;display:none}
    #marks{position:fixed;inset:0;pointer-events:none;z-index:2147483646}
    #marks div{position:fixed;border:3px solid #b8f36b;border-radius:10px;background:#b8f36b26}
  `;
  const make = (tag, id, text, parent) => {
    const el = document.createElement(tag);
    if (id) el.id = id;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  };
  root.append(style);
  const marks = make('div', 'marks', '', root);
  const plus = make('button', 'plus', '+ Capturar', root);
  plus.className = 'go';
  const bar = make('div', 'bar', '', root);
  const pick = make('button', 'pick', 'Elegir varias', bar);
  const all = make('button', 'all', 'Tablero completo', bar);
  const take = make('button', 'take', 'Capturar 0', bar);
  take.className = 'go';

  function paint() {
    marks.replaceChildren();
    for (const img of document.images) {
      const urls = chosen.size && best(img);
      if (!urls || !chosen.has(urls[0])) continue;
      const r = img.getBoundingClientRect();
      const mark = make('div', '', '', marks);
      Object.assign(mark.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    }
    take.textContent = `Capturar ${chosen.size}`;
    take.disabled = !chosen.size;
    all.hidden = !/(^|\.)pinterest\./.test(location.hostname);
  }

  function setMany(on) {
    many = on;
    plus.style.display = 'none';
    pick.textContent = on ? 'Cancelar' : 'Elegir varias';
    if (!on) chosen.clear();
    paint();
  }

  // The topmost image under the pointer, even when the site covers it with overlays.
  const imageAt = (x, y) => document.elementsFromPoint(x, y).find(el => el.tagName === 'IMG' && bigEnough(el));

  addEventListener('mousemove', e => {
    if (many || e.composedPath().includes(host)) return;
    hovered = imageAt(e.clientX, e.clientY) || null;
    if (!hovered || !best(hovered)) { plus.style.display = 'none'; return; }
    const r = hovered.getBoundingClientRect();
    Object.assign(plus.style, { display: 'block', left: `${Math.max(4, r.left + 6)}px`, top: `${Math.max(4, r.top + 6)}px` });
  }, true);

  addEventListener('click', e => {
    if (!many || e.composedPath().includes(host)) return;
    const img = imageAt(e.clientX, e.clientY);
    if (!img) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const item = describe(img);
    if (!item) return;
    if (!chosen.delete(item.urls[0])) chosen.set(item.urls[0], item);
    paint();
  }, true);

  plus.onclick = () => {
    const item = hovered && describe(hovered);
    if (!item) return;
    send([item]);
    plus.textContent = 'Capturada';
    setTimeout(() => (plus.textContent = '+ Capturar'), 900);
  };
  pick.onclick = () => setMany(!many);
  take.onclick = () => { send([...chosen.values()]); setMany(false); };

  // Scrolls the board to the end, choosing every pin. The person then
  // unticks what they do not want and presses Capturar.
  all.onclick = async () => {
    if (scrolling) { scrolling = false; return; }
    scrolling = true;
    if (!many) setMany(true);
    all.textContent = 'Detener';
    scrollTo(0, 0);
    for (let still = 0, rounds = 0; scrolling && still < 5 && rounds < 400; rounds++) {
      const before = chosen.size;
      const feed = document.querySelector('[data-test-id="board-feed"]') || document;
      for (const img of feed.querySelectorAll('img')) {
        const item = bigEnough(img) && describe(img);
        if (item) chosen.set(item.urls[0], item);
      }
      paint();
      scrollBy(0, innerHeight * 0.8);
      await new Promise(r => setTimeout(r, 700));
      still = chosen.size === before ? still + 1 : 0;
    }
    scrolling = false;
    all.textContent = 'Tablero completo';
  };

  // Dragging a picture out of the page carries its links to the canvas.
  const dragged = new WeakMap(); // drag event -> picture
  addEventListener('mousedown', e => {
    // Sites cover pictures with layers; make the layer itself draggable.
    if (e.button === 0 && !many && e.target instanceof HTMLElement && !e.composedPath().includes(host) && imageAt(e.clientX, e.clientY))
      e.target.draggable = true;
  }, true);
  const carry = e => {
    const img = dragged.get(e) || (e.target instanceof HTMLImageElement ? e.target : imageAt(e.clientX, e.clientY));
    const item = img && describe(img);
    if (!item || !e.dataTransfer) return;
    dragged.set(e, img);
    e.dataTransfer.effectAllowed = 'all';
    e.dataTransfer.setData('text/plain', `ref-capture:${JSON.stringify(item)}`);
    e.dataTransfer.setData('text/uri-list', item.urls[item.urls.length - 1]);
    plus.style.display = 'none';
  };
  // Again while bubbling, in case the site overwrote what we set.
  addEventListener('dragstart', carry, true);
  addEventListener('dragstart', carry);

  addEventListener('scroll', () => { plus.style.display = 'none'; if (chosen.size) paint(); }, true);

  const mount = () => { document.documentElement.append(host); paint(); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount);
  else mount();
  // Single-page sites change address without reloading.
  setInterval(() => { if (!host.isConnected) mount(); }, 1000);
})();
