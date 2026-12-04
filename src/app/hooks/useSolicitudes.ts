import { useEffect, useState } from 'react';
import { auth } from '../config/firebase';
import {
  actualizarEstadoSolicitud,
  borrarSolicitud,
  crearSolicitud,
  editarSolicitud,
  escucharSolicitudes,
  guardarRespuestaAdmin,
  type DatosSolicitud,
} from '../services/solicitudes';
import type { EstadoSolicitud, PerfilUsuario, Solicitud } from '../types';

// Lista de solicitudes, al día en tiempo real, y las acciones sobre ellas. Cada acción avisa con onError
// si falla. Las acciones no tocan la lista: Firestore avisa del cambio y la lista se actualiza sola.
export function useSolicitudes(perfil: PerfilUsuario | null, onError: (mensaje: string) => void) {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [cargando, setCargando] = useState(true);

  const rol = perfil?.rol;
  const orgId = perfil?.orgId;
  const listo = perfil !== null && perfil.activo !== false;

  useEffect(() => {
    const user = auth.currentUser;
    if (!listo || !user || !rol) return;

    const esAdmin = rol === 'admin';
    if (esAdmin && !orgId) {
      setSolicitudes([]);
      setCargando(false);
      onError('Tu cuenta no tiene una empresa asignada.');
      return;
    }

    setCargando(true);
    // Al salir del panel (o si cambia el perfil) se deja de escuchar
    return escucharSolicitudes(
      esAdmin && orgId ? { empresa: orgId } : { usuario: user.uid },
      (lista) => {
        setSolicitudes(lista);
        setCargando(false);
      },
      (error) => {
        console.error('Error al obtener datos:', error);
        onError('No se pudieron cargar las solicitudes. Intenta de nuevo.');
        setCargando(false);
      },
    );
  }, [listo, rol, orgId, onError]);

  const cambiarEstado = async (id: string, estado: EstadoSolicitud) => {
    try {
      await actualizarEstadoSolicitud(id, estado);
    } catch (error) {
      console.error('Error actualizando estado:', error);
      onError('No se pudo cambiar el estado de la solicitud.');
    }
  };

  const responder = async (id: string, respuesta: string): Promise<boolean> => {
    try {
      await guardarRespuestaAdmin(id, respuesta);
      return true;
    } catch (error) {
      console.error('Error al responder:', error);
      onError('No se pudo enviar la respuesta.');
      return false;
    }
  };

  const eliminar = async (id: string): Promise<boolean> => {
    try {
      await borrarSolicitud(id);
      return true;
    } catch (error) {
      console.error('Error eliminando documento:', error);
      onError('No se pudo eliminar la solicitud.');
      return false;
    }
  };

  // Crea una solicitud nueva o, si llega idEdicion, actualiza esa
  const guardar = async (datos: DatosSolicitud, idEdicion: string | null): Promise<boolean> => {
    try {
      if (idEdicion) {
        await editarSolicitud(idEdicion, datos);
      } else {
        if (!orgId) {
          onError('Tu cuenta no tiene una empresa asignada. Pídele a tu administrador que la configure.');
          return false;
        }
        await crearSolicitud(datos, orgId, perfil?.nombre ?? '');
      }
      return true;
    } catch (error) {
      console.error('Error de escritura:', error);
      onError('No se pudo guardar la solicitud. Revisa tu conexión e intenta de nuevo.');
      return false;
    }
  };

  return { solicitudes, cargando, cambiarEstado, responder, eliminar, guardar };
}
