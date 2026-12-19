/** The greeting, the first-run slides, and the profile form that is the last of them. */
import { wordmark } from './mark';
import { el } from './dom';
import { shoal } from './shoal';
import { avatarNode, squarePhoto, type Profile } from './profile';
import { FIGURES } from './room/people';
import { BODY } from './shoal';
import { mountScene } from './welcome-scenes';
import { swim, SWIM_MS } from './welcome-swim';

const SLIDES = [
  { title: 'Tu mesa de referencias', text: 'Pega o arrastra imágenes a un canvas sin límites y dibuja encima.', scene: 0 },
  { title: 'Todo a mano en Inicio', text: 'Arrastra una cosa sobre otra para crear carpetas, o llévala a un canvas.', scene: 1 },
  { title: 'Ordena por capas', text: 'Agrupa, oculta, bloquea o pasa a monocromo cada capa.', scene: 2 },
  { title: 'Vector o píxeles', text: 'Dibuja con trazos que se mueven y escalan, o pinta en píxeles. Cada uno en su capa.', scene: 3 },
  { title: 'Preséntate', text: 'Se guarda en tu PC. Puedes cambiarlo cuando quieras.', scene: -1 },
];

const SVG = 'http://www.w3.org/2000/svg';
const quiet = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The line along the top: a small fish waits at the step you are on. */
function makeTrail() {
  const fish = el('div', { className: 'fish' });
  fish.innerHTML = `<svg viewBox="-80 -32 160 64" aria-hidden="true"><g class="tail"><path d="M-44-6L-73-21C-66-11-63-5-63 0C-63 5-66 11-73 21L-44 6Z"/></g><path d="${BODY.replace(/L-73 21.*$/, 'Z')}"/><circle cx="46" cy="-4" r="3.4" fill="#e0fff6"/></svg>`;
  const stops = SLIDES.map((_, i) => { const d = el('i'); d.style.left = `${i / (SLIDES.length - 1) * 100}%`; return d; });
  return el('div', { className: 'trail', 'aria-hidden': 'true' }, el('div', { className: 'fill' }), ...stops, fish);
}

function moveTrail(trail: HTMLElement, page: number, back: boolean) {
  const at = `${page / (SLIDES.length - 1) * 100}%`;
  trail.querySelector<HTMLElement>('.fish')!.style.left = at;
  trail.querySelector<HTMLElement>('.fish')!.classList.toggle('back', back);
  trail.querySelector<HTMLElement>('.fill')!.style.width = at;
  [...trail.querySelectorAll('i')].forEach((d, i) => d.classList.toggle('done', i <= page));
}

const button = (textContent: string, run: () => void, className = '') => {
  const b = el('button', { type: 'button', textContent, className });
  b.onclick = run;
  return b;
};

