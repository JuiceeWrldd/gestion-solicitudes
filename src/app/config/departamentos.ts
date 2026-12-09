import type { Organizacion } from '../types';

// Oficinas por defecto: las del registro y las de una empresa que todavía no definió las suyas.
// Son las mismas que oficinasPorDefecto() en firestore.rules.
export const DEPARTAMENTOS = [
  'Tecnología e Innovación',
  'Recursos Humanos',
  'Finanzas y Contabilidad',
  'Operaciones',
  'Jurídica y Cumplimiento',
  'Comunicaciones',
  'Logística',
  'Atención al Cliente',
  'Dirección General',
];

// Oficinas de una empresa: las que definió su admin o, si no definió ninguna, las de por defecto
export const oficinasDe = (organizacion: Organizacion | null): string[] =>
  organizacion?.oficinas?.length ? organizacion.oficinas : DEPARTAMENTOS;
