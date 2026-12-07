import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  And,
  DataSource,
  FindOptionsWhere,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { Deuda } from './deuda.entity';
import { Abono } from './abono.entity';
import { CuotaDeuda } from './cuota.entity';
import { PagarDeudaDto } from './dto/pagar-deuda.dto';
import {
  aplicarPagoACuotas,
  crearCuotasDeDeuda,
  type CuotaEntrada,
} from './cuotas.helper';

/** Extremo inclusive del día para filtros `hasta` enviados como fecha. */
const finDelDia = (fecha: Date): Date => {
  const fin = new Date(fecha);
  fin.setHours(23, 59, 59, 999);
  return fin;
};

@Injectable()
export class DeudasService {
  constructor(
    @InjectRepository(Deuda)
    private deudasRepo: Repository<Deuda>,
    @InjectRepository(Abono)
    private abonosRepo: Repository<Abono>,
    @InjectDataSource() private dataSource: DataSource,
  ) {}

  /** Un único constructor de filtros para listado, resumen y exportaciones. */
  private whereDe(
    vendedorId?: number,
    desde?: Date,
    hasta?: Date,
  ): FindOptionsWhere<Deuda> {
    const where: FindOptionsWhere<Deuda> = {};
    if (vendedorId) where.vendedor_id = vendedorId;
    if (desde && hasta) {
      where.fecha_creacion = And(
        MoreThanOrEqual(desde),
        LessThanOrEqual(finDelDia(hasta)),
      );
    } else if (desde) {
      where.fecha_creacion = MoreThanOrEqual(desde);
    } else if (hasta) {
      where.fecha_creacion = LessThanOrEqual(finDelDia(hasta));
    }
    return where;
  }

  /** Ordena el plan de cuotas por número antes de devolverlo al cliente. */
  private ordenarCuotas<T extends { cuotas?: CuotaDeuda[] }>(deuda: T): T {
    deuda.cuotas?.sort((a, b) => a.numero - b.numero);
    return deuda;
  }

  findAll(
    page = 1,
    limit = 50,
    vendedorId?: number,
    desde?: Date,
    hasta?: Date,
  ) {
    return this.deudasRepo
      .find({
        where: this.whereDe(vendedorId, desde, hasta),
        relations: ['usuario', 'vendedor', 'cuotas'],
        order: { fecha_creacion: 'DESC' },
        skip: (page - 1) * limit,
        take: limit,
      })
      .then((deudas) => deudas.map((deuda) => this.ordenarCuotas(deuda)));
  }

  findAllByDateRange(desde?: Date, hasta?: Date, vendedorId?: number) {
    return this.deudasRepo
      .find({
        where: this.whereDe(vendedorId, desde, hasta),
        relations: ['usuario', 'vendedor', 'cuotas'],
        order: { fecha_creacion: 'DESC' },
      })
      .then((deudas) => deudas.map((deuda) => this.ordenarCuotas(deuda)));
  }

  findByUsuario(usuarioId: number, vendedorId?: number) {
    return this.deudasRepo
      .find({
        where: vendedorId
          ? { usuario_id: usuarioId, vendedor_id: vendedorId }
          : { usuario_id: usuarioId },
        relations: ['usuario', 'cuotas'],
        order: { fecha_creacion: 'DESC' },
      })
      .then((deudas) => deudas.map((deuda) => this.ordenarCuotas(deuda)));
  }

  async findOne(id: number) {
    const deuda = await this.deudasRepo.findOne({
      where: { id },
      relations: ['usuario', 'vendedor', 'cuotas'],
    });
    if (!deuda) throw new NotFoundException('Deuda no encontrada');
    return this.ordenarCuotas(deuda);
  }

  /** Plan de cuotas de una deuda, ordenado cronológicamente. */
  async cuotasDeDeuda(id: number) {
    await this.findOne(id);
    return this.dataSource.getRepository(CuotaDeuda).find({
      where: { deuda_id: id },
      order: { numero: 'ASC' },
    });
  }