/** `profile` is the form alone, opened later from the menu; `greet` is the greeting alone. */
export function openWelcome(start: Profile, done: (p: Profile) => void, mode: 'first' | 'profile' | 'greet' = 'first') {
  const profileOnly = mode === 'profile';
  const root = document.querySelector<HTMLElement>('#welcome')!;
  const profile: Profile = { name: start.name, avatar: start.avatar };
  let page = profileOnly ? SLIDES.length - 1 : -1; // -1 is the greeting
  let back = false, busy = false, trail: HTMLElement | null = null;
  const go = (next: number) => {
    if (busy) return;
    const turning = next < page;
    // The fish crosses and the step changes while it is in front; with motion off it just changes.
    if (quiet()) { back = turning; page = next; draw(); return; }
    busy = true;
    swim(turning, () => { back = turning; page = next; draw(); });
    setTimeout(() => { busy = false; }, SWIM_MS);
  };

  const close = (result: Profile) => {
    const finish = () => { root.classList.remove('closing'); root.hidden = true; root.replaceChildren(); done(result); };
    if (document.documentElement.dataset.motion === 'off') return finish();
    root.classList.add('closing');
    setTimeout(finish, 260);
  };

  function form() {
    const preview = el('button', { className: 'photo', type: 'button', title: 'Subir foto', 'aria-label': 'Subir foto' });
    const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true });
    const figures = el('div', { className: 'figures' });
    const show = () => {
      preview.replaceChildren(profile.avatar.photo !== undefined ? avatarNode(profile.avatar) : el('span', { textContent: 'Subir foto' }));
      [...figures.children].forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.figure === profile.avatar.figure)));
    };
    for (const [id, f] of Object.entries(FIGURES)) {
      const b = el('button', { type: 'button', title: f.name, 'aria-label': f.name }, avatarNode({ figure: id }));
      b.dataset.figure = id;
      b.onclick = () => { profile.avatar = { figure: id }; show(); };
      figures.append(b);
    }
    preview.onclick = () => file.click();
    file.onchange = async () => {
      const picked = file.files?.[0];
      file.value = '';
      if (!picked) return;
      try { profile.avatar = { photo: await squarePhoto(picked) }; show(); }
      catch { preview.replaceChildren(el('span', { textContent: 'No se pudo leer' })); }
    };
    const name = el('input', { className: 'who', value: profile.name, placeholder: 'Tu nombre (opcional)', 'aria-label': 'Nombre', maxLength: 30 });
    name.oninput = () => (profile.name = name.value);
    show();
    return el('div', { className: 'card profile' }, preview, file, el('small', { textContent: 'o elige un avatar' }), figures, name);
  }

  function greeting() {
    const logo = wordmark();
    const hello = mode === 'greet' && start.name ? `Hola, ${start.name}` : 'Bienvenido';
    const enter = button(mode === 'greet' ? 'Entrar' : 'Continuar', () => (mode === 'greet' ? close(start) : go(0)), 'primary');
    root.replaceChildren(shoal(), logo,
      el('div', { className: 'head' }, el('h1', { textContent: hello }), el('p', { textContent: 'tu mesa de referencias' })),
      enter, el('div', { className: 'drag' }));
    enter.focus();
  }

  function draw() {
    if (page < 0) { root.className = 'greeting'; trail = null; greeting(); root.querySelector('.drag')!.setAttribute('data-tauri-drag-region', ''); return; }
    if (!root.classList.contains('tour')) {
      root.replaceChildren();
      trail = null;
      root.append(el('div', { className: 'drag', 'data-tauri-drag-region': '' }));
    }
    root.className = 'tour';
    const drag = root.querySelector('.drag')!;
    const slide = SLIDES[page], last = page === SLIDES.length - 1;
    let shot: HTMLElement, scene: SVGElement | null = null;
    if (slide.scene >= 0) {
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('viewBox', '0 0 900 484');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', slide.title);
      scene = svg;
      shot = el('div', { className: 'shot' }, svg);
    } else shot = el('div', { className: 'shot form' }, form());
    const next = button(profileOnly ? 'Guardar' : last ? 'Empezar' : 'Siguiente', () => { if (last) close({ ...profile, name: profile.name.trim() }); else go(page + 1); }, 'go');
    const act = el('div', { className: 'act' },
      profileOnly ? button('Cancelar', () => close(start), 'ghost') : page ? button('Atrás', () => go(page - 1), 'ghost') : null, next);
    const card = el('div', { className: 'wcard in' }, shot,
      el('div', { className: 'cap' }, el('div', { className: 'txt' }, el('h1', { textContent: slide.title }), el('p', { textContent: slide.text })), act));
    if (!profileOnly) {
      if (!trail) { trail = makeTrail(); root.prepend(trail); }
      moveTrail(trail, page, back);
    }
    root.querySelector('.wcard')?.remove();
    root.querySelector('.skip')?.remove();
    root.insertBefore(card, drag);
    // The paths have to be on the page before the pen can follow them.
    if (scene) mountScene(scene, slide.scene, quiet());
    if (!last && !profileOnly) root.insertBefore(button('Saltar introducción', () => go(SLIDES.length - 1), 'skip'), drag);
    next.focus({ preventScroll: true });
  }

  root.hidden = false;
  draw();
}
