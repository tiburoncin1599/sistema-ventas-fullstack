import { IsString, IsNumber, IsInt, IsOptional, Length, MaxLength, Min, IsBoolean } from 'class-validator';

export class ActualizarProductoDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  codigo?: string;

  @IsOptional()
  @IsString()
  @Length(1, 150, { message: 'El nombre no puede superar los 150 caracteres' })
  nombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'La descripción no puede superar los 1000 caracteres' })
  descripcion?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  precio?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  precio_costo?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  precio_por_docena?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'El tamaño no puede superar los 50 caracteres' })
  tamano?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'La URL de imagen no puede superar los 500 caracteres' })
  imagen_url?: string;

  /** Id de categoría; `null` desasocia la categoría actual. */
  @IsOptional()
  @IsInt()
  @Min(1)
  categoria_id?: number | null;

  /** Unidades por paquete. Null/ausente = aplicar la regla por nombre. */
  @IsOptional()
  @IsInt()
  @Min(1)
  factor_paquete?: number | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  /** Nuevo stock absoluto. `cantidad` se acepta como alias. */
  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cantidad?: number;
}
