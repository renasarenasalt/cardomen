import { describe, expect, it } from 'vitest';
import { draggedCapture, MARK } from '../src/drop';

const none = { plain: '', html: '', uriList: '' };

describe('arrastrar desde un navegador', () => {
  it('usa lo que manda el navegador de la app', () => {
    const c = { urls: ['https://a.com/big.jpg', 'https://a.com/s.jpg'], page: 'https://a.com/p', title: 'Casco' };
    expect(draggedCapture({ ...none, plain: MARK + JSON.stringify(c) })).toEqual(c);
  });
  it('descarta direcciones que no son de la web', () => {
    const bad = MARK + JSON.stringify({ urls: ['file:///x', 'javascript:1'], page: 'x', title: 't' });
    expect(draggedCapture({ ...none, plain: bad })).toBeNull();
    expect(draggedCapture({ ...none, plain: MARK + '{roto' })).toBeNull();
  });
  it('desde otro navegador toma la imagen del HTML, no el enlace que la envuelve', () => {
    const html = '<meta charset="utf-8"><a href="https://a.com/p"><img alt="Capa roja" src="https://a.com/i.jpg?x=1&amp;y=2"></a>';
    expect(draggedCapture({ plain: '', html, uriList: 'https://a.com/p' }))
      .toEqual({ urls: ['https://a.com/i.jpg?x=1&y=2'], page: 'https://a.com/p', title: 'Capa roja' });
  });
  it('pide la version grande de Pinterest', () => {
    const got = draggedCapture({ ...none, uriList: 'https://i.pinimg.com/236x/ab/c.jpg' })!;
    expect(got.urls[0]).toBe('https://i.pinimg.com/originals/ab/c.jpg');
    expect(got.urls).toContain('https://i.pinimg.com/236x/ab/c.jpg');
  });
  it('ignora enlaces y texto que no son imagenes', () => {
    expect(draggedCapture({ ...none, uriList: 'https://a.com/articulo', plain: 'hola' })).toBeNull();
    expect(draggedCapture(none)).toBeNull();
  });
});
