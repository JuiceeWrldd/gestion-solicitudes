import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { ESTADOS } from '../config/solicitudes';
import { fechaYHora } from '../utils/fechas';
import type { EstadoSolicitud, Prioridad, Solicitud } from '../types';

// Un estado que la app no conoce (o que falta) se muestra como "En revisión"
const aEstado = (estado: unknown): EstadoSolicitud =>
  ESTADOS.includes(estado as EstadoSolicitud) ? (estado as EstadoSolicitud) : 'En revisión';

// Lo que el usuario escribe en el formulario
export interface DatosSolicitud {
  titulo: string;
  tipo: string;
  descripcion: string;
  prioridad: Prioridad;
}

// Datos del documento. Una solicitud recién creada en este navegador todavía no tiene la fecha del
// servidor: con "estimate" se usa la hora local mientras llega, en vez de quedar vacía.
const leer = (d: QueryDocumentSnapshot<DocumentData>) => d.data({ serverTimestamps: 'estimate' });

// Convierte los documentos de Firestore en solicitudes listas para mostrar, las más recientes primero
// (se ordena aquí para no depender de índices en Firestore)
export function aSolicitudes(docs: QueryDocumentSnapshot<DocumentData>[]): Solicitud[] {
  const ahora = Date.now();
  const ordenados = [...docs].sort(
    (a, b) => (leer(b).fecha?.toMillis() ?? ahora) - (leer(a).fecha?.toMillis() ?? ahora),
  );

  return ordenados.map((d) => {
    const data = leer(d);
    return {
      id: d.id,
      titulo: data.titulo || 'Sin título',
      tipo: data.tipo || 'Sin tipo',
      estado: aEstado(data.estado),
      ...fechaYHora(data.fecha?.toDate()),
      autorNombre: data.autorNombre || 'Usuario',
      autorEmail: data.autorEmail || '',
      descripcion: data.descripcion || 'Sin descripción detallada.',
      prioridad: (data.prioridad || 'Media') as Prioridad,
      respuestaAdmin: data.respuestaAdmin || null,
    };
  });
}

// De quién son las solicitudes que se quieren ver: el admin ve las de su empresa; el usuario, solo las suyas
export type DeQuien = { empresa: string } | { usuario: string };

// Escucha las solicitudes en tiempo real: alCambiar recibe la lista al empezar y cada vez que alguien crea,
// cambia o borra una (en este navegador o en otro). Devuelve la función que deja de escuchar.
export function escucharSolicitudes(
  deQuien: DeQuien,
  alCambiar: (solicitudes: Solicitud[]) => void,
  alFallar: (error: Error) => void,
): () => void {
  const condicion =
    'empresa' in deQuien ? where('orgId', '==', deQuien.empresa) : where('usuarioId', '==', deQuien.usuario);
  return onSnapshot(
    query(collection(db, 'solicitudes'), condicion),
    (snap) => alCambiar(aSolicitudes(snap.docs)),
    alFallar,
  );
}

// El nombre y el correo del autor tienen que ser los de su perfil y su cuenta: las reglas lo comprueban
export async function crearSolicitud(datos: DatosSolicitud, orgId: string, autorNombre: string) {
  const user = auth.currentUser;
  await addDoc(collection(db, 'solicitudes'), {
    ...datos,
    estado: 'En revisión',
    usuarioId: user?.uid,
    orgId,
    autorNombre,
    autorEmail: user?.email ?? '',
    fecha: serverTimestamp(),
  });
}

export const editarSolicitud = (id: string, datos: DatosSolicitud) =>
  updateDoc(doc(db, 'solicitudes', id), { ...datos });

export const actualizarEstadoSolicitud = (id: string, estado: EstadoSolicitud) =>
  updateDoc(doc(db, 'solicitudes', id), { estado });

export const guardarRespuestaAdmin = (id: string, respuesta: string) =>
  updateDoc(doc(db, 'solicitudes', id), { respuestaAdmin: respuesta });

// Se borran también sus comentarios, en el mismo lote, para que no queden sueltos en la base de datos
export async function borrarSolicitud(id: string) {
  const comentarios = await getDocs(collection(db, 'solicitudes', id, 'comentarios'));
  const lote = writeBatch(db);
  comentarios.forEach((c) => lote.delete(c.ref));
  lote.delete(doc(db, 'solicitudes', id));
  await lote.commit();
}
