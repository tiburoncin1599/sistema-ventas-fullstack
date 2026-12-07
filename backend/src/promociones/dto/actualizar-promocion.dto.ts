import { PartialType } from '@nestjs/swagger';
import { CrearPromocionDto } from './crear-promocion.dto';

export class ActualizarPromocionDto extends PartialType(CrearPromocionDto) {}
