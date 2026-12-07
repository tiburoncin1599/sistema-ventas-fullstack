import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** Visita enviada por el tracker del frontend al cambiar de pantalla. */
export class CrearVisitaDto {
  @IsString({ message: 'La ruta es obligatoria' })
  @MaxLength(300, { message: 'La ruta no puede superar los 300 caracteres' })
  @Matches(/^\//, { message: 'La ruta debe comenzar con /' })
  ruta!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'El título no puede superar los 200 caracteres' })
  titulo?: string;
}
