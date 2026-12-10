// Pruebas de firestore.rules: cada caso intenta leer o escribir como una persona distinta
// y comprueba que el emulador lo deje pasar (assertSucceeds) o lo frene (assertFails).
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

// --- Personas ---
// org1: admin1 (verificado), ana (usuaria) y beto (desactivado). org2: admin2.
const CUENTAS = {
  admin1: { email: 'admin1@uno.com', email_verified: true },
  admin1SinVerificar: { email: 'admin1@uno.com', email_verified: false },
  ana: { email: 'ana@uno.com', email_verified: false },
  beto: { email: 'beto@uno.com', email_verified: false },
  admin2: { email: 'admin2@dos.com', email_verified: true },
  nuevo: { email: 'nuevo@tres.com', email_verified: false },
};

const como = (uid: keyof typeof CUENTAS) =>
  env.authenticatedContext(uid === 'admin1SinVerificar' ? 'admin1' : uid, CUENTAS[uid]).firestore();

const perfil = (nombre: string, email: string, extra: DocumentData = {}) => ({
  nombre,
  email,
  departamento: 'Operaciones',
  rol: 'usuario',
  orgId: 'org1',
  activo: true,
  debeCambiarClave: false,
  fechaRegistro: new Date(),
  ...extra,
});

const solicitud = (extra: DocumentData = {}) => ({
  titulo: 'Impresora sin tinta',
  tipo: 'Soporte Técnico',
  descripcion: 'La impresora del segundo piso no imprime nada.',
  prioridad: 'Media',
  estado: 'En revisión',
  usuarioId: 'ana',
  orgId: 'org1',
  autorNombre: 'Ana Gómez',
  autorEmail: 'ana@uno.com',
  fecha: new Date(),
  ...extra,
});

const comentarioDe = (autorId: string, autorNombre: string, extra: DocumentData = {}) => ({
  texto: '¿Ya revisaron el cartucho?',
  autorId,
  autorNombre,
  fecha: new Date(),
  ...extra,
});

// Lo que manda la app al comentar
const nuevoComentario = (autorId: string, autorNombre: string, extra: DocumentData = {}) =>
  comentarioDe(autorId, autorNombre, { fecha: serverTimestamp(), ...extra });

// Lo que manda la app al crear una solicitud
const nuevaSolicitud = (extra: DocumentData = {}) => ({ ...solicitud(), fecha: serverTimestamp(), ...extra });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-gestion-solicitudes',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(() => env.cleanup());

// Cada prueba arranca con los mismos datos, cargados sin pasar por las reglas
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'organizaciones/org1'), { nombre: 'Empresa Uno', adminId: 'admin1' });
    await setDoc(doc(db, 'organizaciones/org2'), { nombre: 'Empresa Dos', adminId: 'admin2' });
    await setDoc(
      doc(db, 'usuarios/admin1'),
      perfil('Admin Uno', 'admin1@uno.com', { rol: 'admin', departamento: 'Dirección General' }),
    );
    await setDoc(doc(db, 'usuarios/ana'), perfil('Ana Gómez', 'ana@uno.com'));
    await setDoc(doc(db, 'usuarios/beto'), perfil('Beto Ruiz', 'beto@uno.com', { activo: false }));
    await setDoc(doc(db, 'usuarios/admin2'), perfil('Admin Dos', 'admin2@dos.com', { rol: 'admin', orgId: 'org2' }));
    await setDoc(doc(db, 'solicitudes/de-ana'), solicitud());
    await setDoc(doc(db, 'solicitudes/aprobada'), solicitud({ estado: 'Aprobada' }));
    await setDoc(
      doc(db, 'solicitudes/de-beto'),
      solicitud({ usuarioId: 'beto', autorNombre: 'Beto Ruiz', autorEmail: 'beto@uno.com' }),
    );
    await setDoc(doc(db, 'solicitudes/de-ana/comentarios/c1'), comentarioDe('admin1', 'Admin Uno'));
    await setDoc(doc(db, 'solicitudes/aprobada/comentarios/c2'), comentarioDe('ana', 'Ana Gómez'));
  });
});

