import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { JwtSseGuard } from '../auth/jwt-sse.guard';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { JwtOpcionalGuard } from '../asistente/jwt-opcional.guard';
import { AuditModule } from '../audit/audit.module';
import { SolicitudProducto } from './solicitud-producto.entity';
import { SolicitudesProductoController } from './solicitudes-producto.controller';
import { SolicitudesProductoService } from './solicitudes-producto.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SolicitudProducto]),
    AuthModule,
    UsuariosModule,
    AuditModule,
  ],
  controllers: [SolicitudesProductoController],
  providers: [SolicitudesProductoService, JwtOpcionalGuard, JwtSseGuard],
  exports: [SolicitudesProductoService],
})
export class SolicitudesProductoModule {}
