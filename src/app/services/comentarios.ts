import {
  addDoc,
  collection,
  onSnapshot,
  serverTimestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { fechaYHora } from '../utils/fechas';
import type { Comentario } from '../types';

const comentariosDe = (solicitudId: string) => collection(db, 'solicitudes', solicitudId, 'comentarios');

// Como en las solicitudes: un comentario recién enviado usa la hora local mientras llega la del servidor
const leer = (d: QueryDocumentSnapshot<DocumentData>) => d.data({ serverTimestamps: 'estimate' });

// Convierte los documentos en comentarios listos para mostrar, del más antiguo al más nuevo (como un chat)
export function aComentarios(docs: QueryDocumentSnapshot<DocumentData>[]): Comentario[] {
  const ahora = Date.now();
  const ordenados = [...docs].sort(
    (a, b) => (leer(a).fecha?.toMillis() ?? ahora) - (leer(b).fecha?.toMillis() ?? ahora),
  );

  return ordenados.map((d) => {
    const data = leer(d);
    return {
      id: d.id,
      texto: data.texto ?? '',
      autorId: data.autorId ?? '',
      autorNombre: data.autorNombre || 'Usuario',
      ...fechaYHora(data.fecha?.toDate()),
    };
  });
}

// Escucha en tiempo real los comentarios de una solicitud. Devuelve la función que deja de escuchar.
export function escucharComentarios(
  solicitudId: string,
  alCambiar: (comentarios: Comentario[]) => void,
  alFallar: (error: Error) => void,
): () => void {
  return onSnapshot(comentariosDe(solicitudId), (snap) => alCambiar(aComentarios(snap.docs)), alFallar);
}

// El nombre del autor tiene que ser el de su perfil: las reglas lo comprueban
export async function crearComentario(solicitudId: string, texto: string, autorNombre: string) {
  await addDoc(comentariosDe(solicitudId), {
    texto,
    autorId: auth.currentUser?.uid,
    autorNombre,
    fecha: serverTimestamp(),
  });
}
