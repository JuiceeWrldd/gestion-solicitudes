import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { SolicitudesTabla } from '../app/components/dashboard/SolicitudesTabla';
import { descargarCsv } from '../app/utils/csv';
import type { Solicitud } from '../app/types';

// Se arma el CSV de verdad, pero no se descarga (jsdom no sabe descargar archivos)
vi.mock('../app/utils/csv', async (original) => ({
  ...(await original<typeof import('../app/utils/csv')>()),
  descargarCsv: vi.fn(),
}));

// Los comentarios tienen sus propias pruebas; aquí solo se evita que hablen con Firestore
vi.mock('../app/services/comentarios', () => ({
  escucharComentarios: vi.fn(() => () => {}),
  crearComentario: vi.fn(),
}));

const solicitud = (extra: Partial<Solicitud>): Solicitud => ({
  id: 'abcdefgh12345',
  titulo: 'Solicitud',
  tipo: 'Otro',
  estado: 'En revisión',
  fecha: '1/1/2026',
  hora: '10:00',
  autorNombre: 'Ana Gómez',
  autorEmail: 'ana@test.com',
  descripcion: 'detalle',
  prioridad: 'Media',
  respuestaAdmin: null,
  ...extra,
});

const lista: Solicitud[] = [
  solicitud({ id: 'a-impresora', titulo: 'Impresora sin tinta', tipo: 'Soporte Técnico', prioridad: 'Alta' }),
  solicitud({ id: 'b-vacaciones', titulo: 'Vacaciones de diciembre', tipo: 'Recursos Humanos', estado: 'Aprobada' }),
  solicitud({
    id: 'c-camion',
    titulo: 'Camión para el despacho',
    tipo: 'Logística',
    estado: 'Rechazada',
    prioridad: 'Baja',
  }),
];

const mostrar = (extra: { solicitudes?: Solicitud[]; cargando?: boolean; esAdmin?: boolean } = {}) =>
  render(
    <SolicitudesTabla
      solicitudes={extra.solicitudes ?? lista}
      cargando={extra.cargando ?? false}
      esAdmin={extra.esAdmin ?? false}
      miNombre="Ana Gómez"
      onCambiarEstado={vi.fn()}
      onResponder={vi.fn().mockResolvedValue(true)}
      onEditar={vi.fn()}
      onEliminar={vi.fn().mockResolvedValue(true)}
    />,
  );

const buscar = (texto: string) =>
  fireEvent.change(screen.getByLabelText('Buscar solicitudes'), { target: { value: texto } });

