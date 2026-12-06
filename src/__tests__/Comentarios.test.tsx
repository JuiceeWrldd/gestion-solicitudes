import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Comentarios } from '../app/components/dashboard/Comentarios';
import { crearComentario, escucharComentarios } from '../app/services/comentarios';
import type { Comentario } from '../app/types';

vi.mock('../app/config/firebase', () => ({ auth: { currentUser: { uid: 'ana' } }, db: {} }));

// Firestore de mentira: deja mandar la lista de comentarios cuando la prueba quiera
const escucha = vi.hoisted(() => ({
  alCambiar: null as null | ((lista: unknown[]) => void),
  alFallar: null as null | ((error: Error) => void),
  dejarDeEscuchar: vi.fn(),
}));

vi.mock('../app/services/comentarios', () => ({
  escucharComentarios: vi.fn((_id, alCambiar, alFallar) => {
    escucha.alCambiar = alCambiar;
    escucha.alFallar = alFallar;
    return escucha.dejarDeEscuchar;
  }),
  crearComentario: vi.fn(),
}));

const comentario = (id: string, extra: Partial<Comentario> = {}): Comentario => ({
  id,
  texto: `Comentario ${id}`,
  autorId: 'admin',
  autorNombre: 'Laura Méndez',
  fecha: '1/12/2026',
  hora: '10:00',
  ...extra,
});

const llega = (lista: Comentario[]) => act(() => escucha.alCambiar?.(lista));
const escribir = (texto: string) =>
  fireEvent.change(screen.getByLabelText('Escribe un comentario'), { target: { value: texto } });
const botonComentar = () => screen.getByRole('button', { name: 'Comentar' });

describe('Comentarios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    escucha.alCambiar = null;
    escucha.alFallar = null;
  });

  it('escucha los comentarios de su solicitud y deja de escuchar al cerrarse', () => {
    const { unmount } = render(<Comentarios solicitudId="sol-1" miNombre="Ana Gómez" />);

    expect(escucharComentarios).toHaveBeenCalledWith('sol-1', expect.any(Function), expect.any(Function));
    expect(screen.getByText('Cargando comentarios...')).toBeInTheDocument();

    unmount();
    expect(escucha.dejarDeEscuchar).toHaveBeenCalled();
  });

  it('avisa cuando todavía no hay comentarios', () => {
    render(<Comentarios solicitudId="sol-1" miNombre="Ana Gómez" />);
    llega([]);

    expect(screen.getByText('Todavía no hay comentarios.')).toBeInTheDocument();
  });

  it('muestra cada comentario con su autor, y los propios como "Tú"', () => {
    render(<Comentarios solicitudId="sol-1" miNombre="Ana Gómez" />);
    llega([
      comentario('1', { texto: '¿Qué modelo de impresora es?' }),
      comentario('2', { texto: 'Es la HP del pasillo.\nLa de color.', autorId: 'ana', autorNombre: 'Ana Gómez' }),
    ]);

    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Laura Méndez');
    expect(items[0]).toHaveTextContent('¿Qué modelo de impresora es?');
    expect(items[1]).toHaveTextContent('Tú');
    expect(items[1]).not.toHaveTextContent('Ana Gómez');
    expect(screen.getByText(/La de color/)).toHaveClass('whitespace-pre-wrap');
  });

  it('envía el comentario limpio, con su nombre, y vacía el campo', async () => {
    vi.mocked(crearComentario).mockResolvedValue();
    render(<Comentarios solicitudId="sol-1" miNombre="Ana Gómez" />);
    llega([]);

    expect(botonComentar()).toBeDisabled();
    escribir('  <b>Ya</b> la revisé  ');
    fireEvent.click(botonComentar());

    await waitFor(() => expect(crearComentario).toHaveBeenCalledWith('sol-1', 'Ya la revisé', 'Ana Gómez'));
    await waitFor(() => expect(screen.getByLabelText('Escribe un comentario')).toHaveValue(''));
  });

  it('si no se puede enviar, avisa y deja el texto para intentar de nuevo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(crearComentario).mockRejectedValue(new Error('sin red'));
    render(<Comentarios solicitudId="sol-1" miNombre="Ana Gómez" />);
    llega([]);

    escribir('Hola');
    fireEvent.click(botonComentar());

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo enviar el comentario');
    expect(screen.getByLabelText('Escribe un comentario')).toHaveValue('Hola');
  });

  it('si no se pueden cargar, lo avisa', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Comentarios solicitudId="sol-1" miNombre="Ana Gómez" />);
    act(() => escucha.alFallar?.(new Error('permiso')));

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los comentarios.');
    expect(screen.queryByText('Cargando comentarios...')).not.toBeInTheDocument();
  });
});
