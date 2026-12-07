'use client';

import { useState } from 'react';
import { BellRing, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

type EstadoAviso = 'inicial' | 'enviando' | 'enviado' | 'error';

interface Props {
  productoId: number;
  nombre: string;
  /** `panel` muestra el bloque naranja del detalle; `compacto` la tarjeta. */
  variante?: 'compacto' | 'panel';
  /** Texto del botón compacto. */
  texto?: string;
  className?: string;
}

/**
 * Botón "avisar que lo busco" para productos agotados. Registra la solicitud,
 * que el backend emite por SSE al chat interno de admin e inventario.
 */
export default function BotonAvisoProducto({
  productoId,
  nombre,
  variante = 'compacto',
  texto = 'Avisar que lo busco',
  className = '',
}: Props) {
  const [estado, setEstado] = useState<EstadoAviso>('inicial');
  const [mensaje, setMensaje] = useState('');

  const avisar = async () => {
    if (estado === 'enviando' || estado === 'enviado') return;
    setEstado('enviando');
    setMensaje('');
    try {
      const { data } = await api.post<{
        mensaje?: string;
        duplicado?: boolean;
      }>('/solicitudes-producto', { producto_id: productoId });
      setEstado('enviado');
      setMensaje(
        data?.mensaje ||
          'Aviso enviado. El equipo de almacén ya sabe que buscás este producto.',
      );
    } catch {
      setEstado('error');
      setMensaje('No pudimos enviar el aviso. Intentá de nuevo en unos minutos.');
    }
  };

  if (variante === 'panel') {
    return (
      <div
        className={`rounded-2xl border border-prolimal-orange-300/50 bg-prolimal-orange-50 p-4 dark:border-prolimal-orange-700/40 dark:bg-prolimal-orange-900/20 ${className}`}
      >
        <p className="text-xs font-bold text-prolimal-orange-900 dark:text-prolimal-orange-100">
          ¿Lo estás buscando?
        </p>
        <p className="mt-1 text-[11px] font-medium leading-relaxed text-prolimal-orange-800/80 dark:text-prolimal-orange-200/80">
          Avisá al equipo de almacén. El asistente interno le informa al admin e
          inventario que <span className="font-bold">{nombre}</span> está siendo
          buscado.
        </p>
        {estado === 'enviado' ? (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-prolimal-teal-100 px-3 py-2 text-[11px] font-semibold text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {mensaje}
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void avisar()}
              disabled={estado === 'enviando'}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-prolimal-orange-700 py-3 text-xs font-extrabold text-white transition-colors hover:bg-prolimal-orange-800 disabled:opacity-60 dark:bg-prolimal-orange-300 dark:text-prolimal-orange-950 dark:hover:bg-prolimal-orange-200"
            >
              {estado === 'enviando' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BellRing className="h-4 w-4" />
              )}
              {estado === 'enviando' ? 'Enviando aviso…' : texto}
            </button>
            {estado === 'error' && (
              <p className="mt-2 text-[11px] font-semibold text-prolimal-red-700 dark:text-prolimal-red-300">
                {mensaje}
              </p>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className={className}>
      {estado === 'enviado' ? (
        <span className="flex w-full items-center justify-center gap-1.5 rounded-full bg-prolimal-teal-100 px-3 py-2 text-[11px] font-bold text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Aviso enviado
        </span>
      ) : (
        <button
          type="button"
          onClick={() => void avisar()}
          disabled={estado === 'enviando'}
          aria-label={`Avisar que busco ${nombre}`}
          className="flex w-full items-center justify-center gap-1.5 rounded-full border border-prolimal-orange-400/60 bg-prolimal-orange-50 px-3 py-2 text-[11px] font-extrabold text-prolimal-orange-900 transition-colors hover:bg-prolimal-orange-100 disabled:opacity-60 dark:border-prolimal-orange-700/50 dark:bg-prolimal-orange-900/20 dark:text-prolimal-orange-200 dark:hover:bg-prolimal-orange-900/40"
        >
          {estado === 'enviando' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <BellRing className="h-3.5 w-3.5" />
          )}
          {estado === 'enviando' ? 'Enviando…' : texto}
        </button>
      )}
      {estado === 'error' && (
        <p className="mt-1 text-center text-[10px] font-semibold text-prolimal-red-600 dark:text-prolimal-red-300">
          No se pudo enviar. Reintentá.
        </p>
      )}
    </div>
  );
}
