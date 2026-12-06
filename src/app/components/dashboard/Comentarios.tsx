import { useState, type FormEvent } from 'react';
import { LIMITES } from '../../config/limites';
import { useComentarios } from '../../hooks/useComentarios';
import { limpiarTexto } from '../../utils/texto';
import { AvisoError } from '../Formulario';

interface ComentariosProps {
  solicitudId: string;
  miNombre: string; // nombre del perfil de quien comenta
}

// Conversación entre quien hizo la solicitud y el administrador, debajo del detalle
export function Comentarios({ solicitudId, miNombre }: ComentariosProps) {
  const { comentarios, cargando, error, comentar, miId } = useComentarios(solicitudId, miNombre);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const limpio = limpiarTexto(texto, true);
    if (!limpio || enviando) return;
    setEnviando(true);
    if (await comentar(limpio)) setTexto('');
    setEnviando(false);
  };

  return (
    <div className="flex flex-col gap-3">
      {cargando ? (
        <p className="text-gray-400 text-sm">Cargando comentarios...</p>
      ) : comentarios.length === 0 ? (
        <p className="text-gray-400 text-sm italic">Todavía no hay comentarios.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {comentarios.map((c) => {
            const propio = c.autorId === miId;
            return (
              <li
                key={c.id}
                className={`rounded-lg border p-3 text-sm ${propio ? 'bg-indigo-50 border-indigo-100' : 'bg-gray-50 border-gray-100'}`}
              >
                <div className="flex flex-wrap justify-between gap-x-3 text-xs mb-1">
                  <span className="font-semibold text-gray-900">{propio ? 'Tú' : c.autorNombre}</span>
                  <span className="text-gray-400">
                    {c.fecha} {c.hora}
                  </span>
                </div>
                <p className="text-gray-700 whitespace-pre-wrap break-words">{c.texto}</p>
              </li>
            );
          })}
        </ul>
      )}

      <AvisoError mensaje={error} />

      <form onSubmit={enviar} className="flex flex-col gap-2">
        <textarea
          aria-label="Escribe un comentario"
          placeholder="Escribe un comentario..."
          maxLength={LIMITES.comentario}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="w-full p-3 border border-gray-200 rounded-lg text-sm outline-none focus:border-indigo-500 focus:ring-1"
          rows={2}
        />
        <button
          type="submit"
          disabled={!texto.trim() || enviando}
          className="self-end px-4 py-2 border border-gray-300 text-sm font-semibold rounded-lg hover:bg-gray-50 disabled:opacity-50"
        >
          {enviando ? 'Enviando...' : 'Comentar'}
        </button>
      </form>
    </div>
  );
}
