import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plan de pagos de una deuda a crédito: cada cuota define fecha de
 * vencimiento y monto. Los abonos se aplican de la cuota más antigua a la
 * más nueva.
 */
export class CreateCuotasDeuda1717000000027 implements MigrationInterface {
  name = 'CreateCuotasDeuda1717000000027';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "cuotas_deuda" (
        "id" SERIAL NOT NULL,
        "deuda_id" integer NOT NULL,
        "numero" integer NOT NULL,
        "fecha_vencimiento" date NOT NULL,
        "monto" numeric(10,2) NOT NULL,
        "monto_pagado" numeric(10,2) NOT NULL DEFAULT 0,
        "creado_en" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cuotas_deuda" PRIMARY KEY ("id"),
        CONSTRAINT "FK_cuotas_deuda_deuda"
          FOREIGN KEY ("deuda_id") REFERENCES "deudas"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_cuotas_deuda_deuda"
        ON "cuotas_deuda" ("deuda_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_cuotas_deuda_vencimiento"
        ON "cuotas_deuda" ("fecha_vencimiento")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "cuotas_deuda"`);
  }
}
