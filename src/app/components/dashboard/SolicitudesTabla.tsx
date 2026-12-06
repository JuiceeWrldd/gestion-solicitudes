import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Download, FileText } from 'lucide-react';
import { statusConfig } from '../../config/solicitudes';
import { SolicitudDetalle } from './SolicitudDetalle';
import { FiltrosSolicitudes } from './FiltrosSolicitudes';
import { SIN_FILTROS, filtrarSolicitudes, hayFiltros, type Filtros } from '../../utils/filtros';
import { descargarCsv, nombreCsv, solicitudesACsv } from '../../utils/csv';
import type { EstadoSolicitud, Solicitud } from '../../types';

interface SolicitudesTablaProps {
  solicitudes: Solicitud[];
  cargando: boolean;
  esAdmin: boolean;
  miNombre: string;
  onCambiarEstado: (id: string, estado: EstadoSolicitud) => void;
  onResponder: (id: string, respuesta: string) => Promise<boolean>;
  onEditar: (solicitud: Solicitud) => void;
  onEliminar: (id: string) => Promise<boolean>;
}

export function SolicitudesTabla({
  solicitudes,
  cargando,
  esAdmin,
  miNombre,
  onCambiarEstado,
  onResponder,
  onEditar,
  onEliminar,
}: SolicitudesTablaProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);

  const visibles = filtrarSolicitudes(solicitudes, filtros);

  const eliminar = async (id: string) => {
    if (!window.confirm('¿Eliminar esta solicitud? No se puede deshacer.')) return;
    if (await onEliminar(id)) setExpandedId(null);
  };

  // Aprobar o rechazar se pregunta antes: desde la lista no hay forma de deshacerlo
  const decidir = (req: Solicitud, estado: 'Aprobada' | 'Rechazada') => {
    const accion = estado === 'Aprobada' ? 'Aprobar' : 'Rechazar';
    if (!window.confirm(`¿${accion} la solicitud "${req.titulo}"? Después no se puede cambiar.`)) return;
    onCambiarEstado(req.id, estado);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
        <h1 className="text-gray-900 text-[26px] font-extrabold">
          {esAdmin ? 'Solicitudes de la empresa' : 'Mis solicitudes'}
        </h1>
        {/* Descarga lo que se está viendo: si hay filtros, solo las que coinciden */}
        {!cargando && visibles.length > 0 && (
          <button
            onClick={() => descargarCsv(solicitudesACsv(visibles), nombreCsv())}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-superficie text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors"
          >
            <Download size={16} /> Exportar a Excel (CSV)
          </button>
        )}
      </div>

      {!cargando && solicitudes.length > 0 && (
        <FiltrosSolicitudes
          filtros={filtros}
          onCambiar={setFiltros}
          total={solicitudes.length}
          mostrando={visibles.length}
        />
      )}

      <div className="bg-superficie rounded-2xl overflow-hidden shadow-sm border border-gray-100">
        <div className="hidden sm:flex items-center px-5 py-3 bg-gray-50 border-b border-gray-100">
          <span className="text-gray-500 text-xs font-semibold flex-1">Solicitud</span>
          <span className="text-gray-500 text-xs font-semibold w-[120px]">Estado</span>
          {esAdmin && <span className="text-gray-500 text-xs font-semibold w-[90px] text-right">Acciones</span>}
          <span className="w-8"></span>
        </div>

        {cargando ? (
          <div className="p-10 flex justify-center text-gray-400">Cargando...</div>
        ) : solicitudes.length === 0 ? (
          <div className="p-10 text-center text-gray-400">Aún no hay solicitudes.</div>
        ) : visibles.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            Ninguna solicitud coincide con lo que buscas.
            {hayFiltros(filtros) && (
              <button
                onClick={() => setFiltros(SIN_FILTROS)}
                className="block mx-auto mt-2 text-sm font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          visibles.map((req) => {
            const isExpanded = expandedId === req.id;

            return (
              <div key={req.id} className="border-b border-gray-50 flex flex-col">
                {/* Fila compacta */}
                <div
                  onClick={() => setExpandedId(isExpanded ? null : req.id)}
                  className={`flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-3 sm:gap-4 p-4 sm:p-5 cursor-pointer transition-colors ${isExpanded ? 'bg-indigo-50/20' : 'hover:bg-gray-50'}`}
                >
                  <div className="hidden sm:flex w-10 h-10 rounded-lg items-center justify-center bg-indigo-50 shrink-0">
                    <FileText size={18} className="text-indigo-600 dark:text-indigo-300" />
                  </div>

                  {/* Título y datos: arriba en celular, junto a la flecha */}
                  <div className="order-1 flex-1 min-w-0">
                    <div className="text-gray-900 text-sm font-semibold leading-snug break-words sm:truncate">
                      {req.titulo}
                    </div>
                    <div className="text-gray-400 text-xs mt-1">
                      <span className="font-medium">{req.id.slice(0, 8)}</span> · {req.tipo}
                    </div>
                    {esAdmin && (
                      <span className="block w-fit mt-1.5 text-indigo-500 dark:text-indigo-300 text-xs font-medium bg-indigo-50 px-1.5 py-0.5 rounded max-w-full truncate">
                        De: {req.autorNombre}
                      </span>
                    )}
                  </div>

                  {/* La fila entera se abre con el mouse; la flecha es el botón para hacerlo con el teclado */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedId(isExpanded ? null : req.id);
                    }}
                    aria-expanded={isExpanded}
                    aria-controls={`detalle-${req.id}`}
                    aria-label={`${isExpanded ? 'Ocultar' : 'Ver'} detalle de ${req.titulo}`}
                    className="order-2 sm:order-4 w-8 h-8 flex items-center justify-center rounded text-gray-400 hover:text-gray-600 shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <ChevronDown
                      size={18}
                      className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {/* Estado y acciones: en celular van en su propia línea, debajo del título */}
                  <div className="order-3 w-full sm:w-auto flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <div
                      className={`flex items-center gap-1 px-3 py-1 rounded-full shrink-0 sm:w-[120px] justify-center text-xs font-semibold ${statusConfig[req.estado]?.clase ?? ''}`}
                    >
                      {statusConfig[req.estado]?.icon} {req.estado}
                    </div>

                    {esAdmin && (
                      <div className="flex items-center justify-end gap-2 sm:w-[90px] shrink-0">
                        {req.estado === 'En revisión' ? (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                decidir(req, 'Aprobada');
                              }}
                              aria-label={`Aprobar ${req.titulo}`}
                              title="Aprobar"
                              className="w-9 h-9 sm:w-8 sm:h-8 rounded border border-green-200 text-green-600 bg-green-50 hover:bg-green-100 flex justify-center items-center"
                            >
                              <CheckCircle2 size={16} />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                decidir(req, 'Rechazada');
                              }}
                              aria-label={`Rechazar ${req.titulo}`}
                              title="Rechazar"
                              className="w-9 h-9 sm:w-8 sm:h-8 rounded border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 flex justify-center items-center"
                            >
                              <AlertTriangle size={16} />
                            </button>
                          </>
                        ) : (
                          <span className="text-xs font-medium text-gray-300 sm:mr-2">Revisada</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div id={`detalle-${req.id}`}>
                  {isExpanded && (
                    <SolicitudDetalle
                      solicitud={req}
                      esAdmin={esAdmin}
                      miNombre={miNombre}
                      onResponder={onResponder}
                      onEditar={onEditar}
                      onEliminar={eliminar}
                    />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
