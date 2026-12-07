import {
  Controller,
  Get,
  Put,
  Post,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { join } from 'path';
import { ConfiguracionService } from './configuracion.service';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

const EXTENSIONES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

@Controller('configuracion')
export class ConfiguracionController {
  constructor(private readonly configService: ConfiguracionService) {}

  @Get()
  obtener() {
    return this.configService.obtener();
  }

  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  actualizar(@Body() body: ActualizarConfiguracionDto) {
    return this.configService.actualizar(body);
  }

  /** Sube la imagen del QR propio del negocio (reemplaza al QR sandbox). */
  @Post('qr')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @UseInterceptors(
    FileInterceptor('qr', {
      storage: diskStorage({
        destination: join(__dirname, '..', '..', 'uploads', 'configuracion'),
        filename: (_req, file, cb) => {
          const name = `qr-${Date.now()}-${Math.round(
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
  async subirQr(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Archivo no recibido');
    const url = `/uploads/configuracion/${file.filename}`;
    await this.configService.actualizar({ qr_bancario_url: url });
    return { qr_bancario_url: url };
  }
}
