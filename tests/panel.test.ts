import { describe, expect, it } from 'vitest';
import { clampPanel, toggleWidth } from '../src/panel';

describe('panel del navegador', () => {
  it('no baja de 320 ni deja el canvas con menos de 320', () => {
    expect(clampPanel(100, 1400)).toBe(320);
    expect(clampPanel(2000, 1400)).toBe(1080);
    expect(clampPanel(500, 1400)).toBe(500);
    expect(clampPanel(500, 500)).toBe(320);
  });
  it('el boton alterna entre ancho maximo y el ancho anterior', () => {
    expect(toggleWidth(440, 440, 1400)).toBe(1080);
    expect(toggleWidth(1080, 440, 1400)).toBe(440);
    expect(toggleWidth(1080, 1080, 1400)).toBe(440);
  });
});
