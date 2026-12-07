import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import type { Request } from 'express';
import { ActividadUsuario } from './actividad-usuario.entity';
import { Audit } from '../audit/audit.entity';
import { CrearVisitaDto } from './dto/crear-visita.dto';
import { FiltroMonitoreoDto } from './dto/filtro-monitoreo.dto';

interface UsuarioAutenticado {
  id: number;
  rol: string;
  nombre?: string;
}

export interface UsuarioMonitoreo {
  usuario_id: number | null;
  nombre: string;
  rol: string;
  visitas: number;
  acciones: number;
  ultima_actividad: string | null;
  ultima_ruta: string | null;
}

const numero = (valor: unknown): number => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
};

const fechaISO = (valor: unknown): string | null => {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(String(valor));
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
};

const masReciente = (
  actual: string | null,
  candidato: string | null,
): string | null => {
  if (!actual) return candidato;
  if (!candidato) return actual;
  return new Date(candidato).getTime() >= new Date(actual).getTime()
    ? candidato
    : actual;
};

@Injectable()
export class MonitoreoService {
  constructor(
    @InjectRepository(ActividadUsuario)
    private readonly visitaRepo: Repository<ActividadUsuario>,
    @InjectRepository(Audit)
    private readonly auditRepo: Repository<Audit>,
  ) {}

  /** Registra una pantalla visitada por el usuario autenticado. */
  async registrarVisita(
    dto: CrearVisitaDto,
    usuario: UsuarioAutenticado | undefined,
    req: Request,
  ) {
    const agente = req.headers['user-agent'];
    const visita = this.visitaRepo.create({
      usuario_id: usuario?.id ?? null,
      usuario_nombre: usuario?.nombre
        ? usuario.nombre.slice(0, 100)
        : null,
      usuario_rol: usuario?.rol ? usuario.rol.slice(0, 50) : null,
      ruta: dto.ruta.trim().slice(0, 300),
      titulo: dto.titulo?.trim() ? dto.titulo.trim().slice(0, 200) : null,
      ip: req.ip ? req.ip.slice(0, 45) : null,
      user_agent:
        typeof agente === 'string' ? agente.slice(0, 500) : null,
    });
    const guardada = await this.visitaRepo.save(visita);
    return { ok: true, id: guardada.id };
  }