describe('solicitudes: leer', () => {
  it('cada uno lee las suyas, pero no las de otro', async () => {
    await assertSucceeds(getDoc(doc(como('ana'), 'solicitudes/de-ana')));
    await assertFails(getDoc(doc(como('ana'), 'solicitudes/de-beto')));
  });

  it('el admin lee las de su empresa, pero no las de otra', async () => {
    await assertSucceeds(getDoc(doc(como('admin1'), 'solicitudes/de-beto')));
    await assertFails(getDoc(doc(como('admin2'), 'solicitudes/de-ana')));
  });

  it('las consultas que hace la app pasan, y la de otra empresa no', async () => {
    await assertSucceeds(getDocs(query(collection(como('ana'), 'solicitudes'), where('usuarioId', '==', 'ana'))));
    await assertSucceeds(getDocs(query(collection(como('admin1'), 'solicitudes'), where('orgId', '==', 'org1'))));
    await assertFails(getDocs(query(collection(como('admin2'), 'solicitudes'), where('orgId', '==', 'org1'))));
  });

  it('un admin con el correo sin verificar no lee las de los demás', async () => {
    await assertFails(getDoc(doc(como('admin1SinVerificar'), 'solicitudes/de-ana')));
  });

  it('sin iniciar sesión no se lee nada', async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'solicitudes/de-ana')));
  });
});

describe('solicitudes: crear', () => {
  it('un usuario crea una solicitud como la que manda la app', async () => {
    await assertSucceeds(addDoc(collection(como('ana'), 'solicitudes'), nuevaSolicitud()));
  });

  it('el autor tiene que ser el de su perfil y su cuenta', async () => {
    const db = como('ana');
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ autorNombre: 'Otra Persona' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ autorEmail: 'otro@uno.com' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ usuarioId: 'beto' })));
  });

  it('no puede empezar aprobada, ni ir a otra empresa, ni traer campos de más', async () => {
    const db = como('ana');
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ estado: 'Aprobada' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ orgId: 'org2' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ respuestaAdmin: 'Aprobada por mí' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ fecha: new Date(2020, 0, 1) })));
  });

  it('valida el contenido: título, detalle, categoría y prioridad', async () => {
    const db = como('ana');
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ titulo: '' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ titulo: 'x'.repeat(101) })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ descripcion: 'muy corta' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ tipo: 'Inventada' })));
    await assertFails(addDoc(collection(db, 'solicitudes'), nuevaSolicitud({ prioridad: 'Urgentísima' })));
  });

  it('una cuenta desactivada o sin sesión no crea', async () => {
    await assertFails(
      addDoc(
        collection(como('beto'), 'solicitudes'),
        nuevaSolicitud({ usuarioId: 'beto', autorNombre: 'Beto Ruiz', autorEmail: 'beto@uno.com' }),
      ),
    );
    await assertFails(addDoc(collection(env.unauthenticatedContext().firestore(), 'solicitudes'), nuevaSolicitud()));
  });
});

describe('solicitudes: el dueño edita y borra', () => {
  it('edita el contenido mientras sigue en revisión', async () => {
    await assertSucceeds(
      updateDoc(doc(como('ana'), 'solicitudes/de-ana'), { titulo: 'Impresora sin tóner', prioridad: 'Alta' }),
    );
  });

  it('no edita una ya decidida, ni cambia el estado ni la respuesta', async () => {
    const db = como('ana');
    await assertFails(updateDoc(doc(db, 'solicitudes/aprobada'), { titulo: 'Otro título' }));
    await assertFails(updateDoc(doc(db, 'solicitudes/de-ana'), { estado: 'Aprobada' }));
    await assertFails(updateDoc(doc(db, 'solicitudes/de-ana'), { respuestaAdmin: 'Listo' }));
  });

  it('borra la suya en revisión, pero no una decidida ni la de otro', async () => {
    const db = como('ana');
    await assertSucceeds(deleteDoc(doc(db, 'solicitudes/de-ana')));
    await assertFails(deleteDoc(doc(db, 'solicitudes/aprobada')));
    await assertFails(deleteDoc(doc(db, 'solicitudes/de-beto')));
  });

  it('una cuenta desactivada no lee, ni edita, ni borra las suyas', async () => {
    const db = como('beto');
    await assertFails(getDoc(doc(db, 'solicitudes/de-beto')));
    await assertFails(updateDoc(doc(db, 'solicitudes/de-beto'), { titulo: 'Cambio' }));
    await assertFails(deleteDoc(doc(db, 'solicitudes/de-beto')));
  });
});

