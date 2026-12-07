import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActividadUsuario } from './actividad-usuario.entity';
import { Audit } from '../audit/audit.entity';
import { MonitoreoService } from './monitoreo.service';
import { MonitoreoController } from './monitoreo.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ActividadUsuario, Audit])],
  controllers: [MonitoreoController],
  providers: [MonitoreoService],
  exports: [MonitoreoService],
})
export class MonitoreoModule {}
