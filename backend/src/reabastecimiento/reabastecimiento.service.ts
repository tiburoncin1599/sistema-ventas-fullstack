import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Inventario } from '../inventario/inventario.entity';
import { InventarioService } from '../inventario/inventario.service';
import { InventarioMovimientosService } from '../inventario-movimientos/inventario-movimientos.service';
import { Producto } from '../productos/producto.entity';
import { ActualizarEstadoReabastecimientoDto } from './dto/actualizar-estado-reabastecimiento.dto';
import { CrearReabastecimientoDto } from './dto/crear-reabastecimiento.dto';
import {
  Reabastecimiento,
  type EstadoReabastecimiento,
} from './reabastecimiento.entity';

export interface ResumenReabastecimiento {
  pendientes: number;
  aprobadas: number;
  urgentes: number;
  unidades_pendientes: number;
  recibidas_mes: number;
  unidades_recibidas_mes: number;
  productos_sin_stock: number;
  productos_stock_bajo: number;
}

@Injectable()
export class ReabastecimientoService {
  constructor(
    @InjectRepository(Reabastecimiento)
    private readonly repo: Repository<Reabastecimiento>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly inventarioService: InventarioService,
    private readonly movimientosService: InventarioMovimientosService,
    private readonly auditService: AuditService,
  ) {}

  async listar(opciones: {
    estado?: EstadoReabastecimiento;
    desde?: string;
    hasta?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(opciones.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(opciones.limit) || 50));

    const query = this.repo
      .createQueryBuilder('reabastecimiento')
      .leftJoinAndSelect('reabastecimiento.producto', 'producto')
      .leftJoinAndSelect('producto.categoria', 'categoria')
      .leftJoinAndSelect('reabastecimiento.solicitado_por', 'solicitadoPor')
      .leftJoinAndSelect('reabastecimiento.atendido_por', 'atendidoPor')
      .leftJoinAndSelect('reabastecimiento.proveedor', 'proveedor')
      .orderBy('reabastecimiento.creado_en', 'DESC')
      .addOrderBy('reabastecimiento.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (opciones.estado) {
      query.andWhere('reabastecimiento.estado = :estado', {
        estado: opciones.estado,
      });
    }

    // Rango de fechas inclusivo sobre la fecha de creación de la solicitud.
    if (opciones.desde) {
      query.andWhere('reabastecimiento.creado_en >= :desde', {
        desde: `${opciones.desde} 00:00:00`,
      });
    }
    if (opciones.hasta) {
      query.andWhere('reabastecimiento.creado_en <= :hasta', {
        hasta: `${opciones.hasta} 23:59:59.999`,
      });
    }

    const [data, total] = await query.getManyAndCount();

    return { data, total, page, limit };
  }

  /** Productos en o por debajo del mínimo, con cantidad sugerida de reposición. */
  async sugerencias() {
    return this.dataSource.query(`
      SELECT
        p.id AS producto_id,
        p.nombre,
        p.codigo,
        p.precio,
        i.cantidad,
        i.cantidad_minima,
        GREATEST(i.cantidad_minima - i.cantidad, 0) AS faltante,
        GREATEST(i.cantidad_minima * 2 - i.cantidad, i.cantidad_minima) AS cantidad_sugerida,
        COALESCE(r.pendientes, 0) AS solicitudes_abiertas,
        c.nombre AS categoria
      FROM productos p
      JOIN inventario i ON i.producto_id = p.id
      LEFT JOIN categorias c ON c.id = p.categoria_id
      LEFT JOIN (
        SELECT producto_id, COUNT(*) AS pendientes
        FROM reabastecimientos
        WHERE estado IN ('pendiente', 'aprobado')
        GROUP BY producto_id
      ) r ON r.producto_id = p.id
      WHERE p.activo = true AND i.cantidad <= i.cantidad_minima
      ORDER BY (i.cantidad <= 0) DESC, i.cantidad ASC, p.nombre ASC
      LIMIT 100
    `);
  }

  async resumen(): Promise<ResumenReabastecimiento> {
    const [fila] = await this.dataSource.query(`
      SELECT
        COUNT(*) FILTER (WHERE estado = 'pendiente') AS pendientes,
        COUNT(*) FILTER (WHERE estado = 'aprobado') AS aprobadas,
        COUNT(*) FILTER (WHERE estado IN ('pendiente', 'aprobado') AND prioridad = 'urgente') AS urgentes,
        COALESCE(SUM(cantidad_solicitada) FILTER (WHERE estado IN ('pendiente', 'aprobado')), 0) AS unidades_pendientes,
        COUNT(*) FILTER (WHERE estado = 'recibido' AND recibido_en >= date_trunc('month', NOW())) AS recibidas_mes,
        COALESCE(SUM(cantidad_recibida) FILTER (WHERE estado = 'recibido' AND recibido_en >= date_trunc('month', NOW())), 0) AS unidades_recibidas_mes,
        (SELECT COUNT(*) FROM inventario WHERE cantidad <= 0) AS productos_sin_stock,
        (
          SELECT COUNT(*)
          FROM inventario i
          JOIN productos p ON p.id = i.producto_id
          WHERE p.activo = true AND i.cantidad > 0 AND i.cantidad <= i.cantidad_minima
        ) AS productos_stock_bajo
      FROM reabastecimientos
    `);

    const numero = (valor: unknown) => Number(valor ?? 0) || 0;
    return {
      pendientes: numero(fila?.pendientes),
      aprobadas: numero(fila?.aprobadas),
      urgentes: numero(fila?.urgentes),
      unidades_pendientes: numero(fila?.unidades_pendientes),
      recibidas_mes: numero(fila?.recibidas_mes),
      unidades_recibidas_mes: numero(fila?.unidades_recibidas_mes),
      productos_sin_stock: numero(fila?.productos_sin_stock),
      productos_stock_bajo: numero(fila?.productos_stock_bajo),
    };
  }

