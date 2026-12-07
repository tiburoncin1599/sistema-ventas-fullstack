import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { EstadoReabastecimiento } from '../reabastecimiento.entity';

export const ESTADOS_REABASTECIMIENTO: EstadoReabastecimiento[] = [
  'pendiente',
  'aprobado',
  'recibido',
  'cancelado',
];

export class ActualizarEstadoReabastecimientoDto {
  @IsIn(ESTADOS_REABASTECIMIENTO, { message: 'Estado no válido' })
  estado!: EstadoReabastecimiento;

  /** Unidades realmente recibidas; si se omite se usa lo solicitado. */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La cantidad recibida debe ser un número entero' })
  @Min(1, { message: 'La cantidad recibida debe ser mayor o igual a 1' })
  @Max(1_000_000, { message: 'La cantidad no puede superar 1.000.000' })
  cantidad_recibida?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Las notas no pueden superar los 1000 caracteres' })
  notas?: string;
}
