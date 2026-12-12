import { randomInt } from 'crypto';

/**
 * Alfabeto sin caracteres ambiguos (0/O, 1/I, 5/S) para que el código se
 * pueda leer y dictar sin confusiones al pagar por QR.
 */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const PREFIJO_CODIGO_PAGO = 'PRM';
export const PATRON_CODIGO_PAGO = /^PRM-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

/**
 * Genera un código de pago aleatorio de 8 caracteres (letras y números) con
 * formato `PRM-XXXX-XXXX`. Usa `randomInt` para que la distribución sea
 * uniforme y no se pueda predecir con `Math.random`.
 */
export function generarCodigoPago(): string {
  let cuerpo = '';
  for (let i = 0; i < 8; i += 1) {
    cuerpo += ALFABETO[randomInt(ALFABETO.length)];
  }
  return `${PREFIJO_CODIGO_PAGO}-${cuerpo.slice(0, 4)}-${cuerpo.slice(4)}`;
}

/** Normaliza un código recibido del cliente (espacios, minúsculas, guiones). */
export function normalizarCodigoPago(valor?: string | null): string {
  const limpio = (valor ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (limpio.length !== 11 || !limpio.startsWith(PREFIJO_CODIGO_PAGO)) {
    return (valor ?? '').trim().toUpperCase();
  }
  return `${PREFIJO_CODIGO_PAGO}-${limpio.slice(3, 7)}-${limpio.slice(7)}`;
}

/** El código recibido tiene el formato exacto esperado. */
export function esCodigoPagoValido(valor: string): boolean {
  return PATRON_CODIGO_PAGO.test(valor);
}
