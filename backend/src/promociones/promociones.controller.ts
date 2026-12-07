import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { PromocionesService } from './promociones.service';
import { CrearPromocionDto } from './dto/crear-promocion.dto';
import { ActualizarPromocionDto } from './dto/actualizar-promocion.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('promociones')
export class PromocionesController {
  constructor(private readonly promocionesService: PromocionesService) {}

  /** Público: promociones vigentes para la tienda. */
  @Get('activas')
  activas() {
    return this.promocionesService.activas();
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'inventario', 'ventas')
  listar() {
    return this.promocionesService.listar();
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  crear(@Body() body: CrearPromocionDto) {
    return this.promocionesService.crear(body);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  actualizar(@Param('id') id: string, @Body() body: ActualizarPromocionDto) {
    return this.promocionesService.actualizar(+id, body);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  eliminar(@Param('id') id: string) {
    return this.promocionesService.eliminar(+id);
  }
}
