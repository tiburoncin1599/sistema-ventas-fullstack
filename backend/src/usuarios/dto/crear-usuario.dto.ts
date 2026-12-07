import {
  IsEmail,
  IsString,
  Length,
  MinLength,
  MaxLength,
  IsOptional,
  IsIn,
} from 'class-validator';

export class CrearUsuarioDto {
  @Length(2, 120, {
    message: 'El nombre es obligatorio y debe tener entre 2 y 120 caracteres',
  })
  nombre!: string;

  @IsEmail({}, { message: 'Email inválido' })
  @MaxLength(254, { message: 'El email no puede superar los 254 caracteres' })
  email!: string;

  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  @MaxLength(100, { message: 'La contraseña no puede superar los 100 caracteres' })
  password!: string;

  @IsOptional()
  @IsIn(['admin', 'ventas', 'inventario', 'cliente'], {
    message: 'Rol inválido',
  })
  rol?: string;
}
