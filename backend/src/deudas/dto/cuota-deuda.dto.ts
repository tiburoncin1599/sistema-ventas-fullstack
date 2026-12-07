import { IsNumber, IsString, Matches, Min } from 'class-validator';

/** Una cuota del plan de pagos: fecha de vencimiento + monto. */
export class CuotaDeudaDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La fecha de vencimiento debe tener el formato YYYY-MM-DD',
  })
  fecha_vencimiento!: string;

  @IsNumber()
  @Min(0.01, { message: 'El monto de la cuota debe ser mayor a 0' })
  monto!: number;
}
