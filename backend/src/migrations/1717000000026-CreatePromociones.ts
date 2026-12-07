import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Promociones con vigencia para producto o categoría, con banner opcional.
 */
export class CreatePromociones1717000000026 implements MigrationInterface {
  name = 'CreatePromociones1717000000026';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "promociones" (
        "id" SERIAL NOT NULL,
        "nombre" varchar(150) NOT NULL,
        "descripcion" varchar(300),
        "alcance" varchar(20) NOT NULL DEFAULT 'PRODUCTO',
        "producto_id" integer,
        "categoria_id" integer,
        "descuento_porcentaje" numeric(5,2) NOT NULL,
        "fecha_inicio" TIMESTAMP NOT NULL,
        "fecha_fin" TIMESTAMP NOT NULL,
        "activo" boolean NOT NULL DEFAULT true,
        "banner_url" varchar(500),
        "banner_texto" varchar(200),
        "creado_en" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_promociones" PRIMARY KEY ("id"),
        CONSTRAINT "FK_promociones_producto"
          FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_promociones_categoria"
          FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_promociones_vigencia"
        ON "promociones" ("activo", "fecha_inicio", "fecha_fin")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "promociones"`);
  }
}
