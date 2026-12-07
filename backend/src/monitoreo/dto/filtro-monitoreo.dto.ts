import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

/**
 * Filtros compartidos por el resumen y los listados de monitoreo.
 *
 * `desde`/`hasta` viajan como fecha (YYYY-MM-DD) desde la UI; el servicio las
 * expande al inicio y al fin del día. Si se omiten, se consulta todo el
 * histórico disponible.
 */
export class FiltroMonitoreoDto {
  @IsOptional()
  @IsDateString({}, { message: 'La fecha desde no es válida' })
  desde?: string;

  @IsOptional()
  @IsDateString({}, { message: 'La fecha hasta no es válida' })
  hasta?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El usuario debe ser un número entero' })
  @Min(1, { message: 'El usuario no es válido' })
  usuarioId?: number;

  @IsOptional()
  @IsIn(['admin', 'ventas', 'inventario', 'cliente', 'operativos'], {
    message: 'El rol no es válido',
  })
  rol?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La página debe ser un número entero' })
  @Min(1, { message: 'La página debe ser mayor o igual a 1' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El límite debe ser un número entero' })
  @Min(1, { message: 'El límite debe ser mayor o igual a 1' })
  @Max(200, { message: 'El límite no puede superar 200' })
  limit?: number;
}