describe('solicitudes: el admin decide y responde', () => {
  it('aprueba o rechaza una en revisión, con respuesta', async () => {
    const db = como('admin1');
    await assertSucceeds(
      updateDoc(doc(db, 'solicitudes/de-ana'), { estado: 'Aprobada', respuestaAdmin: 'Ya pedimos la tinta.' }),
    );
    await assertSucceeds(updateDoc(doc(db, 'solicitudes/de-beto'), { estado: 'Rechazada' }));
  });

  it('decide una sola vez: no cambia una ya decidida ni la devuelve a revisión', async () => {
    const db = como('admin1');
    await assertFails(updateDoc(doc(db, 'solicitudes/aprobada'), { estado: 'Rechazada' }));
    await assertFails(updateDoc(doc(db, 'solicitudes/aprobada'), { estado: 'En revisión' }));
    await assertFails(updateDoc(doc(db, 'solicitudes/de-ana'), { estado: 'Pendiente' }));
  });

  it('puede responder una ya decidida sin cambiar su estado', async () => {
    await assertSucceeds(updateDoc(doc(como('admin1'), 'solicitudes/aprobada'), { respuestaAdmin: 'Llega el lunes.' }));
  });

  it('la respuesta no puede estar vacía ni ser enorme', async () => {
    const db = como('admin1');
    await assertFails(updateDoc(doc(db, 'solicitudes/de-ana'), { respuestaAdmin: '' }));
    await assertFails(updateDoc(doc(db, 'solicitudes/de-ana'), { respuestaAdmin: 'x'.repeat(1001) }));
  });

  it('no toca el contenido ni las solicitudes de otra empresa, y no borra', async () => {
    await assertFails(updateDoc(doc(como('admin1'), 'solicitudes/de-ana'), { titulo: 'Cambiado por el admin' }));
    await assertFails(updateDoc(doc(como('admin2'), 'solicitudes/de-ana'), { estado: 'Aprobada' }));
    await assertFails(deleteDoc(doc(como('admin1'), 'solicitudes/de-ana')));
  });

  it('un usuario normal o un admin sin verificar no deciden', async () => {
    await assertFails(updateDoc(doc(como('ana'), 'solicitudes/de-beto'), { estado: 'Aprobada' }));
    await assertFails(updateDoc(doc(como('admin1SinVerificar'), 'solicitudes/de-ana'), { estado: 'Aprobada' }));
  });
});

describe('comentarios', () => {
  const comentariosDe = (uid: Parameters<typeof como>[0], id: string) =>
    collection(como(uid), 'solicitudes', id, 'comentarios');

  it('el dueño y el admin de su empresa leen los comentarios; otros no', async () => {
    await assertSucceeds(getDocs(comentariosDe('ana', 'de-ana')));
    await assertSucceeds(getDocs(comentariosDe('admin1', 'de-ana')));
    await assertFails(getDocs(comentariosDe('admin2', 'de-ana')));
    await assertFails(getDocs(comentariosDe('ana', 'de-beto')));
    await assertFails(getDocs(comentariosDe('beto', 'de-beto')));
  });

  it('el dueño y el admin comentan, también en una ya decidida', async () => {
    await assertSucceeds(addDoc(comentariosDe('ana', 'de-ana'), nuevoComentario('ana', 'Ana Gómez')));
    await assertSucceeds(addDoc(comentariosDe('admin1', 'de-ana'), nuevoComentario('admin1', 'Admin Uno')));
    await assertSucceeds(addDoc(comentariosDe('ana', 'aprobada'), nuevoComentario('ana', 'Ana Gómez')));
  });

  it('nadie más comenta: ni otra persona de la empresa, ni otra empresa, ni una cuenta desactivada', async () => {
    await assertFails(addDoc(comentariosDe('ana', 'de-beto'), nuevoComentario('ana', 'Ana Gómez')));
    await assertFails(addDoc(comentariosDe('admin2', 'de-ana'), nuevoComentario('admin2', 'Admin Dos')));
    await assertFails(addDoc(comentariosDe('beto', 'de-beto'), nuevoComentario('beto', 'Beto Ruiz')));
    await assertFails(addDoc(comentariosDe('admin1SinVerificar', 'de-ana'), nuevoComentario('admin1', 'Admin Uno')));
  });

  it('el autor es el de su cuenta y su perfil, con la hora del servidor', async () => {
    const enDeAna = comentariosDe('ana', 'de-ana');
    await assertFails(addDoc(enDeAna, nuevoComentario('admin1', 'Ana Gómez')));
    await assertFails(addDoc(enDeAna, nuevoComentario('ana', 'Admin Uno')));
    await assertFails(addDoc(enDeAna, nuevoComentario('ana', 'Ana Gómez', { fecha: new Date(2020, 0, 1) })));
  });

  it('el texto no puede estar vacío ni ser enorme, y no se cuelan campos de más', async () => {
    const enDeAna = comentariosDe('ana', 'de-ana');
    await assertFails(addDoc(enDeAna, nuevoComentario('ana', 'Ana Gómez', { texto: '' })));
    await assertFails(addDoc(enDeAna, nuevoComentario('ana', 'Ana Gómez', { texto: 'x'.repeat(1001) })));
    await assertFails(addDoc(enDeAna, nuevoComentario('ana', 'Ana Gómez', { esAdmin: true })));
  });

  it('no se editan, y solo se borran junto con la solicitud', async () => {
    await assertFails(updateDoc(doc(como('admin1'), 'solicitudes/de-ana/comentarios/c1'), { texto: 'Otro' }));
    await assertFails(deleteDoc(doc(como('admin1'), 'solicitudes/de-ana/comentarios/c1')));
    await assertFails(deleteDoc(doc(como('ana'), 'solicitudes/aprobada/comentarios/c2')));
    // el dueño tampoco borra un comentario suelto (por ejemplo, el del admin) dejando la solicitud
    await assertFails(deleteDoc(doc(como('ana'), 'solicitudes/de-ana/comentarios/c1')));

    // como lo hace la app: la solicitud y sus comentarios en un mismo lote
    const db = como('ana');
    const lote = writeBatch(db);
    lote.delete(doc(db, 'solicitudes/de-ana/comentarios/c1'));
    lote.delete(doc(db, 'solicitudes/de-ana'));
    await assertSucceeds(lote.commit());
  });
});