  async crear(dto: CrearReabastecimientoDto, usuarioId?: number) {
    const producto = await this.dataSource
      .getRepository(Producto)
      .findOne({ where: { id: dto.producto_id } });
    if (!producto) throw new NotFoundException('Producto no encontrado');

    if (dto.proveedor_id) {
      const proveedor = await this.dataSource.query(
        'SELECT id FROM proveedores WHERE id = $1',
        [dto.proveedor_id],
      );
      if (proveedor.length === 0) {
        throw new NotFoundException('Proveedor no encontrado');
      }
    }

    const solicitud = this.repo.create({
      producto_id: dto.producto_id,
      cantidad_solicitada: dto.cantidad_solicitada,
      prioridad: dto.prioridad ?? 'normal',
      motivo: dto.motivo?.trim() || 'Reposición de stock',
      notas: dto.notas?.trim() || null,
      proveedor_id: dto.proveedor_id ?? null,
      solicitado_por_id: usuarioId ?? null,
      estado: 'pendiente',
      cantidad_recibida: 0,
      recibido_en: null,
    });

    const creada = await this.repo.save(solicitud);
    await this.auditService.registrar({
      accion: 'crear_reabastecimiento',
      entidad: 'reabastecimiento',
      entidad_id: creada.id,
      valor_nuevo: {
        producto_id: creada.producto_id,
        cantidad_solicitada: creada.cantidad_solicitada,
        prioridad: creada.prioridad,
      },
      usuario_id: usuarioId,
      usuario_rol: 'inventario',
    });

    return creada;
  }

  async actualizarEstado(
    id: number,
    dto: ActualizarEstadoReabastecimientoDto,
    usuarioId?: number,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Reabastecimiento);
      const solicitud = await repo
        .createQueryBuilder('reabastecimiento')
        .setLock('pessimistic_write')
        .where('reabastecimiento.id = :id', { id })
        .getOne();

      if (!solicitud) {
        throw new NotFoundException('Solicitud de reabastecimiento no encontrada');
      }

      if (solicitud.estado === 'recibido' || solicitud.estado === 'cancelado') {
        if (dto.estado !== solicitud.estado) {
          throw new BadRequestException(
            `La solicitud ya está ${solicitud.estado} y no se puede modificar.`,
          );
        }
        return solicitud;
      }

      const estadoAnterior = solicitud.estado;
      let cantidadRecibida = solicitud.cantidad_recibida;

      if (dto.estado === 'recibido') {
        const cantidad = dto.cantidad_recibida ?? solicitud.cantidad_solicitada;
        if (!Number.isInteger(cantidad) || cantidad <= 0) {
          throw new BadRequestException(
            'La cantidad recibida debe ser un entero mayor a 0.',
          );
        }

        const inventario = await manager
          .getRepository(Inventario)
          .createQueryBuilder('inventario')
          .setLock('pessimistic_write')
          .where('inventario.producto_id = :productoId', {
            productoId: solicitud.producto_id,
          })
          .getOne();
        const cantidadAnterior = inventario ? Number(inventario.cantidad) : 0;
        const cantidadNueva = await this.inventarioService.incrementar(
          solicitud.producto_id,
          cantidad,
          manager,
        );

        await this.movimientosService.registrar(
          {
            producto_id: solicitud.producto_id,
            tipo: 'entrada',
            cantidad,
            cantidad_anterior: cantidadAnterior,
            cantidad_nueva: cantidadNueva,
            motivo: `Reabastecimiento #${solicitud.id}`,
            referencia_id: solicitud.id,
            referencia_tipo: 'reabastecimiento',
            usuario_id: usuarioId,
          },
          manager,
        );

        cantidadRecibida = cantidad;
        solicitud.recibido_en = new Date();
      }

      solicitud.estado = dto.estado;
      if (dto.notas !== undefined) {
        solicitud.notas = dto.notas?.trim() || null;
      }
      if (dto.estado === 'recibido') {
        solicitud.cantidad_recibida = cantidadRecibida;
      }
      if (dto.estado !== 'pendiente') {
        solicitud.atendido_por_id = usuarioId ?? solicitud.atendido_por_id;
      }

      const guardada = await repo.save(solicitud);

      await this.auditService.registrarEnTransaccion(
        {
          accion: `reabastecimiento_${dto.estado}`,
          entidad: 'reabastecimiento',
          entidad_id: solicitud.id,
          valor_anterior: { estado: estadoAnterior },
          valor_nuevo: {
            estado: dto.estado,
            cantidad_recibida:
              dto.estado === 'recibido' ? cantidadRecibida : undefined,
          },
          usuario_id: usuarioId,
          usuario_rol: 'inventario',
        },
        manager,
      );

      return guardada;
    });
  }
}
