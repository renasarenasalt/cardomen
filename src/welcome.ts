/** The greeting, the first-run slides, and the profile form that is the last of them. */
import { wordmark } from './mark';
import { el } from './dom';
import { avatarNode, squarePhoto, type Profile } from './profile';
import { FIGURES } from './room/people';

const SLIDES = [
  { title: 'Tu mesa de referencias', text: 'Pega o arrastra imágenes a un canvas sin límites y dibuja encima.', shot: 'canvas' },
  { title: 'Todo a mano en Inicio', text: 'Arrastra cualquier cosa sobre otra para crear carpetas, o llévala a un canvas.', shot: 'inicio' },
  { title: 'Ordena por capas', text: 'Agrupa, oculta, bloquea o pasa a monocromo cada capa.', shot: 'capas' },
  { title: 'Preséntate', text: 'Se guarda en tu PC. Puedes cambiarlo cuando quieras.', shot: '' },
];

/** Cards that drift in behind the greeting: color, where they end up, how they lean. */
const CARDS = [
  ['#5aa9ff', -36, -26, -9], ['#ffd166', 33, -30, 8], ['#ff7ac8', -30, 24, 7],
  ['#4fd8c4', 37, 17, -6], ['#b18cff', -8, -37, 4], ['#b8f36b', 11, 36, -4],
] as const;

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
  let back = false;
  const go = (next: number) => { back = next < page; page = next; draw(); };

  const close = (result: Profile) => { root.hidden = true; root.replaceChildren(); done(result); };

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
    const cards = CARDS.map(([color, x, y, lean], n) => {
      const card = el('i');
      card.style.cssText = `--c:${color};--x:${x}vw;--y:${y}vh;--lean:${lean}deg;--n:${n}`;
      return card;
    });
    const logo = wordmark();
    const hello = mode === 'greet' && start.name ? `Hola, ${start.name}` : 'Bienvenido';
    const enter = button(mode === 'greet' ? 'Entrar' : 'Continuar', () => (mode === 'greet' ? close(start) : go(0)), 'primary');
    root.replaceChildren(el('div', { className: 'drift', 'aria-hidden': 'true' }, ...cards), logo,
      el('div', { className: 'head' }, el('h1', { textContent: hello }), el('p', { textContent: 'tu mesa de referencias' })),
      enter, el('div', { className: 'drag' }));
    enter.focus();
  }

  function draw() {
    root.className = page < 0 ? 'greeting' : back ? 'back-step' : '';
    if (page < 0) { greeting(); root.querySelector('.drag')!.setAttribute('data-tauri-drag-region', ''); return; }
    const slide = SLIDES[page], last = page === SLIDES.length - 1;
    const body = slide.shot ? el('img', { className: 'card', src: `/welcome/${slide.shot}.jpg`, alt: 'Captura de la app' }) : form();
    const dots = el('div', { className: 'dots' }, ...(profileOnly ? [] : SLIDES.map((_, n) => el('i', { className: n === page ? 'on' : '' }))));
    const left = el('div', {}, last || profileOnly ? null : button('Saltar', () => go(SLIDES.length - 1), 'skip'));
    const right = el('div', { className: 'next' },
      profileOnly ? button('Cancelar', () => close(start), 'previous') : page ? button('Atrás', () => go(page - 1), 'previous') : null,
      button(profileOnly ? 'Guardar' : last ? 'Empezar' : 'Siguiente', () => { if (last) close({ ...profile, name: profile.name.trim() }); else go(page + 1); }, 'primary'));
    root.replaceChildren(body,
      el('div', { className: 'head' }, el('h1', { textContent: slide.title }), el('p', { textContent: slide.text })),
      el('nav', {}, left, dots, right),
      el('div', { className: 'drag' }));
    root.querySelector('.drag')!.setAttribute('data-tauri-drag-region', '');
  }

  root.hidden = false;
  draw();
}
