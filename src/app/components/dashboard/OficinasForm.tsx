import { useState } from 'react';
import { MapPin, Plus, X } from 'lucide-react';
import { LIMITES, MAX_OFICINAS } from '../../config/limites';
import { cambiarOficinasEmpresa } from '../../services/perfil';
import { limpiarTexto, normalizar } from '../../utils/texto';
import { AvisoError, claseCampo, ErrorCampo } from '../Formulario';

interface OficinasFormProps {
  orgId: string;
  oficinasActuales: string[];
  onCambiadas: (oficinas: string[]) => void;
}

const mismasOficinas = (a: string[], b: string[]) => a.length === b.length && a.every((o, i) => o === b[i]);

// Solo para el admin: las oficinas de su empresa, que son las que puede asignar en Integrantes
export function OficinasForm({ orgId, oficinasActuales, onCambiadas }: OficinasFormProps) {
  const [oficinas, setOficinas] = useState(oficinasActuales);
  const [nueva, setNueva] = useState('');
  const [errorCampo, setErrorCampo] = useState<string>();
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const sinCambios = mismasOficinas(oficinas, oficinasActuales);

  const cambiar = (lista: string[]) => {
    setOficinas(lista);
    setListo(false);
  };

  const agregar = () => {
    const nombre = limpiarTexto(nueva);
    if (nombre.length < 2) return setErrorCampo('Mínimo 2 caracteres');
    // "logistica" y "Logística" son la misma oficina
    if (oficinas.some((o) => normalizar(o) === normalizar(nombre))) return setErrorCampo('Esa oficina ya está');
    if (oficinas.length >= MAX_OFICINAS) return setErrorCampo(`Máximo ${MAX_OFICINAS} oficinas`);
    cambiar([...oficinas, nombre]);
    setNueva('');
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorGeneral(null);
    setGuardando(true);
    try {
      await cambiarOficinasEmpresa(orgId, oficinas);
      onCambiadas(oficinas);
      setListo(true);
    } catch (error) {
      console.error('Error al guardar las oficinas:', error);
      setErrorGeneral('No se pudieron guardar las oficinas. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="bg-superficie rounded-2xl p-6 shadow-sm border border-gray-100 mt-6">
      <h2 className="flex items-center gap-2 text-gray-900 text-base font-bold mb-1">
        <MapPin size={18} /> Oficinas
      </h2>
      <p className="text-gray-500 text-sm mb-4">Son las que puedes asignar a los integrantes de tu empresa.</p>
      <AvisoError mensaje={errorGeneral} className="mb-4" />
      {listo && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
        >
          Listo, se guardaron las oficinas.
        </p>
      )}

      <ul className="flex flex-wrap gap-2 mb-4">
        {oficinas.map((o) => (
          <li
            key={o}
            className="flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 py-1 pl-3 pr-1 text-sm text-gray-700"
          >
            {o}
            <button
              type="button"
              onClick={() => cambiar(oficinas.filter((x) => x !== o))}
              disabled={oficinas.length === 1}
              aria-label={`Quitar ${o}`}
              title={oficinas.length === 1 ? 'La empresa necesita al menos una oficina' : 'Quitar'}
              className="rounded-full p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <X size={14} />
            </button>
          </li>
        ))}
      </ul>

      <label htmlFor="oficina-nueva" className="block text-gray-700 text-[13px] font-semibold mb-1.5">
        Nueva oficina
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <input
            id="oficina-nueva"
            maxLength={LIMITES.oficina}
            placeholder="Ej. Bodega Norte"
            value={nueva}
            onChange={(e) => {
              setNueva(e.target.value);
              setErrorCampo(undefined);
            }}
            // Enter agrega la oficina en vez de guardar todo el formulario
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                agregar();
              }
            }}
            className={claseCampo(errorCampo)}
          />
          <ErrorCampo mensaje={errorCampo} />
        </div>
        <button
          type="button"
          onClick={agregar}
          className="h-fit flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-gray-300 text-sm font-semibold hover:bg-gray-50"
        >
          <Plus size={16} /> Agregar
        </button>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 mt-5">
        <p className="text-gray-400 text-xs">
          Si quitas una oficina, quien esté en ella se queda ahí hasta que lo cambies en Integrantes.
        </p>
        <button
          type="submit"
          disabled={guardando || sinCambios}
          className="shrink-0 px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed transition-colors"
        >
          {guardando ? 'Guardando...' : 'Guardar oficinas'}
        </button>
      </div>
    </form>
  );
}
