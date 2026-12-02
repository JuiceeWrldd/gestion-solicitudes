import { describe, expect, it } from 'vitest';
import { nombreCsv, solicitudesACsv } from '../app/utils/csv';
import type { Solicitud } from '../app/types';

const solicitud = (extra: Partial<Solicitud> = {}): Solicitud => ({
  id: 'abcdefgh12345',
  titulo: 'Impresora sin tinta',
  tipo: 'Soporte Técnico',
  estado: 'En revisión',
  fecha: '1/12/2026',
  hora: '10:00 a. m.',
  autorNombre: 'Ana Gómez',
  autorEmail: 'ana@empresa.com',
  descripcion: 'La impresora del segundo piso no imprime.',
  prioridad: 'Alta',
  respuestaAdmin: null,
  ...extra,
});

// Filas del CSV sin la marca UTF-8 del principio
const filas = (csv: string) => csv.slice(1).split('\r\n');

describe('solicitudesACsv', () => {
  it('empieza con la marca UTF-8 para que Excel lea bien las tildes', () => {
    expect(solicitudesACsv([]).charCodeAt(0)).toBe(0xfeff);
  });

  it('pone los encabezados y una fila por solicitud, separadas por punto y coma', () => {
    const [encabezado, fila, ...resto] = filas(solicitudesACsv([solicitud()]));

    expect(encabezado.split(';')[0]).toBe('"Referencia"');
    expect(encabezado).toContain('"Respuesta del administrador"');
    expect(fila.split(';')).toEqual([
      '"abcdefgh"',
      '"Impresora sin tinta"',
      '"Soporte Técnico"',
      '"Alta"',
      '"En revisión"',
      '"Ana Gómez"',
      '"ana@empresa.com"',
      '"1/12/2026"',
      '"10:00 a. m."',
      '"La impresora del segundo piso no imprime."',
      '""',
    ]);
    expect(resto).toEqual([]);
  });

  it('las comillas, los punto y coma y los saltos de línea no rompen las columnas', () => {
    const csv = solicitudesACsv([solicitud({ titulo: 'Pedido "urgente"; hoy', descripcion: 'Línea 1\nLínea 2' })]);

    expect(csv).toContain('"Pedido ""urgente""; hoy"');
    expect(csv).toContain('"Línea 1\nLínea 2"');
  });

  it('lo que Excel tomaría como fórmula se guarda como texto', () => {
    const csv = solicitudesACsv([
      solicitud({ titulo: '=HYPERLINK("x")', descripcion: '+57 300', autorNombre: '@ana' }),
    ]);

    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"'+57 300"`);
    expect(csv).toContain(`"'@ana"`);
  });
});

describe('nombreCsv', () => {
  it('lleva la fecha del día con dos cifras en mes y día', () => {
    expect(nombreCsv(new Date(2026, 0, 5))).toBe('solicitudes-2026-01-05.csv');
  });
});