  /**
   * Resumen agregado para el panel del admin: totales, usuarios activos,
   * páginas más visitadas, distribución por hora y acciones por módulo.
   */
  async obtenerResumen(filtro: FiltroMonitoreoDto) {
    const {
      desde,
      hasta,
    }: { desde?: Date; hasta?: Date } = this.rango(filtro);

    const [
      totalVisitas,
      totalAcciones,
      paginasDistintasRaw,
      visitasUsuarios,
      ultimasRutas,
      accionesUsuarios,
      paginas,
      horas,
      accionesPorEntidad,
    ] = await Promise.all([
      this.consultaVisitas(filtro).getCount(),
      this.consultaAcciones(filtro).getCount(),
      this.consultaVisitas(filtro)
        .select('COUNT(DISTINCT v.ruta)::int', 'total')
        .getRawOne<{ total: number | string }>(),
      this.consultaVisitas(filtro)
        .select('v.usuario_id', 'usuario_id')
        .addSelect('MAX(v.usuario_nombre)', 'nombre')
        .addSelect('MAX(v.usuario_rol)', 'rol')
        .addSelect('COUNT(*)::int', 'visitas')
        .addSelect('MAX(v.creado_en)', 'ultima_visita')
        .groupBy('v.usuario_id')
        .getRawMany<{
          usuario_id: number | string | null;
          nombre: string | null;
          rol: string | null;
          visitas: number | string;
          ultima_visita: Date | string | null;
        }>(),
      this.consultaVisitas(filtro)
        .distinctOn(['v.usuario_id'])
        .select('v.usuario_id', 'usuario_id')
        .addSelect('v.ruta', 'ruta')
        .addSelect('v.titulo', 'titulo')
        .addSelect('v.creado_en', 'creado_en')
        .orderBy('v.usuario_id', 'ASC')
        .addOrderBy('v.creado_en', 'DESC')
        .getRawMany<{
          usuario_id: number | string | null;
          ruta: string;
          titulo: string | null;
          creado_en: Date | string | null;
        }>(),
      this.consultaAcciones(filtro)
        .select('a.usuario_id', 'usuario_id')
        .addSelect('MAX(a.usuario_nombre)', 'nombre')
        .addSelect('MAX(a.usuario_rol)', 'rol')
        .addSelect('COUNT(*)::int', 'acciones')
        .addSelect('MAX(a.creado_en)', 'ultima_accion')
        .groupBy('a.usuario_id')
        .getRawMany<{
          usuario_id: number | string | null;
          nombre: string | null;
          rol: string | null;
          acciones: number | string;
          ultima_accion: Date | string | null;
        }>(),
      this.consultaVisitas(filtro)
        .select('v.ruta', 'ruta')
        .addSelect('MAX(v.titulo)', 'titulo')
        .addSelect('COUNT(*)::int', 'visitas')
        .addSelect('COUNT(DISTINCT v.usuario_id)::int', 'usuarios')
        .addSelect('MAX(v.creado_en)', 'ultima_visita')
        .groupBy('v.ruta')
        .orderBy('COUNT(*)', 'DESC')
        .limit(12)
        .getRawMany<{
          ruta: string;
          titulo: string | null;
          visitas: number | string;
          usuarios: number | string;
          ultima_visita: Date | string | null;
        }>(),
      this.consultaVisitas(filtro)
        .select('EXTRACT(HOUR FROM v.creado_en)::int', 'hora')
        .addSelect('COUNT(*)::int', 'visitas')
        .groupBy('EXTRACT(HOUR FROM v.creado_en)')
        .getRawMany<{ hora: number | string; visitas: number | string }>(),
      this.consultaAcciones(filtro)
        .select('a.entidad', 'entidad')
        .addSelect('a.accion', 'accion')
        .addSelect('COUNT(*)::int', 'total')
        .groupBy('a.entidad')
        .addGroupBy('a.accion')
        .orderBy('COUNT(*)', 'DESC')
        .limit(12)
        .getRawMany<{
          entidad: string;
          accion: string;
          total: number | string;
        }>(),
    ]);

    const usuarios = new Map<string, UsuarioMonitoreo>();
    const clave = (id: number | null) =>
      id === null ? 'sistema' : String(id);
    const obtenerUsuario = (id: number | null): UsuarioMonitoreo => {
      const k = clave(id);
      let item = usuarios.get(k);
      if (!item) {
        item = {
          usuario_id: id,
          nombre: id === null ? 'Sistema' : `Usuario #${id}`,
          rol: '—',
          visitas: 0,
          acciones: 0,
          ultima_actividad: null,
          ultima_ruta: null,
        };
        usuarios.set(k, item);
      }
      return item;
    };

    for (const fila of visitasUsuarios) {
      const id =
        fila.usuario_id === null || fila.usuario_id === undefined
          ? null
          : Number(fila.usuario_id);
      const item = obtenerUsuario(id);
      if (fila.nombre) item.nombre = fila.nombre;
      if (fila.rol) item.rol = fila.rol;
      item.visitas += numero(fila.visitas);
      item.ultima_actividad = masReciente(
        item.ultima_actividad,
        fechaISO(fila.ultima_visita),
      );
    }

    for (const fila of ultimasRutas) {
      const id =
        fila.usuario_id === null || fila.usuario_id === undefined
          ? null
          : Number(fila.usuario_id);
      const item = obtenerUsuario(id);
      item.ultima_ruta = fila.ruta || null;
    }

    for (const fila of accionesUsuarios) {
      const id =
        fila.usuario_id === null || fila.usuario_id === undefined
          ? null
          : Number(fila.usuario_id);
      const item = obtenerUsuario(id);
      if (fila.nombre) item.nombre = fila.nombre;
      if (fila.rol && item.rol === '—') item.rol = fila.rol;
      item.acciones += numero(fila.acciones);
      item.ultima_actividad = masReciente(
        item.ultima_actividad,
        fechaISO(fila.ultima_accion),
      );
    }

    const listaUsuarios = [...usuarios.values()].sort((a, b) => {
      const ta = a.ultima_actividad
        ? new Date(a.ultima_actividad).getTime()
        : 0;
      const tb = b.ultima_actividad
        ? new Date(b.ultima_actividad).getTime()
        : 0;
      return tb - ta;
    });

    const mapaHoras = new Map<number, number>();
    for (const fila of horas) {
      mapaHoras.set(numero(fila.hora), numero(fila.visitas));
    }
    const porHora = Array.from({ length: 24 }, (_, hora) => ({
      hora,
      visitas: mapaHoras.get(hora) ?? 0,
    }));

    return {
      periodo: {
        desde: desde?.toISOString() ?? null,
        hasta: hasta?.toISOString() ?? null,
      },
      totales: {
        visitas: totalVisitas,
        acciones: totalAcciones,
        usuarios_activos: [...usuarios.values()].filter(
          (u) => u.usuario_id !== null,
        ).length,
        paginas_distintas: numero(paginasDistintasRaw?.total),
      },
      usuarios: listaUsuarios,
      paginas: paginas.map((fila) => ({
        ruta: fila.ruta,
        titulo: fila.titulo,
        visitas: numero(fila.visitas),
        usuarios: numero(fila.usuarios),
        ultima_visita: fechaISO(fila.ultima_visita),
      })),
      porHora,
      accionesPorEntidad: accionesPorEntidad.map((fila) => ({
        entidad: fila.entidad,
        accion: fila.accion,
        total: numero(fila.total),
      })),
    };
  }

