import { describe, expect, it } from 'vitest';
import { addActivity, hotRegion } from '../src/activity';
import { Board } from '../src/board';
import { addEntry, addFolder, annotate, emptyLibrary, listEntries, moveEntries, removeEntries, removeFolder, renameFolder } from '../src/library';
import { colorFamily, palette } from '../src/palette';
import { overlap } from '../src/select';
import { closeTab, deleteCanvas, duplicateCanvas, newSession, newTab, openCanvas, renameTab } from '../src/session';

const file = (name: string) => ({ kind: 'file' as const, name });

describe('zona de trabajo', () => {
  it('se queda con la zona donde mas tiempo se trabajo', () => {
    let a = addActivity({}, { x: 10, y: 10 }, 1000);
    a = addActivity(a, { x: 1300, y: -20 }, 700);
    a = addActivity(a, { x: 1350, y: -30 }, 700);
    const r = hotRegion(a)!;
    expect(r.x + r.w / 2).toBe(1500);
    expect(r.y + r.h / 2).toBe(-300);
    expect(hotRegion({})).toBeNull();
  });
  it('se guarda con el canvas', () => {
    const b = new Board();
    b.activity = addActivity(b.activity, { x: 0, y: 0 }, 900);
    const copy = new Board();
    copy.load(b.serialize());
    expect(copy.activity).toEqual(b.activity);
    copy.load('{"version":1,"items":[]}');
    expect(copy.activity).toEqual({});
  });
});

describe('canvas guardados', () => {
  it('no repite nombres despues de eliminar', () => {
    let s = newTab(newSession(), 'b');
    s = newTab(deleteCanvas(s, 'principal'), 'c');
    expect(s.tabs.map(t => t.name)).toEqual(['Canvas 2', 'Canvas 3']);
  });
  it('abre uno cerrado, renombra y duplica sin abrir', () => {
    let s = closeTab(newTab(newSession(), 'b'), 'b');
    s = renameTab(s, 'b', 'Escenarios');
    s = duplicateCanvas(s, 'b', 'c');
    expect(s.closed.map(t => t.name)).toEqual(['Escenarios', 'Escenarios copia']);
    expect(s.active).toBe('principal');
    s = openCanvas(s, 'c');
    expect(s.active).toBe('c');
    expect(s.tabs.map(t => t.id)).toEqual(['principal', 'c']);
  });
  it('elimina abiertos y cerrados, y siempre queda una pestana', () => {
    let s = closeTab(newTab(newSession(), 'b'), 'b');
    s = deleteCanvas(s, 'b');
    expect(s.closed).toEqual([]);
    s = deleteCanvas(s, 'principal', 'nuevo');
    expect(s.tabs.map(t => t.id)).toEqual(['nuevo']);
    expect(s.active).toBe('nuevo');
    expect(s.closed).toEqual([]);
  });
});

describe('biblioteca', () => {
  const make = () => {
    let l = addFolder(addFolder(emptyLibrary(), 'Personajes'), 'Escenarios');
    l = addEntry(l, file('a'), 'Guerrera', 'Personajes');
    l = addEntry(l, file('a'), 'Guerrera', 'Escenarios');
    return addEntry(l, file('b'), 'Castillo', 'Escenarios');
  };
  it('Todo muestra cada imagen una vez y filtra por texto, etiqueta y color', () => {
    let l = make();
    expect(listEntries(l, null)).toHaveLength(2);
    l = annotate(l, 'a', { tags: ['armadura'], colors: ['#2040c0'] });
    expect(listEntries(l, null, 'ARMADU').map(e => e.title)).toEqual(['Guerrera']);
    expect(listEntries(l, null, '', 'azul')).toHaveLength(1);
    expect(listEntries(l, null, '', 'rojo')).toHaveLength(0);
  });
  it('mueve y elimina', () => {
    let l = moveEntries(make(), ['b'], 'Escenarios', 'Personajes');
    expect(listEntries(l, 'Personajes').map(e => e.title).sort()).toEqual(['Castillo', 'Guerrera']);
    l = removeEntries(l, ['a'], 'Personajes');
    expect(listEntries(l, null)).toHaveLength(2);
    l = removeEntries(l, ['a'], null);
    expect(listEntries(l, null).map(e => e.title)).toEqual(['Castillo']);
  });
  it('mover no deja repetidos', () => {
    const l = moveEntries(make(), ['a'], 'Escenarios', 'Personajes');
    expect(listEntries(l, 'Personajes')).toHaveLength(1);
    expect(listEntries(l, 'Escenarios').map(e => e.title)).toEqual(['Castillo']);
  });
  it('renombra y quita carpetas sin perder imagenes; General se queda', () => {
    let l = renameFolder(make(), 'Escenarios', 'Fondos');
    expect(listEntries(l, 'Fondos')).toHaveLength(2);
    l = removeFolder(l, 'Fondos');
    expect(l.folders).toEqual(['General', 'Personajes']);
    expect(listEntries(l, 'General')).toHaveLength(2);
    expect(removeFolder(l, 'General')).toBe(l);
  });
});

describe('encuadre', () => {
  it('recorta el contenido a la zona', () => {
    expect(overlap({ x: 0, y: 0, w: 100, h: 100 }, { x: 40, y: -20, w: 200, h: 60 })).toEqual({ x: 40, y: 0, w: 60, h: 40 });
  });
});

describe('colores', () => {
  it('saca los colores dominantes sin repetir parecidos', () => {
    const px = (r: number, g: number, b: number, n: number) => Array.from({ length: n }, () => [r, g, b, 255]).flat();
    const data = new Uint8ClampedArray([...px(200, 30, 30, 60), ...px(205, 34, 28, 10), ...px(30, 40, 200, 20), ...px(0, 255, 0, 0)]);
    const out = palette(data);
    expect(out).toHaveLength(2);
    expect(colorFamily(out[0])).toBe('rojo');
    expect(colorFamily(out[1])).toBe('azul');
    expect(colorFamily('#808080')).toBe('gris');
    expect(colorFamily('#f0a868')).toBe('naranja');
    expect(colorFamily('#6b4e71')).toBe('violeta');
  });
});
