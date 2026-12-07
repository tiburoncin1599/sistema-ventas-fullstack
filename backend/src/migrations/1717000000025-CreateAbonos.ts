import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Historial de abonos por deuda: cada pago guarda fecha, monto, método,
 * referencia y quién lo registró.
 */
export class CreateAbonos1717000000025 implements MigrationInterface {
  name = 'CreateAbonos1717000000025';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "abonos" (
        "id" SERIAL NOT NULL,
        "deuda_id" integer NOT NULL,
        "monto" numeric(10,2) NOT NULL,
        "metodo_pago" varchar(30) NOT NULL DEFAULT 'EFECTIVO',
        "referencia" varchar(100),
        "notas" varchar(300),
        "registrado_por_id" integer,
        "creado_en" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_abonos" PRIMARY KEY ("id"),
        CONSTRAINT "FK_abonos_deuda"
          FOREIGN KEY ("deuda_id") REFERENCES "deudas"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_abonos_usuario"
          FOREIGN KEY ("registrado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_abonos_deuda" ON "abonos" ("deuda_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_abonos_creado" ON "abonos" ("creado_en" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "abonos"`);
  }
}
