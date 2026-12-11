import { useCallback, useEffect, useState } from 'react';
import { FirebaseError } from 'firebase/app';
import {
  CuentaSinPerfilError,
  cambiarActivo,
  cambiarDepartamento,
  cambiarRol,
  crearIntegrante,
  enviarInvitacion,
  obtenerIntegrantes,
  type NuevoIntegrante,
} from '../services/integrantes';
import type { Integrante, Rol } from '../types';

// Equipo de la empresa y las acciones del admin sobre él. Los errores quedan en `error` para mostrarlos.
export function useIntegrantes(orgId: string) {
  const [integrantes, setIntegrantes] = useState<Integrante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setIntegrantes(await obtenerIntegrantes(orgId));
    } catch (err) {
      console.error('Error al cargar integrantes:', err);
      setError('No se pudieron cargar los integrantes.');
    } finally {
      setCargando(false);
    }
  }, [orgId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Manda (o vuelve a mandar) el correo de invitación. No lanza error: devuelve si se pudo enviar,
  // porque si falla la persona igual puede entrar con la clave temporal
  const invitar = async (email: string): Promise<boolean> => {
    try {
      await enviarInvitacion(email);
      return true;
    } catch (err) {
      console.error('Error al enviar la invitación:', err);
      return false;
    }
  };

  // Crea el integrante y le manda la invitación. Devuelve la contraseña temporal (el respaldo por si el correo
  // no llega) y si la invitación salió, o null si no se pudo crear
  const crear = async (
    datos: Omit<NuevoIntegrante, 'orgId'>,
  ): Promise<{ clave: string; invitacionEnviada: boolean } | null> => {
    setError(null);
    try {
      const clave = await crearIntegrante({ ...datos, orgId });
      cargar();
      return { clave, invitacionEnviada: await invitar(datos.email) };
    } catch (err) {
      console.error('Error al crear integrante:', err);
      if (err instanceof FirebaseError && err.code === 'auth/email-already-in-use') {
        setError('Ya existe una cuenta con ese correo.');
      } else if (err instanceof CuentaSinPerfilError) {
        setError(
          'La cuenta se creó, pero no se pudo guardar su perfil ni deshacer el cambio. Ese correo quedó ocupado: bórralo desde la consola de Firebase.',
        );
      } else {
        setError('No se pudo crear el integrante. Revisa los datos e intenta de nuevo.');
      }
      return null;
    }
  };

  const moverDeOficina = async (id: string, departamento: string) => {
    try {
      await cambiarDepartamento(id, departamento);
      setIntegrantes((prev) => prev.map((i) => (i.id === id ? { ...i, departamento } : i)));
    } catch (err) {
      console.error('Error al cambiar la oficina:', err);
      setError('No se pudo cambiar la oficina.');
    }
  };

  const activar = async (id: string, activo: boolean) => {
    try {
      await cambiarActivo(id, activo);
      setIntegrantes((prev) => prev.map((i) => (i.id === id ? { ...i, activo } : i)));
    } catch (err) {
      console.error('Error al cambiar el estado:', err);
      setError('No se pudo cambiar el estado del integrante.');
    }
  };

  // Nombrar o quitar administradores de la empresa
  const asignarRol = async (id: string, rol: Rol) => {
    try {
      await cambiarRol(id, rol);
      setIntegrantes((prev) => prev.map((i) => (i.id === id ? { ...i, rol } : i)));
    } catch (err) {
      console.error('Error al cambiar el rol:', err);
      setError('No se pudo cambiar el rol del integrante.');
    }
  };

  return { integrantes, cargando, error, setError, crear, invitar, moverDeOficina, activar, asignarRol };
}
