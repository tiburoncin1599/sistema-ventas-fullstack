import { IsString, Length, MaxLength, MinLength } from 'class-validator';

export class RestablecerPasswordDto {
  @IsString()
  @Length(10, 200, { message: 'Token inválido' })
  token!: string;

  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  @MaxLength(100, { message: 'La contraseña no puede superar los 100 caracteres' })
  password!: string;
}
