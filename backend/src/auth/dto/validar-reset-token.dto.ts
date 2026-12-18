import { IsString, Length } from 'class-validator';

export class ValidarResetTokenDto {
  @IsString()
  @Length(10, 200, { message: 'Token inválido' })
  token!: string;
}
