import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { EstadoSolicitudProducto } from '../solicitud-producto.entity';

export const ESTADOS_SOLICITUD_PRODUCTO: EstadoSolicitudProducto[] = [
  'pendiente',
  'atendido',
  'descartado',
];

export class ActualizarSolicitudProductoDto {
  @IsIn(ESTADOS_SOLICITUD_PRODUCTO)
  estado!: EstadoSolicitudProducto;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string;
}
