/** A short guided tour: the screen dims around one spot and a card explains it. */
import { el } from './dom';

type Step = { target: string; title: string; text: string; canvas?: boolean };

const STEPS: Step[] = [
  { target: '#logo', title: 'El menú de la app', text: 'Aquí están Ajustes (temas, animaciones, actualizaciones), los atajos de teclado, tu perfil y este tour cuando quieras repetirlo.' },
  { target: '#new-tab', title: 'Crear un canvas', text: 'Cada canvas es una pestaña con espacio infinito. También con Ctrl+T. Si cierras todas, vuelves a Inicio.' },
  { target: '#stage', canvas: true, title: 'Pega o arrastra imágenes', text: 'Suelta imágenes del navegador, de tus carpetas o con Ctrl+V directo en el canvas. Dibuja encima con la barra de abajo.' },
  { target: '#mode', canvas: true, title: 'Vector o píxeles', text: 'Vector: cada trazo es un objeto que puedes mover y escalar. Píxeles: pintas como en una app de dibujo y puedes levantar la pintura para transformarla. Cada tipo vive en sus propias capas.' },
  { target: '#open-search', title: 'Navegador y capturas', text: 'Busca en la web o en Pinterest sin salir de la app. Arrastra cualquier imagen al canvas o a la biblioteca: se guarda su enlace, no el archivo.' },
  { target: '#go-library', title: 'Biblioteca', text: 'Aquí guardas imágenes, GIF, vídeos, audio, PDF, notas y paletas de color, en carpetas. Con B la abres junto al canvas.' },
  { target: '#go-home', title: 'Inicio', text: 'Tus canvas recientes y todo lo tuyo. Arrastra cualquier cosa sobre otra para crear carpetas, o llévala a un canvas.' },
];

const MARGIN = 10;

export function startTour(prepare: (canvas: boolean) => void, done: () => void) {
  if (document.querySelector('#tour')) return;
  let at = 0;
  const root = el('div', { id: 'tour', role: 'dialog', 'aria-label': 'Tour de la app' });
  const hole = el('div', { className: 'hole' });
  const title = el('h2'), text = el('p'), count = el('small');
  const skip = el('button', { type: 'button', textContent: 'Saltar' });
  const back = el('button', { type: 'button', textContent: 'Atrás' });
  const next = el('button', { type: 'button', className: 'primary' });
  const card = el('div', { className: 'tour-card' }, title, text, el('div', { className: 'row' }, count, skip, back, next));
  root.append(hole, card);
  document.body.append(root);

  const finish = () => { window.removeEventListener('resize', place); window.removeEventListener('keydown', keys, true); root.remove(); done(); };

  function place() {
    const step = STEPS[at];
    const node = document.querySelector<HTMLElement>(step.target);
    if (!node || node.hidden || !node.getClientRects().length) { hole.style.cssText = 'left:50%;top:40%;width:0;height:0'; card.style.left = `${innerWidth / 2 - 150}px`; card.style.top = '38%'; return; }
    const r = node.getBoundingClientRect();
    const big = r.width > innerWidth * 0.6; // the canvas: frame its middle
    const box = big ? { left: r.left + r.width * 0.3, top: r.top + r.height * 0.25, width: r.width * 0.4, height: r.height * 0.4 } : { left: r.left - 6, top: r.top - 4, width: r.width + 12, height: r.height + 8 };
    Object.assign(hole.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    const below = box.top + box.height + MARGIN + 170 < innerHeight;
    const left = Math.min(Math.max(8, box.left + box.width / 2 - 150), innerWidth - 308);
    card.style.left = `${left}px`;
    card.style.top = `${below ? box.top + box.height + MARGIN : Math.max(8, box.top - MARGIN - card.offsetHeight)}px`;
  }

  function show(n: number) {
    at = n;
    const step = STEPS[n];
    prepare(!!step.canvas);
    title.textContent = step.title;
    text.textContent = step.text;
    count.textContent = `${n + 1} de ${STEPS.length}`;
    back.hidden = !n;
    next.textContent = n === STEPS.length - 1 ? 'Listo' : 'Siguiente';
    requestAnimationFrame(place);
  }

  const forward = () => (at === STEPS.length - 1 ? finish() : show(at + 1));
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); }
    else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); forward(); }
    else if (e.key === 'ArrowLeft' && at) { e.preventDefault(); e.stopPropagation(); show(at - 1); }
  };
  next.onclick = forward;
  back.onclick = () => show(at - 1);
  skip.onclick = finish;
  window.addEventListener('resize', place);
  window.addEventListener('keydown', keys, true);
  show(0);
  next.focus();
}
