import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Subject } from 'rxjs';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Producto } from '../productos/producto.entity';
import { Usuario } from '../usuarios/usuario.entity';
import { ActualizarSolicitudProductoDto } from './dto/actualizar-solicitud-producto.dto';
import { CrearSolicitudProductoDto } from './dto/crear-solicitud-producto.dto';
import {
  SolicitudProducto,
  type EstadoSolicitudProducto,
} from './solicitud-producto.entity';

const UN_DIA_MS = 24 * 60 * 60 * 1000;

/** Evento SSE: cuando un cliente avisa que busca un producto agotado. */
export interface SolicitudProductoEvento {
  tipo: 'solicitud_producto' | 'heartbeat';
  data?: {
    id: number;
    producto_id: number;
    producto: string;
    cantidad: number;
    nombre_contacto: string | null;
    telefono_contacto: string | null;
    email_contacto: string | null;
    notas: string | null;
    creado_en: Date;
    usuario: { id: number; nombre: string } | null;
  };
}

@Injectable()
export class SolicitudesProductoService {
  /** Flujo en memoria hacia el SSE del chat interno (admin/inventario). */
  readonly eventos = new Subject<SolicitudProductoEvento>();

  constructor(
    @InjectRepository(SolicitudProducto)
    private readonly repo: Repository<SolicitudProducto>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async crear(dto: CrearSolicitudProductoDto, usuarioId?: number) {
    const producto = await this.dataSource
      .getRepository(Producto)
      .findOne({ where: { id: dto.producto_id } });
    if (!producto) throw new NotFoundException('Producto no encontrado');

    let usuario: Usuario | null = null;
    if (usuarioId) {
      usuario = await this.dataSource
        .getRepository(Usuario)
        .findOne({ where: { id: usuarioId } });

      const reciente = await this.repo.findOne({
        where: {
          producto_id: dto.producto_id,
          usuario_id: usuarioId,
          estado: 'pendiente',
        },
        order: { creado_en: 'DESC' },
      });
      if (
        reciente &&
        Date.now() - new Date(reciente.creado_en).getTime() < UN_DIA_MS
      ) {
        return {
          id: reciente.id,
          duplicado: true,
          mensaje:
            'Ya registramos tu aviso para este producto. El equipo de almacén lo está revisando.',
        };
      }
    }

    const solicitud = this.repo.create({
      producto_id: dto.producto_id,
      usuario_id: usuarioId ?? null,
      nombre_contacto:
        dto.nombre_contacto?.trim() || usuario?.nombre?.trim() || null,
      telefono_contacto:
        dto.telefono_contacto?.trim() || usuario?.telefono?.trim() || null,
      email_contacto:
        dto.email_contacto?.trim() || usuario?.email?.trim() || null,
      cantidad: dto.cantidad ?? 1,
      notas: dto.notas?.trim() || null,
      estado: 'pendiente',
    });

    const guardada = await this.repo.save(solicitud);

    await this.auditService.registrar({
      accion: 'solicitud_producto',
      entidad: 'solicitud_producto',
      entidad_id: guardada.id,
      valor_nuevo: {
        producto_id: guardada.producto_id,
        producto: producto.nombre,
      },
      usuario_id: usuarioId,
      usuario_rol: usuario?.rol ?? 'cliente',
    });

    // Notifica en vivo al chat interno de admin/inventario.
    this.eventos.next({
      tipo: 'solicitud_producto',
      data: {
        id: guardada.id,
        producto_id: producto.id,
        producto: producto.nombre,
        cantidad: guardada.cantidad,
        nombre_contacto: guardada.nombre_contacto,
        telefono_contacto: guardada.telefono_contacto,
        email_contacto: guardada.email_contacto,
        notas: guardada.notas,
        creado_en: guardada.creado_en,
        usuario: usuario ? { id: usuario.id, nombre: usuario.nombre } : null,
      },
    });

    return {
      id: guardada.id,
      duplicado: false,
      mensaje:
        'Aviso enviado al equipo de almacén. Te contactaremos cuando el producto vuelva a estar disponible.',
    };
  }

  async listar(opciones: {
    estado?: EstadoSolicitudProducto;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(opciones.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(opciones.limit) || 50));
    const [data, total] = await this.repo.findAndCount({
      where: opciones.estado ? { estado: opciones.estado } : {},
      relations: ['producto', 'usuario', 'atendido_por'],
      order: { creado_en: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit };
  }

  async resumen() {
    const [fila] = await this.dataSource.query(`
      SELECT
        COUNT(*) FILTER (WHERE estado = 'pendiente') AS pendientes,
        COUNT(*) FILTER (WHERE creado_en >= NOW() - INTERVAL '7 days') AS ultima_semana,
        COUNT(*) FILTER (WHERE estado = 'atendido') AS atendidas,
        COUNT(DISTINCT producto_id) FILTER (WHERE estado = 'pendiente') AS productos_distintos
      FROM solicitudes_producto
    `);
    const numero = (valor: unknown) => Number(valor ?? 0) || 0;
    return {
      pendientes: numero(fila?.pendientes),
      ultima_semana: numero(fila?.ultima_semana),
      atendidas: numero(fila?.atendidas),
      productos_distintos: numero(fila?.productos_distintos),
    };
  }

  async actualizarEstado(
    id: number,
    dto: ActualizarSolicitudProductoDto,
    usuarioId?: number,
  ) {
    const solicitud = await this.repo.findOne({ where: { id } });
    if (!solicitud) {
      throw new NotFoundException('Solicitud de producto no encontrada');
    }

    const estadoAnterior = solicitud.estado;
    solicitud.estado = dto.estado;
    if (dto.notas !== undefined) {
      solicitud.notas = dto.notas?.trim() || null;
    }
    if (dto.estado === 'pendiente') {
      solicitud.atendido_por_id = null;
      solicitud.atendido_en = null;
    } else {
      solicitud.atendido_por_id = usuarioId ?? null;
      solicitud.atendido_en = new Date();
    }

    const guardada = await this.repo.save(solicitud);
    await this.auditService.registrar({
      accion: `solicitud_producto_${dto.estado}`,
      entidad: 'solicitud_producto',
      entidad_id: guardada.id,
      valor_anterior: { estado: estadoAnterior },
      valor_nuevo: { estado: dto.estado },
      usuario_id: usuarioId,
      usuario_rol: 'inventario',
    });
    return guardada;
  }
}
