import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Punto de entrega marcado en el mapa por el cliente durante el checkout.
 * Permite despachar con la ubicación exacta sin depender solo del texto.
 */
export class AddCoordenadasEntregaPedidos1717000000029 implements MigrationInterface {
  name = 'AddCoordenadasEntregaPedidos1717000000029';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "latitud_entrega" DOUBLE PRECISION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "longitud_entrega" DOUBLE PRECISION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "pedidos" DROP COLUMN IF EXISTS "longitud_entrega"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedidos" DROP COLUMN IF EXISTS "latitud_entrega"`,
    );
  }
}
