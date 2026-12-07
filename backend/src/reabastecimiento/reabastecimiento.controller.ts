import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  ActualizarEstadoReabastecimientoDto,
  ESTADOS_REABASTECIMIENTO,
} from './dto/actualizar-estado-reabastecimiento.dto';
import { CrearReabastecimientoDto } from './dto/crear-reabastecimiento.dto';
import type { EstadoReabastecimiento } from './reabastecimiento.entity';
import { ReabastecimientoService } from './reabastecimiento.service';

interface AuthRequest extends Request {
  user?: { id: number; rol: string };
}

@Controller('reabastecimiento')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'inventario')
export class ReabastecimientoController {
  constructor(
    private readonly reabastecimientoService: ReabastecimientoService,
  ) {}

  @Get()
  listar(
    @Query('estado') estado?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const filtro = ESTADOS_REABASTECIMIENTO.includes(
      estado as EstadoReabastecimiento,
    )
      ? (estado as EstadoReabastecimiento)
      : undefined;

    return this.reabastecimientoService.listar({
      estado: filtro,
      desde: this.fechaValida(desde),
      hasta: this.fechaValida(hasta),
      page: Number(page) || 1,
      limit: Number(limit) || 50,
    });
  }

  /** Acepta únicamente fechas en formato YYYY-MM-DD. */
  private fechaValida(valor?: string) {
    return valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : undefined;
  }

  @Get('sugerencias')
  sugerencias() {
    return this.reabastecimientoService.sugerencias();
  }

  @Get('resumen')
  resumen() {
    return this.reabastecimientoService.resumen();
  }

  @Post()
  crear(@Body() dto: CrearReabastecimientoDto, @Req() req: AuthRequest) {
    return this.reabastecimientoService.crear(dto, req.user?.id);
  }

  @Put(':id/estado')
  actualizarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarEstadoReabastecimientoDto,
    @Req() req: AuthRequest,
  ) {
    return this.reabastecimientoService.actualizarEstado(id, dto, req.user?.id);
  }
}
