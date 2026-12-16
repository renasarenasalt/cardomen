/** The "about and updates" block inside Ajustes. */
import { el } from '../dom';
import { wordmark } from '../mark';
import type { Updates, UpdateState } from '../updates';

function message({ status, next, percent, error }: UpdateState): string {
  if (status === 'checking') return 'Buscando...';
  if (status === 'current') return 'Tienes la ultima version.';
  if (status === 'available') return `Hay una version nueva: ${next}.`;
  if (status === 'downloading') return `Descargando ${next}: ${percent}%`;
  if (status === 'ready') return `La version ${next} esta lista. Se instala al reiniciar.`;
  if (status === 'installing') return 'Instalando...';
  if (status === 'error') return `No se pudo actualizar: ${error}`;
  return '';
}

export function updatesPanel(updates: Updates | null, version: string): HTMLElement[] {
  const about = el('div', { className: 'about' }, wordmark(), el('small', { textContent: version ? `Version ${version}` : '' }));
  if (!updates) return [el('h3', { textContent: 'Actualizaciones' }), about, el('p', { className: 'update-note', textContent: 'Las actualizaciones funcionan en la app instalada.' })];
  const state = updates.state();
  const auto = el('input', { type: 'checkbox', checked: updates.auto() });
  auto.onchange = () => updates.setAuto(auto.checked);
  const action = state.status === 'ready' ? { label: 'Reiniciar y actualizar', run: updates.install }
    : state.status === 'available' ? { label: 'Descargar', run: updates.download }
      : { label: 'Buscar actualizaciones', run: updates.check };
  const button = el('button', { className: 'primary', textContent: action.label });
  button.disabled = ['checking', 'downloading', 'installing'].includes(state.status);
  button.onclick = () => void action.run();
  return [el('h3', { textContent: 'Actualizaciones' }), about,
    el('label', { className: 'switch' }, auto, el('span', { textContent: 'Descargar las versiones nuevas automaticamente' })),
    el('div', { className: 'update-row' }, button, el('p', { className: 'update-note', role: 'status', textContent: message(state) }))];
}
