import {
  ArrayMinSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CuotaDeudaDto } from './cuota-deuda.dto';

export class CrearDeudaDto {
  @IsNumber()
  usuarioId!: number;

  @IsNumber()
  @Min(0.01)
  monto!: number;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsNumber()
  vendedorId?: number;

  /** Plan de cuotas opcional: fecha de vencimiento + monto por cuota. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CuotaDeudaDto)
  cuotas?: CuotaDeudaDto[];
}
