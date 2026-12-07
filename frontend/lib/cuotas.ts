import { formatCurrency } from '@/lib/utils';

/** Una cuota del plan de pagos tal como se edita en el formulario. */
export interface CuotaForm {
  id: string;
  fecha_vencimiento: string;
  monto: string;
  /** El monto sigue automáticamente al total hasta que se edita a mano. */
  auto?: boolean;
}

/** Fecha local (hoy + N días) en formato YYYY-MM-DD. */
export const fechaEnDias = (dias: number) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
};

let cuotaSeq = 0;
export const nuevaCuota = (monto: number, auto = false): CuotaForm => ({
  id: `cuota-${Date.now()}-${cuotaSeq++}`,
  fecha_vencimiento: fechaEnDias(30),
  monto: monto > 0 ? monto.toFixed(2) : '',
  auto,
});

/** Suma de las cuotas redondeada a dos decimales. */
export const sumarCuotas = (cuotas: CuotaForm[]) =>
  Math.round(
    cuotas.reduce((sum, cuota) => sum + (Number(cuota.monto) || 0), 0) * 100,
  ) / 100;

/**
 * Valida el plan antes de enviar una venta a crédito. Devuelve el primer
 * problema encontrado para mostrarlo junto al editor.
 */
export const validarPlanCuotas = (
  activo: boolean,
  total: number,
  cuotas: CuotaForm[],
): string | undefined => {
  if (!activo) return undefined;
  if (cuotas.length === 0) {
    return 'Agregá al menos una cuota para la venta a crédito.';
  }
  for (let i = 0; i < cuotas.length; i += 1) {
    const cuota = cuotas[i];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cuota.fecha_vencimiento)) {
      return `La cuota ${i + 1} necesita una fecha de vencimiento válida.`;
    }
    if (!(Number(cuota.monto) > 0)) {
      return `El monto de la cuota ${i + 1} debe ser mayor a 0.`;
    }
  }
  const suma = sumarCuotas(cuotas);
  if (Math.abs(total - suma) > 0.01) {
    return `La suma de las cuotas (${formatCurrency(suma)}) debe coincidir con el total del pedido (${formatCurrency(total)}).`;
  }
  return undefined;
};
