import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { PromocionesService } from './promociones.service';
import { CrearPromocionDto } from './dto/crear-promocion.dto';
import { ActualizarPromocionDto } from './dto/actualizar-promocion.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

const EXTENSIONES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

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

  /**
   * Sube la imagen del banner y devuelve la URL pública. Se usa desde el
   * formulario de promociones antes de crear/editar (la promo aún no existe).
   */
  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @UseInterceptors(
    FileInterceptor('banner', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const destino = join(
            __dirname,
            '..',
            '..',
            'uploads',
            'promociones',
          );
          // El volumen de uploads existe, pero no siempre la subcarpeta.
          mkdirSync(destino, { recursive: true });
          cb(null, destino);
        },
        filename: (_req, file, cb) => {
          const name = `banner-${Date.now()}-${Math.round(
            Math.random() * 1e9,
          )}${EXTENSIONES[file.mimetype] || ''}`;
          cb(null, name);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!EXTENSIONES[file.mimetype]) {
          cb(
            new BadRequestException(
              'Solo se permiten imágenes JPG, PNG, WEBP o GIF',
            ),
            false,
          );
          return;
        }
        cb(null, true);
      },
    }),
  )
  subirBanner(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Archivo no recibido');
    return { banner_url: `/uploads/promociones/${file.filename}` };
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
