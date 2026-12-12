import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ALCANCES_PROMOCION, type AlcancePromocion } from '../promocion.entity';

export class CrearPromocionDto {
  @IsString({ message: 'El nombre es obligatorio' })
  @MaxLength(150, { message: 'El nombre no puede superar los 150 caracteres' })
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'La descripción no puede superar los 300 caracteres' })
  descripcion?: string;

  @IsIn(ALCANCES_PROMOCION, { message: 'El alcance de la promoción no es válido' })
  alcance!: AlcancePromocion;

  @ValidateIf((o: CrearPromocionDto) => o.alcance === 'PRODUCTO')
  @IsInt({ message: 'El producto debe ser un número entero' })
  @Min(1, { message: 'Seleccioná un producto válido' })
  producto_id?: number;

  @ValidateIf((o: CrearPromocionDto) => o.alcance === 'CATEGORIA')
  @IsInt({ message: 'La categoría debe ser un número entero' })
  @Min(1, { message: 'Seleccioná una categoría válida' })
  categoria_id?: number;

  @IsNumber({}, { message: 'El descuento debe ser un número' })
  @Min(0.01, { message: 'El descuento debe ser mayor a 0' })
  @Max(100, { message: 'El descuento no puede superar el 100%' })
  descuento_porcentaje!: number;

  @IsDateString({}, { message: 'La fecha de inicio no es válida' })
  fecha_inicio!: string;

  @IsDateString({}, { message: 'La fecha de fin no es válida' })
  fecha_fin!: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @Type(() => String)
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().replace(/^["']+|["']+$/g, '')
      : value,
  )
  @IsString()
  @MaxLength(500, { message: 'La URL del banner no puede superar los 500 caracteres' })
  @Matches(/^$|^(https?:\/\/|\/uploads\/)/i, {
    message:
      'La imagen del banner debe subirse desde el formulario o ser una URL http(s) o /uploads/…',
  })
  banner_url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'El texto del banner no puede superar los 200 caracteres' })
  banner_texto?: string;
}