describe('usuarios', () => {
  it('cada uno lee su perfil (aunque esté desactivado), pero no el de otro', async () => {
    await assertSucceeds(getDoc(doc(como('ana'), 'usuarios/ana')));
    await assertSucceeds(getDoc(doc(como('beto'), 'usuarios/beto')));
    await assertFails(getDoc(doc(como('ana'), 'usuarios/admin1')));
  });

  it('el admin lee los perfiles de su empresa, pero no los de otra', async () => {
    await assertSucceeds(getDoc(doc(como('admin1'), 'usuarios/ana')));
    await assertSucceeds(getDocs(query(collection(como('admin1'), 'usuarios'), where('orgId', '==', 'org1'))));
    await assertFails(getDoc(doc(como('admin2'), 'usuarios/ana')));
  });

  it('el admin agrega un integrante a su empresa, como usuario y con clave temporal', async () => {
    const db = como('admin1');
    const integrante = perfil('Carla Díaz', 'carla@uno.com', { debeCambiarClave: true });
    await assertSucceeds(setDoc(doc(db, 'usuarios/carla'), integrante));
    await assertFails(setDoc(doc(db, 'usuarios/dani'), { ...integrante, rol: 'admin' }));
    await assertFails(setDoc(doc(db, 'usuarios/dani'), { ...integrante, orgId: 'org2' }));
    await assertFails(setDoc(doc(db, 'usuarios/dani'), { ...integrante, debeCambiarClave: false }));
    await assertFails(setDoc(doc(db, 'usuarios/dani'), { ...integrante, departamento: 'Inventada' }));
  });

  it('un usuario normal no crea perfiles', async () => {
    await assertFails(
      setDoc(doc(como('ana'), 'usuarios/carla'), perfil('Carla Díaz', 'carla@uno.com', { debeCambiarClave: true })),
    );
  });

  it('el admin cambia la oficina y activa o desactiva a los de su empresa', async () => {
    const db = como('admin1');
    await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { departamento: 'Logística' }));
    await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { activo: false }));
    await assertSucceeds(updateDoc(doc(db, 'usuarios/beto'), { activo: true }));
  });

  it('el admin no se desactiva a sí mismo ni toca otra empresa (los roles, en "varios administradores")', async () => {
    await assertFails(updateDoc(doc(como('admin1'), 'usuarios/admin1'), { activo: false }));
    await assertFails(updateDoc(doc(como('admin2'), 'usuarios/ana'), { activo: false }));
  });

  it('cada uno quita su marca de "cambiar clave", pero no toca su rol, oficina ni empresa', async () => {
    const db = como('ana');
    await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { debeCambiarClave: false }));
    await assertFails(updateDoc(doc(db, 'usuarios/ana'), { rol: 'admin' }));
    await assertFails(updateDoc(doc(db, 'usuarios/ana'), { departamento: 'Logística' }));
    await assertFails(updateDoc(doc(db, 'usuarios/ana'), { orgId: 'org2' }));
  });

  it('una cuenta desactivada no se reactiva sola', async () => {
    await assertFails(updateDoc(doc(como('beto'), 'usuarios/beto'), { activo: true, debeCambiarClave: false }));
  });

  it('nadie borra perfiles', async () => {
    await assertFails(deleteDoc(doc(como('admin1'), 'usuarios/ana')));
  });
});

