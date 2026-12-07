import {
  IsOptional,
  IsString,
  Length,
  MinLength,
  MaxLength,
  IsIn,
  IsBoolean,
} from 'class-validator';

export class ActualizarUsuarioDto {
  @IsOptional()
  @IsString()
  @Length(2, 120, { message: 'El nombre debe tener entre 2 y 120 caracteres' })
  nombre?: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  @MaxLength(100, { message: 'La contraseña no puede superar los 100 caracteres' })
  password?: string;

  @IsOptional()
  @IsIn(['admin', 'ventas', 'inventario', 'cliente'], {
    message: 'Rol inválido',
  })
  rol?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
