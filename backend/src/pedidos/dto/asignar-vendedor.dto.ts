import { IsInt, Min } from 'class-validator';

export class AsignarVendedorDto {
  @IsInt({ message: 'El vendedor debe ser un número entero' })
  @Min(1)
  vendedorId!: number;
}