import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeudasController } from './deudas.controller';
import { DeudasService } from './deudas.service';
import { Deuda } from './deuda.entity';
import { Abono } from './abono.entity';
import { CuotaDeuda } from './cuota.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Deuda, Abono, CuotaDeuda])],
  controllers: [DeudasController],
  providers: [DeudasService],
})
export class DeudasModule {}
