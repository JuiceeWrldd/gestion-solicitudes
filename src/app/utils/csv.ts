import type { Solicitud } from '../types';

// Excel en español separa las columnas con punto y coma (con coma lo pondría todo en una sola columna)
const SEPARADOR = ';';
// Marca al inicio del archivo para que Excel lea bien las tildes y la ñ (UTF-8)
const MARCA_UTF8 = String.fromCharCode(0xfeff);

const COLUMNAS: [string, (s: Solicitud) => string][] = [
  ['Referencia', (s) => s.id.slice(0, 8)],
  ['Título', (s) => s.titulo],
  ['Categoría', (s) => s.tipo],
  ['Prioridad', (s) => s.prioridad],
  ['Estado', (s) => s.estado],
  ['Autor', (s) => s.autorNombre],
  ['Correo', (s) => s.autorEmail],
  ['Fecha', (s) => s.fecha],
  ['Hora', (s) => s.hora],
  ['Detalle', (s) => s.descripcion],
  ['Respuesta del administrador', (s) => s.respuestaAdmin ?? ''],
];

// Cada celda va entre comillas (así los saltos de línea y el ; no rompen las columnas). Si empieza por
// = + - o @, Excel la tomaría como fórmula: se le antepone un apóstrofo para que se vea como texto.
const celda = (valor: string) => {
  const seguro = /^[=+\-@]/.test(valor) ? `'${valor}` : valor;
  return `"${seguro.replace(/"/g, '""')}"`;
};

export function solicitudesACsv(solicitudes: Solicitud[]): string {
  const filas = [
    COLUMNAS.map(([titulo]) => celda(titulo)),
    ...solicitudes.map((s) => COLUMNAS.map(([, valor]) => celda(valor(s)))),
  ];
  return MARCA_UTF8 + filas.map((f) => f.join(SEPARADOR)).join('\r\n');
}

// Nombre del archivo con la fecha de hoy, ej. solicitudes-2026-12-01.csv
export const nombreCsv = (hoy = new Date()) => {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `solicitudes-${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}.csv`;
};

// Hace que el navegador descargue el texto como archivo
export function descargarCsv(contenido: string, nombre: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  // Se libera después: algunos navegadores todavía no empezaron a leer el archivo justo tras el clic
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
