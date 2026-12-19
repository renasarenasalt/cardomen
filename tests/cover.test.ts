import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadCover, lookOf, saveCover } from '../src/cover';

const data = new Map<string, string>();
beforeEach(() => {
  data.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
});

describe('the banner on Inicio', () => {
  it('starts with the app\'s own wording and water', () => {
    expect(loadCover()).toEqual({ title: '', text: '', look: 'cardumen', image: null, hidden: false, todo: true });
  });

  it('remembers what was changed', () => {
    saveCover({ ...loadCover(), title: 'Mi estudio', look: 'fondo' });
    expect(loadCover().title).toBe('Mi estudio');
    expect(lookOf(loadCover()).name).toBe('Fondo del mar');
  });

  it('survives a damaged value', () => {
    data.set('portada', '{no');
    expect(loadCover().look).toBe('cardumen');
    expect(lookOf({ ...loadCover(), look: 'ya-no-existe' }).id).toBe('cardumen');
  });
});
