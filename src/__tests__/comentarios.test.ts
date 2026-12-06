import { describe, it, expect } from 'vitest';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { aComentarios } from '../app/services/comentarios';
import { fechaYHora } from '../app/utils/fechas';

const fakeDoc = (id: string, data: DocumentData) =>
  ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

const fecha = (ms: number) => ({ toMillis: () => ms, toDate: () => new Date(ms) });

describe('aComentarios', () => {
  it('ordena del más antiguo al más nuevo, como una conversación', () => {
    const lista = aComentarios([
      fakeDoc('segundo', { texto: 'B', fecha: fecha(2000) }),
      fakeDoc('tercero', { texto: 'C', fecha: fecha(3000) }),
      fakeDoc('primero', { texto: 'A', fecha: fecha(1000) }),
    ]);
    expect(lista.map((c) => c.id)).toEqual(['primero', 'segundo', 'tercero']);
  });

  it('un comentario sin fecha del servidor todavía queda al final', () => {
    const lista = aComentarios([
      fakeDoc('nuevo', { texto: 'B' }),
      fakeDoc('viejo', { texto: 'A', fecha: fecha(1000) }),
    ]);
    expect(lista.map((c) => c.id)).toEqual(['viejo', 'nuevo']);
    expect(lista[1].fecha).toBe('Reciente');
  });

  it('respeta los datos y pone valores por defecto si faltan', () => {
    const [completo, vacio] = aComentarios([
      fakeDoc('a', { texto: 'Hola', autorId: 'ana', autorNombre: 'Ana Gómez', fecha: fecha(1000) }),
      fakeDoc('b', { fecha: fecha(2000) }),
    ]);
    expect(completo).toMatchObject({ id: 'a', texto: 'Hola', autorId: 'ana', autorNombre: 'Ana Gómez' });
    expect(vacio).toMatchObject({ texto: '', autorId: '', autorNombre: 'Usuario' });
  });
});

describe('fechaYHora', () => {
  it('formatea fecha y hora al estilo de Colombia', () => {
    const { fecha: dia, hora } = fechaYHora(new Date(2026, 10, 20, 9, 5));
    expect(dia).toBe('20/11/2026');
    expect(hora).toMatch(/09:05/);
  });

  it('sin fecha todavía muestra "Reciente"', () => {
    expect(fechaYHora(undefined)).toEqual({ fecha: 'Reciente', hora: '' });
  });
});
