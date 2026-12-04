import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as api from '../app/services/solicitudes';
import { useSolicitudes } from '../app/hooks/useSolicitudes';
import type { PerfilUsuario, Solicitud } from '../app/types';

vi.mock('../app/config/firebase', () => ({ auth: { currentUser: { uid: 'u1' } }, db: {} }));
// Firestore de mentira: guarda a quién se escucha y deja mandar listas cuando la prueba quiera,
// como haría Firestore al empezar y cada vez que alguien cambia algo
const escucha = vi.hoisted(() => ({
  alCambiar: null as null | ((lista: unknown[]) => void),
  alFallar: null as null | ((error: Error) => void),
  dejarDeEscuchar: vi.fn(),
}));

vi.mock('../app/services/solicitudes', () => ({
  escucharSolicitudes: vi.fn((_deQuien, alCambiar, alFallar) => {
    escucha.alCambiar = alCambiar;
    escucha.alFallar = alFallar;
    return escucha.dejarDeEscuchar;
  }),
  crearSolicitud: vi.fn(),
  editarSolicitud: vi.fn(),
  actualizarEstadoSolicitud: vi.fn(),
  guardarRespuestaAdmin: vi.fn(),
  borrarSolicitud: vi.fn(),
}));

const perfil = (extra: Partial<PerfilUsuario> = {}): PerfilUsuario => ({
  nombre: 'Ana',
  email: 'ana@test.com',
  departamento: 'Logística',
  rol: 'usuario',
  fechaRegistro: new Date(),
  orgId: 'gestiosync',
  ...extra,
});

const solicitud = (id: string, extra: Partial<Solicitud> = {}): Solicitud => ({
  id,
  titulo: `Solicitud ${id}`,
  tipo: 'Otro',
  estado: 'En revisión',
  fecha: '1/1/2026',
  hora: '10:00',
  autorNombre: 'Ana',
  autorEmail: 'ana@test.com',
  descripcion: 'detalle',
  prioridad: 'Media',
  respuestaAdmin: null,
  ...extra,
});

const datos = { titulo: 'T', tipo: 'Otro', descripcion: 'D'.repeat(25), prioridad: 'Baja' as const };

// Firestore manda una lista nueva
const llega = (lista: Solicitud[]) => act(() => escucha.alCambiar?.(lista));