  async crear(
    usuarioId: number,
    monto: number,
    descripcion?: string,
    vendedorId?: number,
    cuotas?: CuotaEntrada[],
  ) {
    if (!(monto > 0)) {
      throw new BadRequestException('El monto de la deuda debe ser mayor a 0');
    }

    const deuda = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Deuda);
      const creada = await repo.save(
        repo.create({
          usuario_id: usuarioId,
          vendedor_id: vendedorId,
          monto,
          descripcion: descripcion || '',
          estado: 'pendiente',
          monto_pagado: 0,
        }),
      );

      if (cuotas?.length) {
        await crearCuotasDeDeuda(manager, creada.id, Number(monto), cuotas);
      }

      return creada;
    });

    return this.findOne(deuda.id);
  }

  async pagar(id: number, pago: PagarDeudaDto, registradoPorId?: number) {
    const montoPago = Number(pago.monto);
    if (!(montoPago > 0)) {
      throw new BadRequestException('El monto a pagar debe ser mayor a 0');
    }

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Deuda);
      const deuda = await repo
        .createQueryBuilder('deuda')
        .setLock('pessimistic_write')
        .where('deuda.id = :id', { id })
        .getOne();

      if (!deuda) throw new NotFoundException('Deuda no encontrada');
      if (deuda.estado === 'pagado') {
        throw new BadRequestException('Esta deuda ya está pagada');
      }

      const monto = Number(deuda.monto);
      const pagado = Number(deuda.monto_pagado);
      const saldo = monto - pagado;
      if (montoPago > saldo + 0.0001) {
        throw new BadRequestException(
          'El monto a pagar excede el saldo pendiente',
        );
      }

      deuda.monto_pagado = Math.min(monto, pagado + montoPago);
      deuda.estado = deuda.monto_pagado >= monto ? 'pagado' : 'parcial';
      if (deuda.estado === 'pagado') deuda.fecha_pago = new Date();
      if (pago.referencia?.trim()) {
        deuda.referencia_transaccion = pago.referencia.trim();
      }
      await repo.save(deuda);

      const abono = manager.getRepository(Abono).create({
        deuda_id: deuda.id,
        monto: montoPago,
        metodo_pago: pago.metodo_pago ?? 'EFECTIVO',
        referencia: pago.referencia?.trim() || null,
        notas: pago.notas?.trim() || null,
        registrado_por_id: registradoPorId ?? null,
      });
      await manager.getRepository(Abono).save(abono);

      // Reflejar el abono en el plan de cuotas (si la deuda tiene uno).
      await aplicarPagoACuotas(manager, deuda.id, montoPago);

      // Mantener el pedido alineado con el acumulado real de la deuda.
      if (deuda.pedido_id != null) {
        await manager.query(
          `
          UPDATE pedidos
          SET monto_pagado = LEAST(total, COALESCE(monto_pagado, 0) + $2),
              fecha_pago = CASE
                WHEN LEAST(total, COALESCE(monto_pagado, 0) + $2) >= total
                  THEN NOW()
                ELSE fecha_pago
              END,
              referencia_transaccion = COALESCE($3, referencia_transaccion)
          WHERE id = $1
          `,
          [
            deuda.pedido_id,
            montoPago,
            pago.referencia?.trim() || null,
          ],
        );
      }
    });

    return this.findOne(id);
  }

  async listarAbonos(opciones: {
    deudaId?: number;
    vendedorId?: number;
    desde?: Date;
    hasta?: Date;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(opciones.page) || 1);
    const limit = Math.min(500, Math.max(1, Number(opciones.limit) || 50));

    const qb = this.abonosRepo
      .createQueryBuilder('abono')
      .leftJoinAndSelect('abono.deuda', 'deuda')
      .leftJoinAndSelect('deuda.usuario', 'usuario')
      .leftJoinAndSelect('abono.registrado_por', 'registrado_por')
      .orderBy('abono.creado_en', 'DESC')
      .addOrderBy('abono.id', 'DESC');

    if (opciones.deudaId) {
      qb.andWhere('abono.deuda_id = :deudaId', {
        deudaId: opciones.deudaId,
      });
    }
    if (opciones.vendedorId) {
      qb.andWhere('deuda.vendedor_id = :vendedorId', {
        vendedorId: opciones.vendedorId,
      });
    }
    if (opciones.desde) {
      qb.andWhere('abono.creado_en >= :desde', { desde: opciones.desde });
    }
    if (opciones.hasta) {
      qb.andWhere('abono.creado_en <= :hasta', {
        hasta: finDelDia(opciones.hasta),
      });
    }

    const [data, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { data, total, page, limit };
  }

  async resumenAbonos(opciones: {
    vendedorId?: number;
    desde?: Date;
    hasta?: Date;
  }) {
    const condiciones: string[] = [];
    const params: unknown[] = [];
    if (opciones.vendedorId) {
      params.push(opciones.vendedorId);
      condiciones.push(`d.vendedor_id = $${params.length}`);
    }
    if (opciones.desde) {
      params.push(opciones.desde);
      condiciones.push(`a.creado_en >= $${params.length}`);
    }
    if (opciones.hasta) {
      params.push(finDelDia(opciones.hasta));
      condiciones.push(`a.creado_en <= $${params.length}`);
    }
    const filtro = condiciones.length
      ? ` WHERE ${condiciones.join(' AND ')}`
      : '';

    const [fila] = await this.abonosRepo.query(
      `
      SELECT
        COUNT(*)::int AS cantidad,
        COALESCE(SUM(a.monto), 0) AS total
      FROM abonos a
      JOIN deudas d ON d.id = a.deuda_id
      ${filtro}
      `,
      params,
    );

    const porMetodo: Array<{
      metodo_pago: string;
      cantidad: number | string;
      total: number | string;
    }> = await this.abonosRepo.query(
      `
      SELECT a.metodo_pago, COUNT(*)::int AS cantidad, COALESCE(SUM(a.monto), 0) AS total
      FROM abonos a
      JOIN deudas d ON d.id = a.deuda_id
      ${filtro}
      GROUP BY a.metodo_pago
      ORDER BY total DESC
      `,
      params,
    );

    return {
      cantidad: Number(fila?.cantidad ?? 0),
      total: Number(fila?.total ?? 0),
      por_metodo: porMetodo.map((item) => ({
        metodo_pago: item.metodo_pago,
        cantidad: Number(item.cantidad),
        total: Number(item.total),
      })),
    };
  }

  async eliminar(id: number) {
    const deuda = await this.findOne(id);
    // Las deudas originadas por un pedido se eliminan dentro de la
    // transacción del pedido. Borrarlas sueltas deja el crédito sin respaldo.
    if (deuda.pedido_id != null) {
      throw new BadRequestException(
        'No se puede eliminar una deuda vinculada a un pedido',
      );
    }
    await this.deudasRepo.delete(id);
    return { message: 'Deuda eliminada correctamente' };
  }

  async resumen(vendedorId?: number, desde?: Date, hasta?: Date) {
    const condiciones: string[] = [];
    const params: unknown[] = [];
    if (vendedorId) {
      params.push(vendedorId);
      condiciones.push(`vendedor_id = $${params.length}`);
    }
    if (desde) {
      params.push(desde);
      condiciones.push(`fecha_creacion >= $${params.length}`);
    }
    if (hasta) {
      params.push(finDelDia(hasta));
      condiciones.push(`fecha_creacion <= $${params.length}`);
    }
    const filtro = condiciones.length
      ? ` WHERE ${condiciones.join(' AND ')}`
      : '';

    // Agregado en BD: no depende del límite de paginación de findAll()
    const rows: Record<string, unknown>[] = await this.deudasRepo.query(
      `
      SELECT
        COUNT(*)::int AS total_deudas,
        COALESCE(SUM(CASE WHEN estado != 'pagado' THEN GREATEST(monto - monto_pagado, 0) ELSE 0 END), 0) AS total_pendiente,
        COALESCE(SUM(CASE WHEN estado = 'pagado' THEN monto_pagado ELSE 0 END), 0) AS total_pagado,
        COUNT(*) FILTER (WHERE estado != 'pagado')::int AS deudas_pendientes,
        COUNT(*) FILTER (WHERE estado = 'pagado')::int AS deudas_pagadas
      FROM deudas${filtro}
    `,
      params,
    );
    const r = rows[0];
    return {
      total_deudas: Number(r.total_deudas),
      total_pendiente: Number(r.total_pendiente),
      total_pagado: Number(r.total_pagado),
      deudas_pendientes: Number(r.deudas_pendientes),
      deudas_pagadas: Number(r.deudas_pagadas),
    };
  }
}
