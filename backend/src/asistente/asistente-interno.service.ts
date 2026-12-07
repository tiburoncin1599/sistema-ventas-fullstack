import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  AccionAsistente,
  ProductoAsistente,
  RespuestaAsistente,
} from './asistente.service';

export const OPCIONES_INTERNAS = [
  'Stock bajo',
  'Reabastecimiento pendiente',
  'Ventas de la semana',
  'Deudas por cobrar',
  'Productos más vendidos',
  'Productos buscados',
];

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function dinero(valor: unknown): string {
  const numero = Number(valor ?? 0) || 0;
  return `Bs ${numero.toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

@Injectable()
export class AsistenteInternoService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async consultar(mensaje: string): Promise<RespuestaAsistente> {
    const texto = normalizar(mensaje);
    const acciones: AccionAsistente[] = [
      { etiqueta: 'Inventario', url: '/admin/inventario' },
      { etiqueta: 'Reabastecimiento', url: '/admin/reabastecimiento' },
      { etiqueta: 'Notificaciones', url: '/admin/notificaciones' },
    ];

    const respuesta = async (
      mensajeRespuesta: string,
      productos?: ProductoAsistente[],
    ): Promise<RespuestaAsistente> => ({
      mensaje: mensajeRespuesta,
      intencion: 'interno',
      autenticado: true,
      opciones: [...OPCIONES_INTERNAS],
      acciones,
      ...(productos && productos.length > 0 ? { productos } : {}),
    });

    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey)\b/.test(texto)) {
      return respuesta(
        'Hola. Soy el asistente interno de PROLIMAC. Puedo revisar stock bajo, reabastecimiento pendiente, ventas, deudas por cobrar, productos más vendidos y los productos que los clientes están buscando. ¿Qué necesitas consultar?',
      );
    }

    if (
      /\b(solicitud|solicitudes|piden|pidiendo|buscan|buscando|buscados|interesados|aviso|avisos)\b/.test(
        texto,
      )
    ) {
      return this.responderSolicitudes(respuesta);
    }

    if (
      /\b(reabastec|reabastecimiento|reponer|reposicion|reposiciones|proveedor|proveedores|comprar|compra)\b/.test(
        texto,
      )
    ) {
      return this.responderReabastecimiento(respuesta);
    }

    if (
      /\b(mas vendido|mas vendidos|top|ranking|mejor vendido|mejores vendidos|vendidos)\b/.test(
        texto,
      )
    ) {
      return this.responderTopProductos(respuesta);
    }

    if (/\b(deuda|deudas|credito|creditos|cobrar|cobranza|saldo|saldos)\b/.test(texto)) {
      return this.responderDeudas(respuesta);
    }

    if (/\b(venta|ventas|facturacion|ingreso|ingresos|dinero|monto|hoy|semana|mes)\b/.test(texto)) {
      return this.responderVentas(respuesta, texto);
    }

    if (/\b(stock|inventario|agotad|agotados|bajo|bajos|falta|faltante|minimo)\b/.test(texto)) {
      return this.responderStock(respuesta);
    }

    if (/\b(pedido|pedidos|pendiente|pendientes|estado|enviado|entregado)\b/.test(texto)) {
      return this.responderPedidos(respuesta);
    }

    return respuesta(
      'Puedo ayudarte con estas consultas internas:\n\n• Stock bajo o productos agotados.\n• Reabastecimiento pendiente y prioridades.\n• Ventas registradas hoy, en la semana o en el mes.\n• Deudas y saldo por cobrar.\n• Productos más vendidos.\n• Productos que los clientes están buscando.\n\nEscribe una de esas opciones o usa los accesos rápidos.',
    );
  }

  private async responderStock(
    respuesta: (mensaje: string, productos?: ProductoAsistente[]) => Promise<RespuestaAsistente>,
  ) {
    try {
      const filas = await this.dataSource.query(`
        SELECT
          p.id,
          p.nombre,
          p.precio,
          i.cantidad,
          i.cantidad_minima
        FROM inventario i
        JOIN productos p ON p.id = i.producto_id
        WHERE p.activo = true AND i.cantidad <= i.cantidad_minima
        ORDER BY (i.cantidad <= 0) DESC, i.cantidad ASC
        LIMIT 10
      `);

      if (filas.length === 0) {
        return respuesta(
          'No hay productos por debajo de su stock mínimo. Todo el inventario activo está en nivel normal.',
        );
      }

      const sinStock = filas.filter(
        (f: { cantidad: unknown }) => Number(f.cantidad) <= 0,
      ).length;
      const detalle = filas
        .slice(0, 6)
        .map(
          (f: {
            nombre: string;
            cantidad: unknown;
            cantidad_minima: unknown;
          }) =>
            `• ${f.nombre}: ${Number(f.cantidad)} uds. (mínimo ${Number(f.cantidad_minima)})`,
        )
        .join('\n');

      const productos: ProductoAsistente[] = filas.map(
        (f: {
          id: number;
          nombre: string;
          precio: unknown;
          cantidad: unknown;
          cantidad_minima: unknown;
        }) => ({
          id: f.id,
          nombre: f.nombre,
          precio: dinero(f.precio),
          stock: Number(f.cantidad),
          estado: Number(f.cantidad) <= 0 ? 'Agotado' : 'Disponible',
          equivalencia: `Mínimo ${Number(f.cantidad_minima)} uds.`,
        }),
      );

      return respuesta(
        `Hay ${filas.length} productos con stock bajo${sinStock > 0 ? `, ${sinStock} de ellos agotados` : ''}:\n\n${detalle}\n\nPuedes generar solicitudes de reposición desde Reabastecimiento.`,
        productos,
      );
    } catch {
      return respuesta(
        'No pude consultar el inventario en este momento. Revisa la base de datos o intenta de nuevo.',
      );
    }
  }

  private async responderReabastecimiento(
    respuesta: (mensaje: string, productos?: ProductoAsistente[]) => Promise<RespuestaAsistente>,
  ) {
    try {
      const filas = await this.dataSource.query(`
        SELECT r.id, r.cantidad_solicitada, r.prioridad, r.estado, r.creado_en, p.nombre
        FROM reabastecimientos r
        JOIN productos p ON p.id = r.producto_id
        WHERE r.estado IN ('pendiente', 'aprobado')
        ORDER BY
          CASE r.prioridad WHEN 'urgente' THEN 0 WHEN 'alta' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,
          r.creado_en ASC
        LIMIT 10
      `);

      if (filas.length === 0) {
        return respuesta(
          'No hay solicitudes de reabastecimiento pendientes. Puedes crearlas desde el módulo Reabastecimiento cuando el stock esté bajo.',
        );
      }

      const unidades = filas.reduce(
        (suma: number, f: { cantidad_solicitada: unknown }) =>
          suma + Number(f.cantidad_solicitada),
        0,
      );
      const urgentes = filas.filter(
        (f: { prioridad: string }) => f.prioridad === 'urgente',
      ).length;
      const detalle = filas
        .slice(0, 6)
        .map(
          (f: {
            nombre: string;
            cantidad_solicitada: unknown;
            prioridad: string;
            estado: string;
          }) =>
            `• ${f.nombre}: ${Number(f.cantidad_solicitada)} uds. · ${f.prioridad} · ${f.estado}`,
        )
        .join('\n');

      return respuesta(
        `Hay ${filas.length} solicitudes abiertas por ${unidades} unidades${urgentes > 0 ? `, ${urgentes} marcadas como urgentes` : ''}:\n\n${detalle}`,
      );
    } catch {
      return respuesta(
        'No pude consultar reabastecimiento. Verifica que la migración del módulo esté aplicada.',
      );
    }
  }

  private async responderSolicitudes(
    respuesta: (mensaje: string, productos?: ProductoAsistente[]) => Promise<RespuestaAsistente>,
  ) {
    try {
      const filas = await this.dataSource.query(`
        SELECT
          sp.id,
          sp.cantidad,
          sp.nombre_contacto,
          sp.telefono_contacto,
          sp.creado_en,
          p.nombre
        FROM solicitudes_producto sp
        JOIN productos p ON p.id = sp.producto_id
        WHERE sp.estado = 'pendiente'
        ORDER BY sp.creado_en DESC
        LIMIT 10
      `);

      if (filas.length === 0) {
        return respuesta(
          'No hay avisos pendientes de clientes que busquen productos agotados.',
        );
      }

      const detalle = filas
        .slice(0, 6)
        .map(
          (f: {
            nombre: string;
            cantidad: unknown;
            nombre_contacto: string | null;
          }) =>
            `• ${f.nombre} · ${Number(f.cantidad)} uds. · ${f.nombre_contacto || 'Cliente sin nombre'}`,
        )
        .join('\n');

      return respuesta(
        `Hay ${filas.length} avisos de clientes buscando productos:\n\n${detalle}\n\nRevísalos en Notificaciones y genera la reposición correspondiente.`,
      );
    } catch {
      return respuesta(
        'No pude consultar los avisos de productos. Verifica que la migración esté aplicada.',
      );
    }
  }

  private async responderVentas(
    respuesta: (mensaje: string, productos?: ProductoAsistente[]) => Promise<RespuestaAsistente>,
    texto: string,
  ) {
    const dias = /\bhoy\b/.test(texto)
      ? 1
      : /\bmes\b/.test(texto)
        ? 30
        : 7;
    const etiqueta = dias === 1 ? 'hoy' : dias === 7 ? 'en los últimos 7 días' : 'en los últimos 30 días';

    try {
      const [fila] = await this.dataSource.query(
        `
        SELECT
          COUNT(*) AS pedidos,
          COALESCE(SUM(total), 0) AS total,
          COUNT(*) FILTER (WHERE estado = 'entregado') AS entregados,
          COUNT(*) FILTER (WHERE estado = 'cancelado') AS cancelados
        FROM pedidos
        WHERE estado <> 'cancelado'
          AND creado_en >= NOW() - ($1::int * INTERVAL '1 day')
        `,
        [dias],
      );

      return respuesta(
        `${etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1)} se registraron ${Number(fila?.pedidos ?? 0)} pedidos por ${dinero(fila?.total)}. ${Number(fila?.entregados ?? 0)} están entregados y ${Number(fila?.cancelados ?? 0)} cancelados.`,
      );
    } catch {
      return respuesta('No pude consultar las ventas en este momento.');
    }
  }

  private async responderDeudas(
    respuesta: (mensaje: string, productos?: ProductoAsistente[]) => Promise<RespuestaAsistente>,
  ) {
    try {
      const [fila] = await this.dataSource.query(`
        SELECT
          COUNT(*) AS cartera,
          COALESCE(SUM(monto), 0) AS total,
          COALESCE(SUM(monto_pagado), 0) AS pagado,
          COALESCE(SUM(monto - monto_pagado), 0) AS saldo
        FROM deudas
        WHERE estado IN ('pendiente', 'parcial')
      `);

      return respuesta(
        `Hay ${Number(fila?.cartera ?? 0)} deudas abiertas por un total de ${dinero(fila?.total)}. Se cobraron ${dinero(fila?.pagado)} y queda un saldo pendiente de ${dinero(fila?.saldo)}.`,
      );
    } catch {
      return respuesta('No pude consultar las deudas en este momento.');
    }
  }

  private async responderTopProductos(
    respuesta: (mensaje: string, productos?: ProductoAsistente[]) => Promise<RespuestaAsistente>,
  ) {
    try {
      const filas = await this.dataSource.query(`
        SELECT
          p.id,
          p.nombre,
          p.precio,
          SUM(COALESCE(dp.unidades, dp.cantidad)) AS unidades,
          SUM(COALESCE(dp.unidades, dp.cantidad) * dp.precio_unitario) AS monto
        FROM detalle_pedido dp
        JOIN pedidos pe ON pe.id = dp.pedido_id
        JOIN productos p ON p.id = dp.producto_id
        WHERE pe.estado <> 'cancelado'
          AND pe.creado_en >= NOW() - INTERVAL '30 days'
        GROUP BY p.id, p.nombre, p.precio
        ORDER BY unidades DESC
        LIMIT 5
      `);

      if (filas.length === 0) {
        return respuesta(
          'No hay ventas registradas en los últimos 30 días para calcular el ranking.',
        );
      }

      const detalle = filas
        .map(
          (f: { nombre: string; unidades: unknown; monto: unknown }, indice: number) =>
            `${indice + 1}. ${f.nombre} · ${Number(f.unidades)} unidades · ${dinero(f.monto)}`,
        )
        .join('\n');

      return respuesta(
        `Estos son los productos más vendidos de los últimos 30 días:\n\n${detalle}`,
      );
    } catch {
      return respuesta('No pude calcular el ranking de productos en este momento.');
    }
  }

  private async responderPedidos(
    respuesta: (mensaje: string, productos?: ProductoAsistente[]) => Promise<RespuestaAsistente>,
  ) {
    try {
      const filas = await this.dataSource.query(`
        SELECT estado, COUNT(*) AS cantidad
        FROM pedidos
        WHERE creado_en >= NOW() - INTERVAL '30 days'
        GROUP BY estado
        ORDER BY cantidad DESC
      `);

      if (filas.length === 0) {
        return respuesta('No hay pedidos registrados en los últimos 30 días.');
      }

      const detalle = filas
        .map(
          (f: { estado: string; cantidad: unknown }) =>
            `• ${f.estado}: ${Number(f.cantidad)}`,
        )
        .join('\n');

      return respuesta(
        `Pedidos de los últimos 30 días por estado:\n\n${detalle}`,
      );
    } catch {
      return respuesta('No pude consultar los pedidos en este momento.');
    }
  }
}
