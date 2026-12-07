import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Módulo de reabastecimiento: solicitudes de reposición por producto con
 * prioridad, estado, proveedor y trazabilidad de quién la creó/atendió.
 */
export class CreateReabastecimientos1717000000023
  implements MigrationInterface
{
  name = 'CreateReabastecimientos1717000000023';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reabastecimientos" (
        "id" SERIAL NOT NULL,
        "producto_id" integer NOT NULL,
        "cantidad_solicitada" integer NOT NULL,
        "cantidad_recibida" integer NOT NULL DEFAULT 0,
        "prioridad" varchar(20) NOT NULL DEFAULT 'normal',
        "estado" varchar(20) NOT NULL DEFAULT 'pendiente',
        "motivo" varchar(300),
        "notas" text,
        "proveedor_id" integer,
        "solicitado_por_id" integer,
        "atendido_por_id" integer,
        "recibido_en" TIMESTAMP,
        "creado_en" TIMESTAMP NOT NULL DEFAULT now(),
        "actualizado_en" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reabastecimientos" PRIMARY KEY ("id"),
        CONSTRAINT "FK_reabastecimientos_producto"
          FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_reabastecimientos_proveedor"
          FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_reabastecimientos_solicitado"
          FOREIGN KEY ("solicitado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_reabastecimientos_atendido"
          FOREIGN KEY ("atendido_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_reabastecimientos_estado"
        ON "reabastecimientos" ("estado")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_reabastecimientos_producto"
        ON "reabastecimientos" ("producto_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_reabastecimientos_creado"
        ON "reabastecimientos" ("creado_en" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "reabastecimientos"`);
  }
}
