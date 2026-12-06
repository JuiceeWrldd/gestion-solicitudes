// Fecha y hora listas para mostrar (ej. 20/11/2026 y 10:30 a. m.). Sin fecha todavía (recién creado
// y sin respuesta del servidor) se muestra "Reciente".
export function fechaYHora(fecha: Date | undefined): { fecha: string; hora: string } {
  if (!fecha) return { fecha: 'Reciente', hora: '' };
  return {
    fecha: fecha.toLocaleDateString('es-CO'),
    hora: fecha.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
  };
}
