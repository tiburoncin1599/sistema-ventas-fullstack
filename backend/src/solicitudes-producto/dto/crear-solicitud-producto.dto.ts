import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CrearSolicitudProductoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  producto_id!: number;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  nombre_contacto?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  telefono_contacto?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  email_contacto?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  cantidad?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string;
}
