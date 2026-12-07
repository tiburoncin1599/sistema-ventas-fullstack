import { IsString, IsNumber, IsInt, IsOptional, Length, MaxLength, Min } from 'class-validator';

export class CrearProductoDto {
  @IsOptional()
  @IsString({ message: 'El código debe ser texto' })
  @MaxLength(50, { message: 'El código no puede superar los 50 caracteres' })
  codigo?: string;

  @Length(1, 150, {
    message: 'El nombre es obligatorio y no puede superar los 150 caracteres',
  })
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'La descripción no puede superar los 1000 caracteres' })
  descripcion?: string;

  @IsNumber({}, { message: 'El precio debe ser un número' })
  @Min(0, { message: 'El precio no puede ser negativo' })
  precio!: number;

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

  /** Id de categoría; `null` permite crear el producto sin categoría. */
  @IsOptional()
  @IsInt()
  @Min(1)
  categoria_id?: number | null;

  /** Unidades por paquete. Null/ausente = aplicar la regla por nombre. */
  @IsOptional()
  @IsInt()
  @Min(1)
  factor_paquete?: number | null;
}
