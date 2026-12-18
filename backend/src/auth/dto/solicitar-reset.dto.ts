import { IsEmail } from 'class-validator';

export class SolicitarResetDto {
  @IsEmail({}, { message: 'Ingresá un correo electrónico válido' })
  email!: string;
}
