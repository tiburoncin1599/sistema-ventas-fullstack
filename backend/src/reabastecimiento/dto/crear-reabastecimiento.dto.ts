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

export const PRIORIDADES_REABASTECIMIENTO = [
  'baja',
  'normal',
  'alta',
  'urgente',
] as const;

export class CrearReabastecimientoDto {
  @Type(() => Number)
  @IsInt({ message: 'El producto debe ser un número entero' })
  @Min(1, { message: 'Seleccioná un producto válido' })
  producto_id!: number;

  @Type(() => Number)
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad debe ser mayor o igual a 1' })
  @Max(1_000_000, { message: 'La cantidad no puede superar 1.000.000' })
  cantidad_solicitada!: number;

  @IsOptional()
  @IsIn(PRIORIDADES_REABASTECIMIENTO, { message: 'Prioridad no válida' })
  prioridad?: (typeof PRIORIDADES_REABASTECIMIENTO)[number];

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'El motivo no puede superar los 300 caracteres' })
  motivo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Las notas no pueden superar los 1000 caracteres' })
  notas?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El proveedor debe ser un número entero' })
  @Min(1, { message: 'Seleccioná un proveedor válido' })
  proveedor_id?: number;
}
