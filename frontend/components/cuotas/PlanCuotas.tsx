'use client';

import { Plus, X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { CampoError } from '@/components/ui/CampoError';
import type { CuotaForm } from '@/lib/cuotas';

interface Props {
  total: number;
  cuotas: CuotaForm[];
  suma: number;
  diferencia: number;
  error?: string;
  onActualizar: (
    id: string,
    campo: 'fecha_vencimiento' | 'monto',
    valor: string,
  ) => void;
  onAgregar: () => void;
  onQuitar: (id: string) => void;
}

/**
 * Plan de pagos de una venta a crédito: cada cuota define fecha de
 * vencimiento y monto. Se usa igual en la tienda y en el punto de venta.
 */
export default function PlanCuotas({
  total,
  cuotas,
  suma,
  diferencia,
  error,
  onActualizar,
  onAgregar,
  onQuitar,
}: Props) {
  return (
    <div className="mb-4 mt-5 rounded-2xl border border-prolimal-ink-900/10 bg-prolimal-sand-50/50 p-4 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800/40">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
          Plan de pagos
        </span>
        <button
          type="button"
          onClick={onAgregar}
          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-teal-700 transition-colors hover:text-prolimal-teal-800 dark:text-prolimal-teal-300"
        >
          <Plus className="h-3.5 w-3.5" />
          Agregar cuota
        </button>
      </div>
      <p className="mt-1 text-[11px] font-medium leading-snug text-prolimal-ink-400 dark:text-prolimal-ink-300">
        Cada cuota define el monto que vence en su fecha. Los abonos se aplican
        de la cuota más antigua a la más nueva.
      </p>

      <div className="mt-3 space-y-2">
        {cuotas.map((cuota, indice) => (
          <div
            key={cuota.id}
            className="flex flex-col gap-2 rounded-xl border border-prolimal-ink-900/10 bg-card p-2.5 dark:border-prolimal-sand-100/10 dark:bg-card-dark sm:flex-row sm:items-center"
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-400 dark:text-prolimal-ink-300 sm:w-8">
              #{indice + 1}
            </span>
            <label className="flex-1">
              <span className="sr-only">
                Fecha de vencimiento de la cuota {indice + 1}
              </span>
              <input
                type="date"
                value={cuota.fecha_vencimiento}
                onChange={e =>
                  onActualizar(
                    cuota.id,
                    'fecha_vencimiento',
                    e.target.value,
                  )
                }
                className="prolimal-input w-full py-2 text-sm"
              />
            </label>
            <label className="relative flex-1">
              <span className="sr-only">Monto de la cuota {indice + 1}</span>
              <input
                type="number"
                min={0.01}
                step={0.01}
                inputMode="decimal"
                placeholder="0.00"
                value={cuota.monto}
                onChange={e => onActualizar(cuota.id, 'monto', e.target.value)}
                className="prolimal-input w-full py-2 pr-9 text-sm"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-prolimal-ink-400 dark:text-prolimal-ink-300">
                Bs
              </span>
            </label>
            <button
              type="button"
              onClick={() => onQuitar(cuota.id)}
              className="flex h-9 w-9 shrink-0 items-center justify-center self-end rounded-full text-prolimal-coral-600 transition-colors hover:bg-prolimal-coral-50 dark:text-prolimal-coral-400 dark:hover:bg-prolimal-coral-900/25 sm:self-auto"
              aria-label={`Quitar cuota ${indice + 1}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] font-bold">
        <span className="uppercase tracking-[0.12em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
          Suma de cuotas
        </span>
        <span
          className={
            Math.abs(diferencia) <= 0.01
              ? 'text-prolimal-teal-700 dark:text-prolimal-teal-300'
              : 'text-prolimal-coral-600 dark:text-prolimal-coral-400'
          }
        >
          {formatCurrency(suma)} / {formatCurrency(total)}
        </span>
      </div>
      {Math.abs(diferencia) > 0.01 && (
        <p className="mt-1 text-[11px] font-semibold text-prolimal-coral-600 dark:text-prolimal-coral-400">
          {diferencia > 0
            ? `Faltan ${formatCurrency(diferencia)} por asignar.`
            : `Las cuotas superan el total en ${formatCurrency(Math.abs(diferencia))}.`}
        </p>
      )}
      <CampoError mensaje={error} />
    </div>
  );
}
