import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module';
import { InventarioModule } from '../inventario/inventario.module';
import { InventarioMovimientosModule } from '../inventario-movimientos/inventario-movimientos.module';
import { ReabastecimientoController } from './reabastecimiento.controller';
import { Reabastecimiento } from './reabastecimiento.entity';
import { ReabastecimientoService } from './reabastecimiento.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Reabastecimiento]),
    InventarioModule,
    InventarioMovimientosModule,
    AuditModule,
  ],
  controllers: [ReabastecimientoController],
  providers: [ReabastecimientoService],
  exports: [ReabastecimientoService],
})
export class ReabastecimientoModule {}
