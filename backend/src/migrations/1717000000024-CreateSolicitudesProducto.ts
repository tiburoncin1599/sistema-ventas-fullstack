import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Avisos de clientes que buscan un producto agotado. Se muestran al admin y
 * al almacén, y alimentan al asistente interno.
 */
export class CreateSolicitudesProducto1717000000024
  implements MigrationInterface
{
  name = 'CreateSolicitudesProducto1717000000024';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "solicitudes_producto" (
        "id" SERIAL NOT NULL,
        "producto_id" integer NOT NULL,
        "usuario_id" integer,
        "nombre_contacto" varchar(150),
        "telefono_contacto" varchar(40),
        "email_contacto" varchar(150),
        "cantidad" integer NOT NULL DEFAULT 1,
        "estado" varchar(20) NOT NULL DEFAULT 'pendiente',
        "notas" varchar(500),
        "atendido_por_id" integer,
        "atendido_en" TIMESTAMP,
        "creado_en" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_solicitudes_producto" PRIMARY KEY ("id"),
        CONSTRAINT "FK_solicitudes_producto_producto"
          FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_solicitudes_producto_usuario"
          FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_solicitudes_producto_atendido"
          FOREIGN KEY ("atendido_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_solicitudes_producto_estado"
        ON "solicitudes_producto" ("estado")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_solicitudes_producto_producto"
        ON "solicitudes_producto" ("producto_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_solicitudes_producto_creado"
        ON "solicitudes_producto" ("creado_en" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "solicitudes_producto"`);
  }
}
