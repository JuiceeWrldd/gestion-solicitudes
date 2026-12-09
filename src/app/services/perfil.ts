import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Organizacion, PerfilUsuario } from '../types';

export async function obtenerPerfil(uid: string): Promise<PerfilUsuario | null> {
  const snap = await getDoc(doc(db, 'usuarios', uid));
  return snap.exists() ? (snap.data() as PerfilUsuario) : null;
}

export async function obtenerOrganizacion(orgId: string): Promise<Organizacion | null> {
  const snap = await getDoc(doc(db, 'organizaciones', orgId));
  return snap.exists() ? (snap.data() as Organizacion) : null;
}

// Solo el admin de la empresa puede cambiarle el nombre (lo comprueban las reglas)
export const cambiarNombreEmpresa = (orgId: string, nombre: string) =>
  updateDoc(doc(db, 'organizaciones', orgId), { nombre });

// Lo mismo con la lista de oficinas de la empresa
export const cambiarOficinasEmpresa = (orgId: string, oficinas: string[]) =>
  updateDoc(doc(db, 'organizaciones', orgId), { oficinas });
