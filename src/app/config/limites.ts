// Largos máximos de los campos de texto. Son los mismos que valida firestore.rules.
export const LIMITES = {
  titulo: 100,
  descripcion: 2000,
  respuesta: 1000,
  comentario: 1000,
  nombre: 80,
  empresa: 80,
  oficina: 60,
  email: 254,
} as const;

export const MIN_DESCRIPCION = 20;

// Cuántas oficinas puede tener una empresa (también en firestore.rules)
export const MAX_OFICINAS = 30;