describe('SolicitudesTabla', () => {
  describe('lista', () => {
    it('muestra todas las solicitudes y cuántas hay', () => {
      mostrar();

      expect(screen.getByText('Impresora sin tinta')).toBeInTheDocument();
      expect(screen.getByText('Vacaciones de diciembre')).toBeInTheDocument();
      expect(screen.getByText('Camión para el despacho')).toBeInTheDocument();
      expect(screen.getByText('3 solicitudes')).toBeInTheDocument();
    });

    it('usa el singular cuando hay una sola', () => {
      mostrar({ solicitudes: [lista[0]] });
      expect(screen.getByText('1 solicitud')).toBeInTheDocument();
    });

    it('el título cambia según sea admin o usuario', () => {
      const { unmount } = mostrar({ esAdmin: true });
      expect(screen.getByText('Solicitudes de la empresa')).toBeInTheDocument();
      unmount();

      mostrar({ esAdmin: false });
      expect(screen.getByText('Mis solicitudes')).toBeInTheDocument();
    });

    it('mientras carga muestra el aviso y no los filtros', () => {
      mostrar({ cargando: true });

      expect(screen.getByText('Cargando...')).toBeInTheDocument();
      expect(screen.queryByLabelText('Buscar solicitudes')).not.toBeInTheDocument();
    });

    it('sin solicitudes dice que aún no hay, y no ofrece filtros', () => {
      mostrar({ solicitudes: [] });

      expect(screen.getByText('Aún no hay solicitudes.')).toBeInTheDocument();
      expect(screen.queryByLabelText('Buscar solicitudes')).not.toBeInTheDocument();
    });
  });

  describe('búsqueda por texto', () => {
    it('deja solo las que coinciden y cuenta cuántas', () => {
      mostrar();
      buscar('impresora');

      expect(screen.getByText('Impresora sin tinta')).toBeInTheDocument();
      expect(screen.queryByText('Vacaciones de diciembre')).not.toBeInTheDocument();
      expect(screen.getByText('Mostrando 1 de 3')).toBeInTheDocument();
    });

    it('encuentra aunque se escriba sin tilde o en mayúsculas', () => {
      mostrar();
      buscar('CAMION');

      expect(screen.getByText('Camión para el despacho')).toBeInTheDocument();
      expect(screen.queryByText('Impresora sin tinta')).not.toBeInTheDocument();
    });

    it('si nada coincide, lo dice y ofrece limpiar', () => {
      mostrar();
      buscar('zzzz');

      expect(screen.getByText(/Ninguna solicitud coincide/)).toBeInTheDocument();
      expect(screen.getByText('Mostrando 0 de 3')).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Limpiar filtros/ }).length).toBeGreaterThan(0);
    });
  });

  describe('desplegables', () => {
    it('filtra por estado', () => {
      mostrar();
      fireEvent.change(screen.getByLabelText('Filtrar por estado'), { target: { value: 'Aprobada' } });

      expect(screen.getByText('Vacaciones de diciembre')).toBeInTheDocument();
      expect(screen.queryByText('Impresora sin tinta')).not.toBeInTheDocument();
      expect(screen.queryByText('Camión para el despacho')).not.toBeInTheDocument();
    });

    it('filtra por prioridad', () => {
      mostrar();
      fireEvent.change(screen.getByLabelText('Filtrar por prioridad'), { target: { value: 'Baja' } });

      expect(screen.getByText('Camión para el despacho')).toBeInTheDocument();
      expect(screen.queryByText('Impresora sin tinta')).not.toBeInTheDocument();
    });

    it('filtra por categoría', () => {
      mostrar();
      fireEvent.change(screen.getByLabelText('Filtrar por categoría'), { target: { value: 'Soporte Técnico' } });

      expect(screen.getByText('Impresora sin tinta')).toBeInTheDocument();
      expect(screen.queryByText('Vacaciones de diciembre')).not.toBeInTheDocument();
    });

    it('combina el texto con los desplegables', () => {
      mostrar();
      fireEvent.change(screen.getByLabelText('Filtrar por prioridad'), { target: { value: 'Alta' } });
      buscar('vacaciones'); // la de vacaciones es prioridad Media, así que no entra

      expect(screen.getByText(/Ninguna solicitud coincide/)).toBeInTheDocument();
    });
  });

  describe('limpiar filtros', () => {
    it('el botón no aparece mientras no haya filtros', () => {
      mostrar();
      expect(screen.queryByRole('button', { name: /Limpiar filtros/ })).not.toBeInTheDocument();
    });

    it('vuelve a mostrar todas y deja los campos vacíos', () => {
      mostrar();
      buscar('impresora');
      fireEvent.change(screen.getByLabelText('Filtrar por estado'), { target: { value: 'En revisión' } });

      fireEvent.click(screen.getByRole('button', { name: /Limpiar filtros/ }));

      expect(screen.getByText('3 solicitudes')).toBeInTheDocument();
      expect(screen.getByLabelText('Buscar solicitudes')).toHaveValue('');
      expect(screen.getByLabelText('Filtrar por estado')).toHaveValue('');
      expect(screen.getByText('Vacaciones de diciembre')).toBeInTheDocument();
    });

    it('también se puede limpiar desde el aviso de "ninguna coincide"', () => {
      mostrar();
      buscar('zzzz');

      const botones = screen.getAllByRole('button', { name: /Limpiar filtros/ });
      fireEvent.click(botones[botones.length - 1]);

      expect(screen.getByText('3 solicitudes')).toBeInTheDocument();
    });
  });

  it('al abrir una solicitud filtrada se ve su detalle', () => {
    mostrar();
    buscar('camion');

    fireEvent.click(screen.getByText('Camión para el despacho'));

    expect(screen.getByText('Detalle')).toBeInTheDocument();
  });

  it('cada solicitud tiene un botón para abrir y cerrar su detalle (sirve con el teclado)', () => {
    mostrar();

    const boton = screen.getByRole('button', { name: 'Ver detalle de Impresora sin tinta' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(boton);
    expect(screen.getByText('Detalle')).toBeInTheDocument();
    const abierto = screen.getByRole('button', { name: 'Ocultar detalle de Impresora sin tinta' });
    expect(abierto).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(abierto.getAttribute('aria-controls')!)).toContainElement(
      screen.getByText('Detalle'),
    );

    fireEvent.click(abierto);
    expect(screen.queryByText('Detalle')).not.toBeInTheDocument();
  });
});

