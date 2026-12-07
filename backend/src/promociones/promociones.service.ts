import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Promocion } from './promocion.entity';
import { CrearPromocionDto } from './dto/crear-promocion.dto';
import { ActualizarPromocionDto } from './dto/actualizar-promocion.dto';

type DatosPromocion = Partial<CrearPromocionDto>;

@Injectable()
export class PromocionesService {
  constructor(
    @InjectRepository(Promocion)
    private promocionesRepo: Repository<Promocion>,
  ) {}

  /** Promociones vigentes que consume la tienda y el cálculo de precios. */
  async activas(): Promise<Promocion[]> {
    const ahora = new Date();
    return this.promocionesRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.producto', 'producto')
      .leftJoinAndSelect('p.categoria', 'categoria')
      .where('p.activo = true')
      .andWhere('p.fecha_inicio <= :ahora', { ahora })
      .andWhere('p.fecha_fin >= :ahora', { ahora })
      .orderBy('p.descuento_porcentaje', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .getMany();
  }

  async listar(): Promise<Promocion[]> {
    return this.promocionesRepo.find({
      relations: ['producto', 'categoria'],
      order: { creado_en: 'DESC', id: 'DESC' },
    });
  }

  async crear(dto: CrearPromocionDto): Promise<Promocion> {
    this.validar(dto);
    const promocion = this.promocionesRepo.create({
      nombre: dto.nombre.trim(),
      descripcion: dto.descripcion?.trim() || null,
      alcance: dto.alcance,
      producto_id: dto.alcance === 'PRODUCTO' ? Number(dto.producto_id) : null,
      categoria_id:
        dto.alcance === 'CATEGORIA' ? Number(dto.categoria_id) : null,
      descuento_porcentaje: Number(dto.descuento_porcentaje),
      fecha_inicio: new Date(dto.fecha_inicio),
      fecha_fin: new Date(dto.fecha_fin),
      activo: dto.activo ?? true,
      banner_url: dto.banner_url?.trim() || null,
      banner_texto: dto.banner_texto?.trim() || null,
    });
    return this.promocionesRepo.save(promocion);
  }

  async actualizar(
    id: number,
    dto: ActualizarPromocionDto,
  ): Promise<Promocion> {
    const promocion = await this.promocionesRepo.findOne({ where: { id } });
    if (!promocion) throw new NotFoundException('Promoción no encontrada');

    const alcance = dto.alcance ?? promocion.alcance;
    const combinado: DatosPromocion = {
      nombre: dto.nombre ?? promocion.nombre,
      descripcion: dto.descripcion ?? promocion.descripcion ?? undefined,
      alcance,
      producto_id:
        dto.producto_id ??
        (alcance === 'PRODUCTO' ? promocion.producto_id ?? undefined : undefined),
      categoria_id:
        dto.categoria_id ??
        (alcance === 'CATEGORIA'
          ? promocion.categoria_id ?? undefined
          : undefined),
      descuento_porcentaje:
        dto.descuento_porcentaje ?? Number(promocion.descuento_porcentaje),
      fecha_inicio:
        dto.fecha_inicio ?? new Date(promocion.fecha_inicio).toISOString(),
      fecha_fin: dto.fecha_fin ?? new Date(promocion.fecha_fin).toISOString(),
      activo: dto.activo ?? promocion.activo,
      banner_url: dto.banner_url ?? promocion.banner_url ?? undefined,
      banner_texto: dto.banner_texto ?? promocion.banner_texto ?? undefined,
    };
    this.validar(combinado);

    promocion.nombre = combinado.nombre!.trim();
    promocion.descripcion = combinado.descripcion?.trim() || null;
    promocion.alcance = alcance;
    promocion.producto_id =
      alcance === 'PRODUCTO' ? Number(combinado.producto_id) : null;
    promocion.categoria_id =
      alcance === 'CATEGORIA' ? Number(combinado.categoria_id) : null;
    promocion.descuento_porcentaje = Number(combinado.descuento_porcentaje);
    promocion.fecha_inicio = new Date(combinado.fecha_inicio!);
    promocion.fecha_fin = new Date(combinado.fecha_fin!);
    promocion.activo = combinado.activo ?? promocion.activo;
    promocion.banner_url = combinado.banner_url?.trim() || null;
    promocion.banner_texto = combinado.banner_texto?.trim() || null;

    return this.promocionesRepo.save(promocion);
  }

  async eliminar(id: number): Promise<{ mensaje: string }> {
    const resultado = await this.promocionesRepo.delete(id);
    if (!resultado.affected) {
      throw new NotFoundException('Promoción no encontrada');
    }
    return { mensaje: 'Promoción eliminada correctamente' };
  }

  private validar(dto: DatosPromocion): void {
    if (!dto.alcance || !['PRODUCTO', 'CATEGORIA'].includes(dto.alcance)) {
      throw new BadRequestException('El alcance de la promoción no es válido');
    }
    if (dto.alcance === 'PRODUCTO' && !dto.producto_id) {
      throw new BadRequestException('Seleccioná el producto de la promoción');
    }
    if (dto.alcance === 'CATEGORIA' && !dto.categoria_id) {
      throw new BadRequestException('Seleccioná la categoría de la promoción');
    }
    const descuento = Number(dto.descuento_porcentaje);
    if (!(descuento > 0) || descuento > 100) {
      throw new BadRequestException(
        'El descuento debe estar entre 0.01% y 100%',
      );
    }
    if (!dto.fecha_inicio || !dto.fecha_fin) {
      throw new BadRequestException('La vigencia de la promoción es obligatoria');
    }
    const inicio = new Date(dto.fecha_inicio);
    const fin = new Date(dto.fecha_fin);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
      throw new BadRequestException('Las fechas de la promoción no son válidas');
    }
    if (fin.getTime() < inicio.getTime()) {
      throw new BadRequestException(
        'La fecha de fin no puede ser anterior a la fecha de inicio',
      );
    }
  }
}
