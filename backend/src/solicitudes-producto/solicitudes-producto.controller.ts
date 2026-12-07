import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { interval, map, merge, Observable } from 'rxjs';
import {
  JwtOpcionalGuard,
  type SolicitudConUsuario,
} from '../asistente/jwt-opcional.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { JwtSseGuard } from '../auth/jwt-sse.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  ActualizarSolicitudProductoDto,
  ESTADOS_SOLICITUD_PRODUCTO,
} from './dto/actualizar-solicitud-producto.dto';
import { CrearSolicitudProductoDto } from './dto/crear-solicitud-producto.dto';
import type { EstadoSolicitudProducto } from './solicitud-producto.entity';
import { SolicitudesProductoService } from './solicitudes-producto.service';

@Controller('solicitudes-producto')
export class SolicitudesProductoController {
  constructor(
    private readonly solicitudesService: SolicitudesProductoService,
  ) {}

  /** Público: cualquier visitante puede avisar que busca un producto agotado. */
  @Post()
  @UseGuards(JwtOpcionalGuard)
  crear(
    @Body() dto: CrearSolicitudProductoDto,
    @Req() req: SolicitudConUsuario,
  ) {
    return this.solicitudesService.crear(dto, req.user?.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'inventario')
  listar(
    @Query('estado') estado?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const filtro = ESTADOS_SOLICITUD_PRODUCTO.includes(
      estado as EstadoSolicitudProducto,
    )
      ? (estado as EstadoSolicitudProducto)
      : undefined;
    return this.solicitudesService.listar({
      estado: filtro,
      page: Number(page) || 1,
      limit: Number(limit) || 50,
    });
  }

  @Get('resumen')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'inventario')
  resumen() {
    return this.solicitudesService.resumen();
  }

  /**
   * Stream en vivo para el chat interno (admin/inventario). Cada aviso de un
   * cliente se emite como evento `solicitud_producto`; los heartbeats evitan
   * que proxies intermedios corten la conexión.
   */
  @Sse('eventos')
  @UseGuards(JwtSseGuard)
  @Roles('admin', 'inventario')
  eventos(): Observable<MessageEvent> {
    return merge(
      interval(20000).pipe(map(() => ({ type: 'heartbeat' }) as MessageEvent)),
      this.solicitudesService.eventos.pipe(
        map((evento) => ({ type: evento.tipo, data: evento.data }) as MessageEvent),
      ),
    );
  }

  @Put(':id/estado')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'inventario')
  actualizarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarSolicitudProductoDto,
    @Req() req: Request,
  ) {
    const user = req.user as { id: number };
    return this.solicitudesService.actualizarEstado(id, dto, user?.id);
  }
}