describe('organizaciones y registro', () => {
  // Lo que hace la app al registrar una empresa: la empresa y el perfil del admin en un mismo lote
  const registrar = (uid: keyof typeof CUENTAS, empresa: DocumentData = {}, admin: DocumentData = {}) => {
    const db = como(uid);
    const lote = writeBatch(db);
    lote.set(doc(db, 'organizaciones/org-nueva'), {
      nombre: 'Empresa Tres',
      adminId: uid,
      fechaCreacion: serverTimestamp(),
      ...empresa,
    });
    lote.set(
      doc(db, `usuarios/${uid}`),
      perfil('Nuevo Admin', CUENTAS[uid].email, { rol: 'admin', orgId: 'org-nueva', ...admin }),
    );
    return lote.commit();
  };

  it('cada uno lee su empresa, pero no otra', async () => {
    await assertSucceeds(getDoc(doc(como('ana'), 'organizaciones/org1')));
    await assertFails(getDoc(doc(como('ana'), 'organizaciones/org2')));
  });

  it('una persona sin perfil registra su empresa y queda como su admin', async () => {
    await assertSucceeds(registrar('nuevo'));
  });

  it('el registro no deja poner a otro como admin, ni otro correo, ni pedir cambio de clave', async () => {
    await assertFails(registrar('nuevo', { adminId: 'otra-persona' }));
    await assertFails(registrar('nuevo', {}, { email: 'otro@tres.com' }));
    await assertFails(registrar('nuevo', {}, { debeCambiarClave: true }));
    await assertFails(registrar('nuevo', { nombre: 'E' }));
  });

  it('quien ya tiene perfil no registra otra empresa', async () => {
    await assertFails(registrar('ana'));
  });

  it('el perfil de admin solo, sin crear la empresa, no pasa', async () => {
    const db = como('nuevo');
    await assertFails(
      setDoc(doc(db, 'usuarios/nuevo'), perfil('Nuevo Admin', 'nuevo@tres.com', { rol: 'admin', orgId: 'org1' })),
    );
  });

  it('el admin le cambia el nombre a su empresa', async () => {
    await assertSucceeds(updateDoc(doc(como('admin1'), 'organizaciones/org1'), { nombre: 'Empresa Uno S.A.S' }));
  });

  it('el nombre nuevo tiene que ser válido, y no se puede tocar nada más', async () => {
    const db = como('admin1');
    await assertFails(updateDoc(doc(db, 'organizaciones/org1'), { nombre: 'E' }));
    await assertFails(updateDoc(doc(db, 'organizaciones/org1'), { nombre: 'x'.repeat(81) }));
    await assertFails(updateDoc(doc(db, 'organizaciones/org1'), { nombre: 42 }));
    await assertFails(updateDoc(doc(db, 'organizaciones/org1'), { adminId: 'ana' }));
    await assertFails(updateDoc(doc(db, 'organizaciones/org1'), { nombre: 'Empresa Nueva', adminId: 'ana' }));
  });

  it('ni un usuario, ni el admin de otra empresa, ni un admin sin verificar cambian el nombre', async () => {
    const cambio = { nombre: 'Nombre ajeno' };
    await assertFails(updateDoc(doc(como('ana'), 'organizaciones/org1'), cambio));
    await assertFails(updateDoc(doc(como('admin2'), 'organizaciones/org1'), cambio));
    await assertFails(updateDoc(doc(como('admin1SinVerificar'), 'organizaciones/org1'), cambio));
  });

  it('nadie borra una empresa', async () => {
    await assertFails(deleteDoc(doc(como('admin1'), 'organizaciones/org1')));
  });
});

