import { IsString, IsOptional, Length, MaxLength } from 'class-validator';

export class CrearCategoriaDto {
  @Length(1, 100, {
    message: 'El nombre es obligatorio y no puede superar los 100 caracteres',
  })
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'La descripción no puede superar los 500 caracteres' })
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'La URL de imagen no puede superar los 500 caracteres' })
  imagen_url?: string;
}
