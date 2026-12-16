import { describe, expect, it } from 'vitest';
import { Board } from '../src/board';
import { addEntry, addFolder, emptyLibrary, removeFolder, saveNote, upgrade } from '../src/library';
import { kindOf } from '../src/media';
import { pdfFromJpeg } from '../src/pdf';
import { brushCells, stamp } from '../src/pixels';
import { fileCanvases, newSession, newTab } from '../src/session';
import { groupThings, listThings, moveThings, removeThings } from '../src/things';

const file = (name: string) => ({ kind: 'file' as const, name });
const start = () => {
  let library = addEntry(emptyLibrary(), file('a.png'), 'Arbol');
  library = addEntry(library, file('b.mp4'), 'Ola');
  library = saveNote(library, { id: 'n1', title: '', text: 'Idea de portada\nmas', folder: 'General' }, 10);
  return { library, session: newTab(newSession(), 'c2') };
};
const all = { type: null, folder: null, query: '', sort: 'date' as const };

describe('cosas de Inicio', () => {
  it('distingue el tipo por el nombre', () => {
    expect([file('x.GIF'), file('x.pdf'), file('x.m4a'), { kind: 'link' as const, url: 'https://a.b/c?d=1', page: '', title: '' }].map(kindOf))
      .toEqual(['gif', 'pdf', 'audio', 'imagen']);
  });
  it('lista canvas, notas y archivos, y filtra por tipo y texto', () => {
    const { library, session } = start();
    expect(listThings(library, session, all)).toHaveLength(5);
    expect(listThings(library, session, { ...all, type: 'video' }).map(t => t.name)).toEqual(['Ola']);
    expect(listThings(library, session, { ...all, query: 'portada' }).map(t => t.name)).toEqual(['Idea de portada']);
  });
  it('mueve de todo a una carpeta', () => {
    let state = start();
    state = { ...state, library: addFolder(state.library, 'Mar') };
    state = moveThings(state, ['e:a.png', 'n:n1', 'c:c2'], 'Mar');
    expect(listThings(state.library, state.session, { ...all, folder: 'Mar' }).map(t => t.key).sort()).toEqual(['c:c2', 'e:a.png', 'n:n1']);
    expect(moveThings(state, ['n:n1'], 'No existe').library).toBe(state.library);
  });
  it('soltar una cosa sobre otra crea una carpeta con las dos', () => {
    const made = groupThings(start(), ['e:a.png', 'c:principal']);
    expect(made.folder).toBe('Carpeta 1');
    expect(listThings(made.library, made.session, { ...all, folder: 'Carpeta 1' })).toHaveLength(2);
    expect(groupThings(made, ['n:n1']).folder).toBe('Carpeta 2');
  });
  it('eliminar la carpeta devuelve todo a General', () => {
    let state = start();
    state = { ...state, library: addFolder(state.library, 'Mar') };
    state = moveThings(state, ['n:n1', 'e:a.png'], 'Mar');
    const library = removeFolder(state.library, 'Mar');
    expect(library.notes[0].folder).toBe('General');
    expect(library.entries.every(e => e.folder === 'General')).toBe(true);
  });
  it('elimina notas y archivos, y abre bibliotecas viejas', () => {
    expect(removeThings(start().library, ['n:n1', 'e:b.mp4'], null)).toMatchObject({ notes: [], entries: [{ title: 'Arbol' }] });
    expect(upgrade({ folders: ['General'], selected: 'General', entries: [] }).notes).toEqual([]);
    expect(fileCanvases(newSession(), ['principal'], 'Mar').tabs[0].folder).toBe('Mar');
  });
});

describe('capas', () => {
  const stroke = { color: '#ffffff', size: 4, pressure: false, points: [[0, 0, 0.5]] as [number, number, number][] };
  it('lo nuevo va a la capa activa y se pinta por orden de capa', () => {
    const b = new Board();
    const first = b.addStroke(stroke);
    const top = b.addLayer('Tinta');
    const second = b.addStroke(stroke);
    b.active = 'base';
    const third = b.addStroke(stroke);
    expect(b.items.map(i => i.id)).toEqual([first.id, third.id, second.id]);
    b.moveLayer(top.id, 0);
    expect(b.items[0].id).toBe(second.id);
    b.undo();
    expect(b.layers[0].id).toBe('base');
  });
  it('oculta, bloquea, agrupa, combina y borra, con deshacer', () => {
    const b = new Board();
    const a = b.addStroke(stroke), c = b.addStroke(stroke);
    const group = b.group([c.id])!;
    expect(b.itemsOf(group.id).map(i => i.id)).toEqual([c.id]);
    b.setLayer(group.id, { locked: true });
    expect(b.touchable().map(i => i.id)).toEqual([a.id]);
    expect(b.eraseAt({ x: 0, y: 0 }, 5)).toBe(true);
    expect(b.items.map(i => i.id)).toEqual([c.id]);
    b.undo();
    b.setLayer(group.id, { hidden: true });
    expect(b.visible()).toHaveLength(1);
    b.mergeDown(group.id);
    expect(b.layers).toHaveLength(1);
    expect(b.items).toHaveLength(2);
    b.removeLayer('base');
    expect(b.items).toHaveLength(0);
    expect(b.layers).toHaveLength(1);
    b.undo();
    expect(b.items).toHaveLength(2);
  });
  it('las capas se guardan y un canvas viejo abre igual', () => {
    const b = new Board();
    b.addStroke(stroke);
    b.addLayer('Color');
    const copy = new Board();
    copy.load(b.serialize());
    expect(copy.layers.map(l => l.name)).toEqual(['Capa 1', 'Color']);
    expect(copy.active).toBe(b.active);
    copy.load('{"version":1,"items":[]}');
    expect(copy.layers).toHaveLength(1);
  });
});

describe('pdf', () => {
  it('escribe una pagina con la imagen y una tabla correcta', () => {
    const out = pdfFromJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 200, 100);
    const text = new TextDecoder('latin1').decode(out);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 150 75]');
    const xref = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
    for (const [n, m] of [...text.matchAll(/^(\d{10}) 00000 n /gm)].entries()) expect(text.slice(Number(m[1])).startsWith(`${n + 1} 0 obj`)).toBe(true);
  });
});

describe('pincel de pixeles', () => {
  it('el lapiz grafico engorda con la presion y el raton no', () => {
    expect([brushCells(true, 0), brushCells(true, 0.5), brushCells(true, 1), brushCells(false, 1)]).toEqual([1, 3, 4, 1]);
    expect(stamp([0, 0], 1)).toEqual([[0, 0]]);
    expect(stamp([5, 5], 3)).toHaveLength(9);
    expect(stamp([5, 5], 3)).toContainEqual([4, 6]);
  });
});
