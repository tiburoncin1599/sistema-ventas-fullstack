'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fechaEnDias,
  nuevaCuota,
  sumarCuotas,
  validarPlanCuotas,
  type CuotaForm,
} from '@/lib/cuotas';

/**
 * Estado y acciones del plan de cuotas. Al activarse (venta a crédito) propone
 * un único vencimiento a 30 días por el total; mientras la cuota no se edite a
 * mano, su monto acompaña al total del pedido.
 */
export function usePlanCuotas(total: number, activo: boolean) {
  const [cuotas, setCuotas] = useState<CuotaForm[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activo) return;
    setCuotas(prev => {
      if (!prev.length) return total > 0 ? [nuevaCuota(total, true)] : [];
      if (!prev.some(cuota => cuota.auto)) return prev;
      return prev.map(cuota =>
        cuota.auto
          ? { ...cuota, monto: total > 0 ? total.toFixed(2) : '' }
          : cuota,
      );
    });
  }, [activo, total]);

  const suma = useMemo(() => sumarCuotas(cuotas), [cuotas]);
  const diferencia = Math.round((total - suma) * 100) / 100;

  const actualizarCuota = useCallback(
    (
      id: string,
      campo: 'fecha_vencimiento' | 'monto',
      valor: string,
    ) => {
      setCuotas(prev =>
        prev.map(cuota =>
          cuota.id === id
            ? {
                ...cuota,
                [campo]: valor,
                ...(campo === 'monto' ? { auto: false } : {}),
              }
            : cuota,
        ),
      );
      setError('');
    },
    [],
  );

  const agregarCuota = useCallback(() => {
    setCuotas(prev => {
      const restante = Math.round((total - sumarCuotas(prev)) * 100) / 100;
      const nueva = nuevaCuota(restante > 0 ? restante : 0);
      nueva.fecha_vencimiento = fechaEnDias(30 * (prev.length + 1));
      return [...prev.map(cuota => ({ ...cuota, auto: false })), nueva];
    });
    setError('');
  }, [total]);

  const quitarCuota = useCallback((id: string) => {
    setCuotas(prev => prev.filter(cuota => cuota.id !== id));
    setError('');
  }, []);

  const validar = useCallback(() => {
    const mensaje = validarPlanCuotas(activo, total, cuotas);
    setError(mensaje || '');
    return mensaje;
  }, [activo, total, cuotas]);

  const reiniciar = useCallback(() => {
    setCuotas([]);
    setError('');
  }, []);

  return {
    cuotas,
    error,
    suma,
    diferencia,
    actualizarCuota,
    agregarCuota,
    quitarCuota,
    validar,
    reiniciar,
  };
}
