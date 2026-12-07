import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CuotaDeuda } from './cuota.entity';

export interface CuotaEntrada {
  fecha_vencimiento: string;
  monto: number;
}

const redondear = (valor: number) => Math.round(valor * 100) / 100;

const esFechaValida = (valor: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
  !Number.isNaN(new Date(`${valor}T00:00:00`).getTime());

/** Fecha por defecto (hoy + N días) en formato YYYY-MM-DD. */
export function fechaVencimientoPorDefecto(dias = 30): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/**
 * Normaliza el plan recibido: valida fechas y montos, lo ordena por fecha y
 * lo ajusta al total real de la deuda. El POS calcula el total con el precio
 * de lista, pero el backend puede aplicar promociones; por eso, si la suma no
 * coincide, se escala el plan manteniendo las fechas y la proporción de cada
 * cuota. La diferencia de redondeo se absorbe en la última cuota.
 */
export function normalizarCuotas(
  cuotas: CuotaEntrada[] | undefined | null,
  total: number,
): CuotaEntrada[] {
  if (!cuotas?.length) return [];

  const limpias = cuotas
    .map((cuota, indice) => {
      if (!cuota?.fecha_vencimiento || !esFechaValida(cuota.fecha_vencimiento)) {
        throw new BadRequestException(
          `La cuota ${indice + 1} tiene una fecha de vencimiento inválida`,
        );
      }
      const monto = redondear(Number(cuota.monto));
      if (!(monto > 0)) {
        throw new BadRequestException(
          `La cuota ${indice + 1} debe tener un monto mayor a 0`,
        );
      }
      return { fecha_vencimiento: cuota.fecha_vencimiento, monto };
    })
    .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento));

  const totalNumerico = redondear(Number(total));
  const suma = redondear(limpias.reduce((acc, cuota) => acc + cuota.monto, 0));

  if (Math.abs(suma - totalNumerico) > 0.011) {
    // El total del servidor difiere del plan (por ejemplo, por promociones):
    // se redistribuye el total real entre las mismas fechas.
    const factor = totalNumerico / suma;
    for (const cuota of limpias) {
      cuota.monto = redondear(cuota.monto * factor);
    }
  }

  const sumaAjustada = redondear(
    limpias.reduce((acc, cuota) => acc + cuota.monto, 0),
  );
  const diferencia = redondear(totalNumerico - sumaAjustada);
  if (diferencia !== 0) {
    const ultima = limpias[limpias.length - 1];
    ultima.monto = redondear(ultima.monto + diferencia);
  }

  return limpias;
}

/**
 * Crea el plan de cuotas de una deuda. Si no se envían cuotas y
 * `planPorDefecto` es true, genera un único vencimiento a 30 días.
 * `pagadoInicial` permite aplicar un abono hecho al momento de la venta.
 */
export async function crearCuotasDeDeuda(
  manager: EntityManager,
  deudaId: number,
  total: number,
  cuotas?: CuotaEntrada[] | null,
  opciones?: { planPorDefecto?: boolean; pagadoInicial?: number },
): Promise<CuotaDeuda[]> {
  const normalizadas = normalizarCuotas(cuotas, total);

  let plan = normalizadas;
  if (!plan.length) {
    if (!opciones?.planPorDefecto) return [];
    plan = [
      {
        fecha_vencimiento: fechaVencimientoPorDefecto(30),
        monto: redondear(Number(total)),
      },
    ];
  }

  const repo = manager.getRepository(CuotaDeuda);
  const creadas = plan.map((cuota, indice) =>
    repo.create({
      deuda_id: deudaId,
      numero: indice + 1,
      fecha_vencimiento: cuota.fecha_vencimiento,
      monto: cuota.monto,
      monto_pagado: 0,
    }),
  );
  const guardadas = await repo.save(creadas);

  const pagadoInicial = Number(opciones?.pagadoInicial ?? 0);
  if (pagadoInicial > 0) {
    await aplicarPagoACuotas(manager, deudaId, pagadoInicial);
  }

  return guardadas;
}

/** Aplica un abono a las cuotas pendientes, de la más antigua a la más nueva. */
export async function aplicarPagoACuotas(
  manager: EntityManager,
  deudaId: number,
  monto: number,
): Promise<void> {
  let restante = redondear(Number(monto));
  if (!(restante > 0)) return;

  const repo = manager.getRepository(CuotaDeuda);
  const cuotas = await repo.find({
    where: { deuda_id: deudaId },
    order: { numero: 'ASC' },
  });

  for (const cuota of cuotas) {
    if (restante <= 0) break;
    const saldoCuota = redondear(
      Number(cuota.monto) - Number(cuota.monto_pagado),
    );
    if (saldoCuota <= 0) continue;

    const aplicar = Math.min(saldoCuota, restante);
    cuota.monto_pagado = redondear(
      Number(cuota.monto_pagado) + aplicar,
    );
    await repo.save(cuota);
    restante = redondear(restante - aplicar);
  }
}

/**
 * Mantiene la suma del plan igual al total de la deuda cuando el pedido cambia
 * de monto. Ajusta desde la última cuota hacia atrás sin bajar de lo ya pagado.
 */
export async function reconciliarCuotas(
  manager: EntityManager,
  deudaId: number,
  total: number,
): Promise<void> {
  const repo = manager.getRepository(CuotaDeuda);
  const cuotas = await repo.find({
    where: { deuda_id: deudaId },
    order: { numero: 'ASC' },
  });
  if (!cuotas.length) return;

  const suma = redondear(
    cuotas.reduce((acc, cuota) => acc + Number(cuota.monto), 0),
  );
  let diferencia = redondear(Number(total) - suma);

  for (let i = cuotas.length - 1; i >= 0 && diferencia !== 0; i -= 1) {
    const cuota = cuotas[i];
    const montoActual = Number(cuota.monto);
    const pagado = Number(cuota.monto_pagado);

    let cambio = diferencia;
    if (diferencia < 0) {
      // No se puede reducir por debajo de lo ya abonado.
      const reducible = redondear(montoActual - pagado);
      cambio = Math.max(diferencia, -reducible);
    }
    if (cambio === 0) continue;

    cuota.monto = redondear(montoActual + cambio);
    diferencia = redondear(diferencia - cambio);
    await repo.save(cuota);
  }
}
