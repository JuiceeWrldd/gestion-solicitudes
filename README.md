# Gestión de Solicitudes

[![Pruebas](https://github.com/JuiceeWrldd/gestion-solicitudes/actions/workflows/pruebas.yml/badge.svg)](https://github.com/JuiceeWrldd/gestion-solicitudes/actions/workflows/pruebas.yml)

Proyecto final del SENA: una aplicación web para la gestión de solicitudes, construida con **React**, **Vite**, **TypeScript**, **Tailwind CSS** y **Firebase** (Authentication y Firestore).

**App en línea:** [GitHub Pages](https://juiceewrldd.github.io/gestion-solicitudes/) · [Firebase Hosting](https://gestion-de-solicitudes-7ca4f.web.app)

## Capturas

| Acceso | Inicio del administrador |
| --- | --- |
| ![Pantalla de acceso](docs/capturas/acceso.png) | ![Inicio con totales y gráficas](docs/capturas/inicio.png) |
| **Solicitudes de la empresa** | **Nueva solicitud** |
| ![Lista de solicitudes con una abierta](docs/capturas/solicitudes.png) | ![Formulario de nueva solicitud](docs/capturas/nueva-solicitud.png) |
| **Integrantes** | **En el celular** |
| ![Integrantes de la empresa](docs/capturas/integrantes.png) | <img src="docs/capturas/celular.png" alt="Inicio en el celular" width="220" /> |
| **Modo oscuro** | |
| ![Inicio en modo oscuro](docs/capturas/oscuro.png) | |

Las capturas son del modo demo, con datos de ejemplo (ver [Probar sin cuenta](#probar-sin-cuenta-modo-demo)).

## Funcionalidades

- Registro de empresas nuevas, con correo y contraseña o con Google: quien se registra crea su empresa y queda como su administrador. Con correo y contraseña, el administrador debe verificar su correo para poder administrar (con Google ya viene verificado).
- Inicio de sesión con correo y contraseña o con Google. Los integrantes no se registran solos: los agrega el administrador de su empresa.
- Recuperación de contraseña por correo, y cambio de contraseña desde el perfil (confirmando la actual).
- Rol de **usuario**: crear, editar y eliminar sus propias solicitudes.
- Inicio con el total de solicitudes y gráficas de cómo se reparten por estado y por categoría, con vista de tabla.
- Búsqueda y filtros en la lista de solicitudes: por texto (sin importar mayúsculas ni tildes), estado, prioridad y categoría.
- El administrador puede cambiar el nombre de su empresa y definir sus propias oficinas desde Perfil (si no las define, se usa una lista por defecto).
- Todo se actualiza en tiempo real: si el administrador aprueba o responde, o alguien crea una solicitud, se ve al instante en las otras pantallas, sin recargar.
- Exportar a Excel (CSV) las solicitudes que se están viendo, con los filtros aplicados.
- Cada sección del panel tiene su propia dirección (por ejemplo `#/solicitudes`): al recargar se queda donde estabas y los botones Atrás y Adelante del navegador funcionan.
- Rol de **administrador**: ver las solicitudes de su empresa, aprobarlas o rechazarlas, y responder a ellas.
- Comentarios en cada solicitud: quien la hizo y el administrador pueden conversar sobre ella (también en tiempo real).
- El administrador también agrega integrantes a su empresa (con una contraseña temporal que cada persona cambia en su primer ingreso), define en qué oficina está cada uno, puede desactivarlos y puede nombrar a otros administradores (o quitarles el rol; a sí mismo no, para que la empresa nunca se quede sin uno).
- Cada empresa ve solo sus propios datos.
- Modo oscuro: sigue la preferencia del sistema y se puede cambiar desde el menú (la elección se recuerda).

## Tecnologías

- [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [Firebase](https://firebase.google.com/) (Auth + Firestore)
- [Vitest](https://vitest.dev/) + [React Testing Library](https://testing-library.com/react) para pruebas unitarias

## Requisitos previos

- [Node.js](https://nodejs.org/) 18 o superior
- Una cuenta de [Firebase](https://console.firebase.google.com/) con un proyecto creado (con Authentication y Firestore habilitados)

## Instalación

1. Clona el repositorio e instala las dependencias:

   ```bash
   npm install
   ```

2. Crea un archivo `.env` en la raíz del proyecto a partir de `.env.example`:

   ```bash
   cp .env.example .env
   ```

3. Completa `.env` con las credenciales de tu proyecto de Firebase (las encuentras en **Configuración del proyecto > Tus apps > SDK setup and configuration**):

   ```
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_STORAGE_BUCKET=
   VITE_FIREBASE_MESSAGING_SENDER_ID=
   VITE_FIREBASE_APP_ID=
   ```

   En Firebase, habilita los métodos de inicio de sesión **Correo/contraseña** y **Google** en Authentication, y crea una base de datos en Firestore.

## Probar sin cuenta (modo demo)

```bash
npm run demo
```

Enciende los emuladores de Firebase en tu equipo, los llena con una empresa de ejemplo ("Distribuidora Andina") y deja la app lista en http://localhost:5173/gestion-solicitudes/. No necesita `.env` ni tocar el proyecto real de Firebase, pero sí Java 11 o superior (lo usa el emulador de Firestore).

Cuentas de prueba (contraseña de todas: `demo1234`):

- `admin@demo.test`: Laura Méndez, administradora.
- `carlos@demo.test` y `ana@demo.test`: usuarios.
- `sofia@demo.test`: integrante recién agregada; al entrar te pide crear tu contraseña (como pasa con una clave temporal).

Los datos viven solo mientras la demo está encendida; al cerrarla (Ctrl + C) se borran, y la próxima vez arranca de nuevo con los mismos ejemplos. Los datos de ejemplo están en `scripts/datos-demo.mjs`.

## Scripts disponibles

| Comando           | Descripción                                      |
| ----------------- | ------------------------------------------------- |
| `npm run dev`       | Levanta el servidor de desarrollo de Vite.         |
| `npm run demo`      | Levanta la app con los emuladores y datos de ejemplo (ver arriba). |
| `npm run build`     | Verifica los tipos con TypeScript y genera la build de producción. |
| `npm run preview`   | Sirve localmente la build de producción.           |
| `npm test`          | Ejecuta las pruebas unitarias con Vitest.          |
| `npm run test:reglas` | Prueba las reglas de Firestore en el emulador de Firebase (necesita Java 11 o superior). |
| `npm run typecheck` | Verifica los tipos de TypeScript sin compilar.     |
| `npm run lint`      | Revisa el código con ESLint (falla si hay errores o avisos). |
| `npm run format`    | Da formato al código con Prettier.                  |
| `npm run format:check` | Comprueba que todo el código tenga el formato de Prettier. |
| `npm run deploy`    | Compila y publica la app en GitHub Pages.          |
| `npm run deploy:firebase` | Compila y publica la app en Firebase Hosting. |

### Despliegue

La app se publica en dos sitios, y cada uno necesita una compilación distinta porque la ruta base cambia
(`/gestion-solicitudes/` en GitHub Pages y `/` en Firebase). Los dos scripts anteriores ya lo resuelven.
Las reglas de Firestore (`firestore.rules`) no se publican con estos comandos: se pegan en la consola de Firebase.

En cada push a `main`, GitHub Actions revisa los tipos, el código con ESLint y el formato con Prettier, corre las pruebas, compila la app y prueba las reglas de Firestore en el emulador (`.github/workflows/pruebas.yml`).

Las pruebas de las reglas están en `pruebas-reglas/` y usan un proyecto de prueba (`demo-gestion-solicitudes`), así que nunca tocan la base de datos real.

## Estructura del proyecto

```
src/
├── app/
│   ├── components/   # Pantallas (acceso, registro, panel, integrantes...)
│   │   └── dashboard/  # Secciones del panel: inicio, formulario, tabla, perfil, menú
│   ├── config/       # Firebase, categorías, estados, oficinas y límites de texto
│   ├── hooks/        # Estado y acciones de cada parte (perfil, solicitudes, integrantes)
│   ├── services/     # Lectura y escritura en Firebase
│   ├── utils/        # Funciones sueltas: validaciones, filtros, estadísticas, texto
│   └── types.ts      # Tipos compartidos (usuario, empresa, solicitud)
├── styles/           # Estilos globales
└── __tests__/        # Pruebas unitarias
pruebas-reglas/       # Pruebas de firestore.rules con el emulador
scripts/              # Datos de ejemplo del modo demo
docs/capturas/        # Imágenes de este README
```

## Modelo de datos (Firestore)

- **organizaciones/{orgId}**: la empresa (`nombre`, `adminId`, `fechaCreacion` y, si las definió, `oficinas`). Se crea al registrarse el administrador.
- **usuarios/{uid}**: perfil del usuario, con `rol` (`usuario` | `admin`), `orgId` (su empresa), `departamento`, `activo` y `debeCambiarClave`.
- **solicitudes/{id}**: solicitudes creadas por los usuarios, con su `orgId`, su estado y la respuesta del administrador.
- **solicitudes/{id}/comentarios/{id}**: la conversación de cada solicitud (`texto`, `autorId`, `autorNombre`, `fecha`). Se borran junto con la solicitud.

Las reglas de seguridad están en `firestore.rules`.

## Autor

JuiceeWrldd — Proyecto final SENA.

## Licencia

Todos los derechos reservados. No se permite copiar, modificar ni distribuir este proyecto sin autorización. Consulta [LICENSE](LICENSE).