describe('useSolicitudes', () => {
  const onError = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    escucha.alCambiar = null;
    escucha.alFallar = null;
  });

  describe('escuchar la lista', () => {
    it('un usuario normal escucha solo sus solicitudes', () => {
      const { result } = renderHook(() => useSolicitudes(perfil(), onError));

      expect(api.escucharSolicitudes).toHaveBeenCalledWith(
        { usuario: 'u1' },
        expect.any(Function),
        expect.any(Function),
      );
      expect(result.current.cargando).toBe(true);

      llega([solicitud('a'), solicitud('b')]);
      expect(result.current.cargando).toBe(false);
      expect(result.current.solicitudes).toHaveLength(2);
    });

    it('un admin escucha las solicitudes de su empresa', () => {
      const { result } = renderHook(() => useSolicitudes(perfil({ rol: 'admin' }), onError));

      expect(api.escucharSolicitudes).toHaveBeenCalledWith(
        { empresa: 'gestiosync' },
        expect.any(Function),
        expect.any(Function),
      );
      llega([solicitud('x'), solicitud('y'), solicitud('z')]);
      expect(result.current.solicitudes).toHaveLength(3);
    });

    it('lo que cambia otra persona aparece solo, sin recargar', () => {
      const { result } = renderHook(() => useSolicitudes(perfil(), onError));
      llega([solicitud('a')]);

      // el admin la aprueba desde su computador y llega una nueva solicitud
      llega([solicitud('a', { estado: 'Aprobada' }), solicitud('b')]);

      expect(result.current.solicitudes.map((s) => [s.id, s.estado])).toEqual([
        ['a', 'Aprobada'],
        ['b', 'En revisión'],
      ]);
    });

    it('al salir del panel deja de escuchar', () => {
      const { unmount } = renderHook(() => useSolicitudes(perfil(), onError));
      unmount();
      expect(escucha.dejarDeEscuchar).toHaveBeenCalledTimes(1);
    });

    it('un admin sin empresa no escucha nada y recibe un aviso', () => {
      const { result } = renderHook(() => useSolicitudes(perfil({ rol: 'admin', orgId: undefined }), onError));

      expect(api.escucharSolicitudes).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledWith('Tu cuenta no tiene una empresa asignada.');
      expect(result.current.cargando).toBe(false);
      expect(result.current.solicitudes).toEqual([]);
    });

    it('no escucha mientras el perfil no ha cargado', () => {
      renderHook(() => useSolicitudes(null, onError));
      expect(api.escucharSolicitudes).not.toHaveBeenCalled();
    });

    it('no escucha si la cuenta está desactivada', () => {
      renderHook(() => useSolicitudes(perfil({ activo: false }), onError));
      expect(api.escucharSolicitudes).not.toHaveBeenCalled();
    });

    it('avisa si Firestore no deja leer', () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { result } = renderHook(() => useSolicitudes(perfil(), onError));

      act(() => escucha.alFallar?.(new Error('sin permisos')));

      expect(result.current.cargando).toBe(false);
      expect(onError).toHaveBeenCalledWith('No se pudieron cargar las solicitudes. Intenta de nuevo.');
    });
  });

  describe('acciones', () => {
    const listo = (p = perfil()) => {
      const hook = renderHook(() => useSolicitudes(p, onError));
      llega([solicitud('a'), solicitud('b')]);
      return hook.result;
    };

    it('cambiarEstado lo guarda en Firestore (la lista cambia cuando Firestore avisa)', async () => {
      const result = listo();

      await act(() => result.current.cambiarEstado('a', 'Aprobada'));

      expect(api.actualizarEstadoSolicitud).toHaveBeenCalledWith('a', 'Aprobada');
      expect(onError).not.toHaveBeenCalled();
    });

    it('cambiarEstado avisa si falla', async () => {
      vi.mocked(api.actualizarEstadoSolicitud).mockRejectedValue(new Error('x'));
      const result = listo();

      await act(() => result.current.cambiarEstado('a', 'Rechazada'));

      expect(onError).toHaveBeenCalledWith('No se pudo cambiar el estado de la solicitud.');
    });

    it('responder guarda la respuesta', async () => {
      const result = listo();

      let ok = false;
      await act(async () => {
        ok = await result.current.responder('a', 'Listo, ya quedó');
      });

      expect(ok).toBe(true);
      expect(api.guardarRespuestaAdmin).toHaveBeenCalledWith('a', 'Listo, ya quedó');
    });

    it('responder devuelve false y avisa si falla', async () => {
      vi.mocked(api.guardarRespuestaAdmin).mockRejectedValue(new Error('x'));
      const result = listo();

      let ok = true;
      await act(async () => {
        ok = await result.current.responder('a', 'Hola');
      });

      expect(ok).toBe(false);
      expect(onError).toHaveBeenCalledWith('No se pudo enviar la respuesta.');
    });

    it('eliminar la borra de Firestore', async () => {
      const result = listo();

      let ok = false;
      await act(async () => {
        ok = await result.current.eliminar('a');
      });

      expect(ok).toBe(true);
      expect(api.borrarSolicitud).toHaveBeenCalledWith('a');
    });

    it('eliminar devuelve false y avisa si falla', async () => {
      vi.mocked(api.borrarSolicitud).mockRejectedValue(new Error('x'));
      const result = listo();

      let ok = true;
      await act(async () => {
        ok = await result.current.eliminar('a');
      });

      expect(ok).toBe(false);
      expect(onError).toHaveBeenCalledWith('No se pudo eliminar la solicitud.');
      expect(result.current.solicitudes).toHaveLength(2);
    });
  });

  describe('guardar', () => {
    const listo = (p = perfil()) => {
      const hook = renderHook(() => useSolicitudes(p, onError));
      llega([]);
      return hook.result;
    };

    it('crea una solicitud nueva con la empresa y el nombre del usuario', async () => {
      const result = listo();

      let ok = false;
      await act(async () => {
        ok = await result.current.guardar(datos, null);
      });

      expect(ok).toBe(true);
      expect(api.crearSolicitud).toHaveBeenCalledWith(datos, 'gestiosync', 'Ana');
    });

    it('edita la solicitud si recibe su id', async () => {
      const result = listo();

      await act(async () => {
        await result.current.guardar(datos, 'abc');
      });

      expect(api.editarSolicitud).toHaveBeenCalledWith('abc', datos);
      expect(api.crearSolicitud).not.toHaveBeenCalled();
    });

    it('no crea nada si el usuario no tiene empresa', async () => {
      const result = listo(perfil({ orgId: undefined }));

      let ok = true;
      await act(async () => {
        ok = await result.current.guardar(datos, null);
      });

      expect(ok).toBe(false);
      expect(api.crearSolicitud).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledWith(expect.stringContaining('no tiene una empresa asignada'));
    });

    it('devuelve false y avisa si Firestore rechaza la escritura', async () => {
      vi.mocked(api.crearSolicitud).mockRejectedValue(new Error('permission-denied'));
      const result = listo();

      let ok = true;
      await act(async () => {
        ok = await result.current.guardar(datos, null);
      });

      expect(ok).toBe(false);
      expect(onError).toHaveBeenCalledWith(expect.stringContaining('No se pudo guardar la solicitud'));
    });
  });
});
