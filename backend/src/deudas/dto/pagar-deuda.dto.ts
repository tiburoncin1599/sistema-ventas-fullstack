import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { METODOS_ABONO, type MetodoAbono } from '../abono.entity';

export class PagarDeudaDto {
  @IsNumber()
  @Min(0.01, { message: 'El monto a pagar debe ser mayor a 0' })
  monto!: number;

  @IsOptional()
  @IsIn(METODOS_ABONO)
  metodo_pago?: MetodoAbono;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  referencia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notas?: string;

  /** Permite registrar un abono con fecha retroactiva (opcional). */
  @IsOptional()
  @Type(() => Date)
  fecha?: Date;
}