describe('SolicitudesTabla: aprobar y rechazar', () => {
  afterEach(() => vi.restoreAllMocks());

  const mostrarAdmin = () => {
    const onCambiarEstado = vi.fn();
    render(
      <SolicitudesTabla
        solicitudes={lista}
        cargando={false}
        esAdmin
        miNombre="Admin"
        onCambiarEstado={onCambiarEstado}
        onResponder={vi.fn().mockResolvedValue(true)}
        onEditar={vi.fn()}
        onEliminar={vi.fn().mockResolvedValue(true)}
      />,
    );
    return onCambiarEstado;
  };

  it('los botones tienen nombre, aunque solo muestren un ícono', () => {
    mostrarAdmin();

    expect(screen.getByRole('button', { name: 'Aprobar Impresora sin tinta' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rechazar Impresora sin tinta' })).toBeInTheDocument();
  });

  it('solo las que siguen en revisión se pueden aprobar o rechazar', () => {
    mostrarAdmin();

    expect(screen.getAllByRole('button', { name: /^Aprobar / })).toHaveLength(1);
    expect(screen.getAllByText('Revisada')).toHaveLength(2);
  });

  it('pregunta antes de aprobar, y aprueba si se confirma', () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onCambiarEstado = mostrarAdmin();

    fireEvent.click(screen.getByRole('button', { name: 'Aprobar Impresora sin tinta' }));

    expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('¿Aprobar la solicitud "Impresora sin tinta"?'));
    expect(onCambiarEstado).toHaveBeenCalledWith('a-impresora', 'Aprobada');
  });

  it('pregunta antes de rechazar, y no hace nada si se cancela', () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onCambiarEstado = mostrarAdmin();

    fireEvent.click(screen.getByRole('button', { name: 'Rechazar Impresora sin tinta' }));

    expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('¿Rechazar'));
    expect(onCambiarEstado).not.toHaveBeenCalled();
  });

  it('al pulsar el botón no se abre el detalle de la solicitud', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    mostrarAdmin();

    fireEvent.click(screen.getByRole('button', { name: 'Aprobar Impresora sin tinta' }));

    expect(screen.queryByText('Detalle')).not.toBeInTheDocument();
  });
});

describe('SolicitudesTabla: exportar', () => {
  afterEach(() => vi.mocked(descargarCsv).mockClear());

  it('descarga las que se están viendo, con los filtros puestos', () => {
    mostrar();
    buscar('camion');

    fireEvent.click(screen.getByRole('button', { name: /Exportar/ }));

    expect(descargarCsv).toHaveBeenCalledTimes(1);
    const [csv, nombre] = vi.mocked(descargarCsv).mock.calls[0];
    expect(csv).toContain('Camión para el despacho');
    expect(csv).not.toContain('Impresora sin tinta');
    expect(nombre).toMatch(/^solicitudes-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it('no aparece mientras carga ni cuando no hay nada que exportar', () => {
    const { unmount } = mostrar({ cargando: true });
    expect(screen.queryByRole('button', { name: /Exportar/ })).not.toBeInTheDocument();
    unmount();

    mostrar();
    buscar('no existe nada así');
    expect(screen.queryByRole('button', { name: /Exportar/ })).not.toBeInTheDocument();
  });
});
