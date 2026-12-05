import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { LIMITES } from '../../config/limites';
import { cambiarNombreEmpresa } from '../../services/perfil';
import { limpiarTexto } from '../../utils/texto';
import { AvisoError, claseCampo, ErrorCampo } from '../Formulario';

interface NombreEmpresaFormProps {
  orgId: string;
  nombreActual: string;
  onCambiado: (nombre: string) => void;
}

// Solo para el admin: cambiar el nombre de la empresa (por ejemplo, si se escribió mal al registrarla)
export function NombreEmpresaForm({ orgId, nombreActual, onCambiado }: NombreEmpresaFormProps) {
  const [nombre, setNombre] = useState(nombreActual);
  const [errorCampo, setErrorCampo] = useState<string>();
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const limpio = limpiarTexto(nombre);
  const sinCambios = limpio === nombreActual;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setListo(false);
    setErrorGeneral(null);
    if (limpio.length < 2) return setErrorCampo('Mínimo 2 caracteres');

    setGuardando(true);
    try {
      await cambiarNombreEmpresa(orgId, limpio);
      onCambiado(limpio);
      setNombre(limpio);
      setListo(true);
    } catch (error) {
      console.error('Error al cambiar el nombre de la empresa:', error);
      setErrorGeneral('No se pudo cambiar el nombre. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="bg-superficie rounded-2xl p-6 shadow-sm border border-gray-100 mt-6">
      <h2 className="flex items-center gap-2 text-gray-900 text-base font-bold mb-4">
        <Building2 size={18} /> Tu empresa
      </h2>
      <AvisoError mensaje={errorGeneral} className="mb-4" />
      {listo && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
        >
          Listo, la empresa ahora se llama «{nombreActual}».
        </p>
      )}
      <label htmlFor="empresa-nombre" className="block text-gray-700 text-[13px] font-semibold mb-1.5">
        Nombre de la empresa
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <input
            id="empresa-nombre"
            maxLength={LIMITES.empresa}
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
              setErrorCampo(undefined);
              setListo(false);
            }}
            className={claseCampo(errorCampo)}
          />
          <ErrorCampo mensaje={errorCampo} />
        </div>
        <button
          type="submit"
          disabled={guardando || sinCambios}
          className="h-fit px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed transition-colors"
        >
          {guardando ? 'Guardando...' : 'Guardar nombre'}
        </button>
      </div>
      <p className="text-gray-400 text-xs mt-2">Lo ven todos los integrantes, arriba en el panel.</p>
    </form>
  );
}
