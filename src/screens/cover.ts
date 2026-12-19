import { paintArt } from '../cover-art';
import { todoPanel } from './todo';
import { loadCover, lookOf, LOOKS, saveCover, type Cover } from '../cover';
import { editName, el } from '../dom';
import { showMenu, type Command } from '../menu';
import { accepts, isPicture, kindOf } from '../media';
import { keepImage, readImage } from '../store';
import { fullUrl } from '../thumbs';
import { DRAG_TYPE } from '../things';
import type { Source } from '../board';

type CoverActions = {
  name: () => string;
  redraw: () => void;
  /** The pictures behind dragged things, so one can become the background. */
  pictures: (keys: string[]) => Source[];
};

export function coverBanner(menu: HTMLElement, act: CoverActions): HTMLElement | null {
  const cover = loadCover();
  if (cover.hidden) return null;
  const change = (patch: Partial<Cover>) => { saveCover({ ...cover, ...patch }); act.redraw(); };
  const hello = () => (act.name() ? `Hola, ${act.name()}` : 'Bienvenido');

  const title = el('h1', { textContent: cover.title || hello() });
  const text = el('p', { textContent: cover.text || 'tu mesa de referencias' });
  const rename = (node: HTMLElement, key: 'title' | 'text') => () =>
    editName(node, node.textContent ?? '', value => (value === null ? act.redraw() : change({ [key]: value.trim() })));

  const pickImage = () => {
    const input = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime' });
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file && accepts(file)) change({ image: await keepImage(file) });
    };
    input.click();
  };
  const commands = (): Command[] => [
    { label: 'Cambiar titulo', run: rename(title, 'title') },
    { label: 'Cambiar texto', run: rename(text, 'text') },
    { label: 'Fondo', sub: LOOKS.map(l => ({ label: l.name, run: () => change({ look: l.id, image: null }) })) },
    { label: 'Usar imagen, GIF o video…', run: pickImage },
    { label: cover.todo ? 'Ocultar pendientes' : 'Mostrar pendientes', run: () => change({ todo: !cover.todo }) },
    null,
    { label: 'Volver al original', run: () => change({ title: '', text: '', look: LOOKS[0].id, image: null, todo: true }) },
    { label: 'Ocultar portada', run: () => change({ hidden: true }) },
  ];

  const edit = el('button', { className: 'cover-edit', textContent: 'Editar' });
  const art = el('canvas', { className: 'cover-art', 'aria-hidden': 'true' });
  const node = el('div', { className: 'cover', 'aria-label': 'Portada' }, art, el('div', { className: 'words' }, title, text), edit);
  const wrap = el('div', { className: 'cover-wrap' }, node, cover.todo ? todoPanel() : null);
  const look = lookOf(cover);
  node.style.background = look.css;
  node.style.color = look.ink;
  if (look.art && !cover.image) paintArt(art, look.art, { fish: look.fish ?? look.ink, shine: look.shine ?? '#fff' });
  else art.hidden = true;
  if (cover.image && kindOf(cover.image) === 'video') {
    node.classList.add('media');
    node.style.background = '#000';
    art.hidden = true;
    const clip = el('video', { className: 'cover-art', muted: true, loop: true, playsInline: true, autoplay: true });
    clip.muted = true;
    node.prepend(clip);
    void readImage(cover.image).then(blob => {
      clip.src = URL.createObjectURL(blob);
      if (document.documentElement.dataset.motion === 'off') clip.pause(); else void clip.play().catch(() => undefined);
    }).catch(() => node.classList.remove('media'));
    const shade = el('i', { className: 'cover-shade' });
    clip.after(shade);
  } else if (cover.image) {
    node.classList.add('media');
    void fullUrl(cover.image).then(url => { node.style.background = `linear-gradient(90deg,#000a,transparent 70%),url("${url}") center/cover`; })
      .catch(() => node.classList.remove('media'));
  }
  title.ondblclick = rename(title, 'title');
  text.ondblclick = rename(text, 'text');
  edit.onclick = e => { e.stopPropagation(); const r = edit.getBoundingClientRect(); showMenu(menu, r.right - 200, r.bottom + 4, commands()); };
  node.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); showMenu(menu, e.clientX, e.clientY, commands()); };
  // Dropping a picture on the banner makes it the background.
  node.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes(DRAG_TYPE)) { e.preventDefault(); node.classList.add('over'); } });
  node.addEventListener('dragleave', () => node.classList.remove('over'));
  node.addEventListener('drop', e => {
    node.classList.remove('over');
    const data = e.dataTransfer?.getData(DRAG_TYPE);
    if (!data) return;
    e.preventDefault();
    e.stopPropagation();
    const image = act.pictures(JSON.parse(data)).find(c => isPicture(c) || kindOf(c) === 'video');
    if (image) change({ image });
  });
  return wrap;
}
