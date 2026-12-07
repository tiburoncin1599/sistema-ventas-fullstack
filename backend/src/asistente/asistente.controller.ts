import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ConsultarAsistenteDto } from './dto/consultar-asistente.dto';
import {
  JwtOpcionalGuard,
  type SolicitudConUsuario,
} from './jwt-opcional.guard';
import { AsistenteInternoService } from './asistente-interno.service';
import { AsistenteService, type RespuestaAsistente } from './asistente.service';

@ApiTags('Asistente')
@Controller('asistente')
export class AsistenteController {
  constructor(
    private readonly asistenteService: AsistenteService,
    private readonly asistenteInternoService: AsistenteInternoService,
  ) {}

  @Post('consultar')
  @UseGuards(JwtOpcionalGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Consulta al asistente virtual PROLIMAC SRL',
    description:
      'Público para guía de primer pedido, catálogo, reglas y contacto. Con JWT válido consulta únicamente los pedidos propios.',
  })
  @ApiOkResponse({ description: 'Respuesta del asistente.' })
  consultar(
    @Body() dto: ConsultarAsistenteDto,
    @Req() req: SolicitudConUsuario,
  ): Promise<RespuestaAsistente> {
    return this.asistenteService.consultar(dto.mensaje, req.user);
  }

  @Post('interno/consultar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'inventario')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Asistente interno de stock, ventas y cobranza',
    description:
      'Sólo admin e inventario. Responde con datos operativos del sistema: stock bajo, reabastecimiento, ventas, deudas, ranking y avisos de clientes.',
  })
  consultarInterno(
    @Body() dto: ConsultarAsistenteDto,
  ): Promise<RespuestaAsistente> {
    return this.asistenteInternoService.consultar(dto.mensaje);
  }
}
