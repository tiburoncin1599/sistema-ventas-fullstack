import {
  IsOptional,
  IsString,
  IsEmail,
  Length,
  MaxLength,
  IsLatitude,
  IsLongitude,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ActualizarClienteDto {
  @IsOptional()
  @IsString()
  @Length(2, 150, { message: 'El nombre debe tener entre 2 y 150 caracteres' })
  nombre?: string;

  @IsOptional()
  @IsEmail({}, { message: 'El correo electrónico debe ser válido' })
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'El teléfono no puede superar los 255 caracteres' })
  telefono?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'El carnet no puede superar los 255 caracteres' })
  carnet?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'La ubicación no puede superar los 255 caracteres' })
  ubicacion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'El distrito no puede superar los 100 caracteres' })
  distrito?: string;

  @IsOptional()
  @Type(() => Number)
  @IsLatitude({ message: 'La latitud no es válida' })
  latitud?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude({ message: 'La longitud no es válida' })
  longitud?: number;
}