  /** Listado paginado de pantallas visitadas. */
  async listarVisitas(filtro: FiltroMonitoreoDto) {
    const page = filtro.page && filtro.page > 0 ? filtro.page : 1;
    const limit =
      filtro.limit && filtro.limit > 0 ? Math.min(filtro.limit, 200) : 20;

    const [data, total] = await this.consultaVisitas(filtro)
      .orderBy('v.creado_en', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { data, total, page, limit };
  }

  /** Listado paginado de acciones auditadas (crear/actualizar/eliminar). */
  async listarAcciones(filtro: FiltroMonitoreoDto) {
    const page = filtro.page && filtro.page > 0 ? filtro.page : 1;
    const limit =
      filtro.limit && filtro.limit > 0 ? Math.min(filtro.limit, 200) : 20;

    const [data, total] = await this.consultaAcciones(filtro)
      .select([
        'a.id',
        'a.accion',
        'a.entidad',
        'a.entidad_id',
        'a.usuario_id',
        'a.usuario_nombre',
        'a.usuario_rol',
        'a.creado_en',
      ])
      .orderBy('a.creado_en', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { data, total, page, limit };
  }

  // ---------------------------------------------------------------------------
  // Helpers de consulta
  // ---------------------------------------------------------------------------

  private consultaVisitas(
    filtro: FiltroMonitoreoDto,
  ): SelectQueryBuilder<ActividadUsuario> {
    const qb = this.visitaRepo.createQueryBuilder('v');
    return this.aplicarFiltros(qb, 'v', filtro);
  }

  private consultaAcciones(
    filtro: FiltroMonitoreoDto,
  ): SelectQueryBuilder<Audit> {
    const qb = this.auditRepo.createQueryBuilder('a');
    return this.aplicarFiltros(qb, 'a', filtro);
  }

  private aplicarFiltros<T extends object>(
    qb: SelectQueryBuilder<T>,
    alias: string,
    filtro: FiltroMonitoreoDto,
  ): SelectQueryBuilder<T> {
    const { desde, hasta } = this.rango(filtro);
    if (desde) {
      qb.andWhere(`${alias}.creado_en >= :desde`, { desde });
    }
    if (hasta) {
      qb.andWhere(`${alias}.creado_en <= :hasta`, { hasta });
    }
    if (filtro.usuarioId) {
      qb.andWhere(`${alias}.usuario_id = :usuarioId`, {
        usuarioId: filtro.usuarioId,
      });
    }
    if (filtro.rol) {
      if (filtro.rol === 'operativos') {
        qb.andWhere(`${alias}.usuario_rol IN (:...roles)`, {
          roles: ['ventas', 'inventario'],
        });
      } else {
        qb.andWhere(`${alias}.usuario_rol = :rol`, { rol: filtro.rol });
      }
    }
    return qb;
  }

  private rango(filtro: FiltroMonitoreoDto): {
    desde?: Date;
    hasta?: Date;
  } {
    return {
      desde: this.inicioDelDia(filtro.desde),
      hasta: this.finDelDia(filtro.hasta),
    };
  }

  private inicioDelDia(fecha?: string): Date | undefined {
    if (!fecha) return undefined;
    const valor = fecha.length === 10 ? `${fecha}T00:00:00` : fecha;
    const date = new Date(valor);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  private finDelDia(fecha?: string): Date | undefined {
    if (!fecha) return undefined;
    const valor = fecha.length === 10 ? `${fecha}T23:59:59.999` : fecha;
    const date = new Date(valor);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
}
