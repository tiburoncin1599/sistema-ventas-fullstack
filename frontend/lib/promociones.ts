export interface Promocion {
  id: number;
  nombre: string;
  descripcion?: string | null;
  alcance: 'PRODUCTO' | 'CATEGORIA';
  producto_id?: number | null;
  categoria_id?: number | null;
  descuento_porcentaje: number;
  fecha_inicio: string;
  fecha_fin: string;
  activo: boolean;
  banner_url?: string | null;
  banner_texto?: string | null;
  producto?: { id: number; nombre: string } | null;
  categoria?: { id: number; nombre: string } | null;
}

/** Mínimo de un producto para resolver su descuento vigente. */
export interface ProductoPromocionable {
  id: number;
  precio: number;
  categoria?: { id?: number; nombre?: string } | null;
  categoria_id?: number | null;
}

export interface PrecioPromocion {
  precio: number;
  descuento: number;
  promocion: Promocion | null;
}

export function promocionDe(
  producto: ProductoPromocionable,
  promociones: Promocion[],
): Promocion | null {
  const categoriaId = producto.categoria?.id ?? producto.categoria_id ?? null;
  let mejor: Promocion | null = null;

  for (const promo of promociones) {
    const aplica =
      promo.alcance === 'PRODUCTO'
        ? promo.producto_id === producto.id
        : categoriaId != null && promo.categoria_id === categoriaId;
    if (!aplica) continue;
    const descuento = Number(promo.descuento_porcentaje) || 0;
    if (!mejor || descuento > Number(mejor.descuento_porcentaje)) {
      mejor = promo;
    }
  }
  return mejor;
}

/** Precio final redondeado a 2 decimales, igual que el backend. */
export function precioConPromocion(
  producto: ProductoPromocionable,
  promociones: Promocion[],
): PrecioPromocion {
  const promocion = promocionDe(producto, promociones);
  const descuento = promocion ? Number(promocion.descuento_porcentaje) || 0 : 0;
  const precioBase = Number(producto.precio) || 0;
  return {
    precio:
      descuento > 0
        ? Math.round(precioBase * (1 - descuento / 100) * 100) / 100
        : precioBase,
    descuento,
    promocion,
  };
}
