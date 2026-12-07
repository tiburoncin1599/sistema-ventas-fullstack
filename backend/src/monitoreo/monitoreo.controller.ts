import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { MonitoreoService } from './monitoreo.service';
import { CrearVisitaDto } from './dto/crear-visita.dto';
import { FiltroMonitoreoDto } from './dto/filtro-monitoreo.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

interface UsuarioAutenticado {
  id: number;
  rol: string;
  nombre?: string;
}

@Controller('monitoreo')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MonitoreoController {
  constructor(private readonly monitoreoService: MonitoreoService) {}

  /**
   * Cualquier usuario autenticado registra la pantalla que abrió. El usuario,
   * la IP y el user-agent salen del token/request, nunca del cuerpo.
   */
  @Post('visitas')
  registrarVisita(
    @Body() body: CrearVisitaDto,
    @Req() req: Request,
  ) {
    const usuario = req.user as UsuarioAutenticado | undefined;
    return this.monitoreoService.registrarVisita(body, usuario, req);
  }

  @Get('resumen')
  @Roles('admin')
  resumen(@Query() filtros: FiltroMonitoreoDto) {
    return this.monitoreoService.obtenerResumen(filtros);
  }

  @Get('visitas')
  @Roles('admin')
  visitas(@Query() filtros: FiltroMonitoreoDto) {
    return this.monitoreoService.listarVisitas(filtros);
  }

  @Get('acciones')
  @Roles('admin')
  acciones(@Query() filtros: FiltroMonitoreoDto) {
    return this.monitoreoService.listarAcciones(filtros);
  }
}
