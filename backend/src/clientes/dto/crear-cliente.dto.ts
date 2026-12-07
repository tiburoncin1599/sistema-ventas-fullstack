import {
  IsEmail,
  IsString,
  IsOptional,
  MaxLength,
  Length,
  IsLatitude,
  IsLongitude,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CrearClienteDto {
  @Length(2, 150, {
    message: 'El nombre es obligatorio y debe tener entre 2 y 150 caracteres',
  })
  nombre!: string;

  @IsEmail({}, {
    message: 'El correo electrónico es obligatorio y debe ser válido',
  })
  email!: string;

  @Length(1, 255, {
    message: 'El teléfono es obligatorio y no puede superar los 255 caracteres',
  })
  telefono!: string;

  @IsOptional()
  @IsString({ message: 'El carnet no es válido' })
  @MaxLength(255, { message: 'El carnet no puede superar los 255 caracteres' })
  carnet?: string;

  @Length(1, 255, {
    message: 'La ubicación es obligatoria y no puede superar los 255 caracteres',
  })
  ubicacion!: string;

  @IsOptional()
  @IsString({ message: 'El distrito no es válido' })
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