describe('oficinas propias de la empresa', () => {
  const oficinas = (db: ReturnType<typeof como>, lista: unknown) =>
    updateDoc(doc(db, 'organizaciones/org1'), { oficinas: lista });

  // org1 define sus oficinas; Ana sigue en "Operaciones", que no está en la lista
  const conOficinasPropias = () =>
    env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'organizaciones/org1'), { oficinas: ['Bodega Norte', 'Logística'] }),
    );

  it('el admin guarda las oficinas de su empresa', async () => {
    await assertSucceeds(oficinas(como('admin1'), ['Bodega Norte', 'Sede Cali']));
  });

  it('la lista no puede quedar vacía, pasar de 30 ni ser otra cosa', async () => {
    const db = como('admin1');
    await assertFails(oficinas(db, []));
    await assertFails(
      oficinas(
        db,
        Array.from({ length: 31 }, (_, i) => `Oficina ${i}`),
      ),
    );
    await assertFails(oficinas(db, 'Bodega Norte'));
  });

  it('ni un usuario ni el admin de otra empresa cambian las oficinas', async () => {
    await assertFails(oficinas(como('ana'), ['Bodega Norte']));
    await assertFails(oficinas(como('admin2'), ['Bodega Norte']));
  });

  it('el admin agrega integrantes solo en una oficina de su empresa', async () => {
    await conOficinasPropias();
    const db = como('admin1');
    const integrante = (departamento: string) =>
      perfil('Carla Díaz', 'carla@uno.com', { departamento, debeCambiarClave: true });
    await assertSucceeds(setDoc(doc(db, 'usuarios/carla'), integrante('Bodega Norte')));
    await assertFails(setDoc(doc(db, 'usuarios/dani'), integrante('Operaciones')));
  });

  it('mueve a alguien solo a una oficina de su empresa', async () => {
    await conOficinasPropias();
    const db = como('admin1');
    await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { departamento: 'Bodega Norte' }));
    await assertFails(updateDoc(doc(db, 'usuarios/beto'), { departamento: 'Comunicaciones' }));
  });

  it('quien quedó en una oficina quitada puede seguir ahí, y el admin lo activa o desactiva igual', async () => {
    await conOficinasPropias();
    await assertSucceeds(updateDoc(doc(como('admin1'), 'usuarios/ana'), { activo: false }));
  });

  it('el registro de una empresa nueva usa las oficinas por defecto', async () => {
    const db = como('nuevo');
    const lote = writeBatch(db);
    lote.set(doc(db, 'organizaciones/org-nueva'), {
      nombre: 'Empresa Tres',
      adminId: 'nuevo',
      fechaCreacion: serverTimestamp(),
    });
    lote.set(
      doc(db, 'usuarios/nuevo'),
      perfil('Nuevo Admin', 'nuevo@tres.com', { rol: 'admin', orgId: 'org-nueva', departamento: 'Bodega Norte' }),
    );
    await assertFails(lote.commit());
  });
});

describe('varios administradores', () => {
  it('el admin nombra administrador a alguien de su empresa y luego le quita el rol', async () => {
    const db = como('admin1');
    await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { rol: 'admin' }));
    await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { rol: 'usuario' }));
  });

  it('no se quita su propio rol, así la empresa nunca se queda sin admin', async () => {
    await assertFails(updateDoc(doc(como('admin1'), 'usuarios/admin1'), { rol: 'usuario' }));
  });

  it('solo existen los roles usuario y admin', async () => {
    await assertFails(updateDoc(doc(como('admin1'), 'usuarios/ana'), { rol: 'superadmin' }));
  });

  it('nadie más cambia roles: ni un usuario, ni el admin de otra empresa, ni un admin sin verificar', async () => {
    await assertFails(updateDoc(doc(como('ana'), 'usuarios/ana'), { rol: 'admin' }));
    await assertFails(updateDoc(doc(como('admin2'), 'usuarios/ana'), { rol: 'admin' }));
    await assertFails(updateDoc(doc(como('admin1SinVerificar'), 'usuarios/ana'), { rol: 'admin' }));
  });

  it('el admin nuevo, con su correo verificado, administra la empresa', async () => {
    await assertSucceeds(updateDoc(doc(como('admin1'), 'usuarios/ana'), { rol: 'admin' }));
    const anaVerificada = env.authenticatedContext('ana', { email: 'ana@uno.com', email_verified: true }).firestore();
    await assertSucceeds(getDoc(doc(anaVerificada, 'solicitudes/de-beto')));
    await assertSucceeds(updateDoc(doc(anaVerificada, 'organizaciones/org1'), { nombre: 'Empresa Uno S.A.S' }));
    // sin verificar el correo todavía no puede
    await assertFails(getDoc(doc(como('ana'), 'solicitudes/de-beto')));
  });
});
