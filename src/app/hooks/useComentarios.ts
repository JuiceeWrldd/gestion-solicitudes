import { useEffect, useState } from 'react';
import { auth } from '../config/firebase';
import { crearComentario, escucharComentarios } from '../services/comentarios';
import type { Comentario } from '../types';

// Comentarios de una solicitud, al día en tiempo real, y la acción de comentar
export function useComentarios(solicitudId: string, miNombre: string) {
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCargando(true);
    // Al cerrar la solicitud se deja de escuchar
    return escucharComentarios(
      solicitudId,
      (lista) => {
        setComentarios(lista);
        setCargando(false);
      },
      (e) => {
        console.error('Error al cargar comentarios:', e);
        setError('No se pudieron cargar los comentarios.');
        setCargando(false);
      },
    );
  }, [solicitudId]);

  const comentar = async (texto: string): Promise<boolean> => {
    try {
      await crearComentario(solicitudId, texto, miNombre);
      setError(null);
      return true;
    } catch (e) {
      console.error('Error al comentar:', e);
      setError('No se pudo enviar el comentario. Intenta de nuevo.');
      return false;
    }
  };

  return { comentarios, cargando, error, comentar, miId: auth.currentUser?.uid };
}
