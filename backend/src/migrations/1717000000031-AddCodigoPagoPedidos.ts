import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Agrega el código de pago aleatorio (alfanumérico) que identifica el cobro
 * por QR de cada pedido. Los pedidos existentes reciben un código generado
 * en la misma migración para que ningún pedido quede sin QR.
 */
export class AddCodigoPagoPedidos1717000000031 implements MigrationInterface {
  name = 'AddCodigoPagoPedidos1717000000031';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "pedidos"
      ADD COLUMN IF NOT EXISTS "codigo_pago" VARCHAR(20) NULL
    `);

    // Código retroactivo: 8 caracteres aleatorios en dos grupos de 4.
    await queryRunner.query(`
      UPDATE "pedidos"
      SET "codigo_pago" = 'PRM-'
        || SUBSTRING(UPPER(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text || "id"::text)), 1, 4)
        || '-'
        || SUBSTRING(UPPER(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text || "id"::text)), 5, 4)
      WHERE "codigo_pago" IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_pedidos_codigo_pago"
      ON "pedidos" ("codigo_pago")
      WHERE "codigo_pago" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "UQ_pedidos_codigo_pago"
    `);
    await queryRunner.query(`
      ALTER TABLE "pedidos" DROP COLUMN IF EXISTS "codigo_pago"
    `);
  }
}
