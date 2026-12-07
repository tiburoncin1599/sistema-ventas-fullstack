import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Registro de páginas visitadas por los usuarios autenticados. Complementa la
 * tabla `auditoria` (acciones POST/PUT/PATCH/DELETE) para que el admin pueda
 * ver el recorrido completo: qué pantallas abrió cada usuario y a qué hora.
 */
export class CreateActividadUsuarios1717000000030
  implements MigrationInterface
{
  name = 'CreateActividadUsuarios1717000000030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "actividad_usuarios" (
        "id" SERIAL NOT NULL,
        "usuario_id" integer,
        "usuario_nombre" varchar(100),
        "usuario_rol" varchar(50),
        "ruta" varchar(300) NOT NULL,
        "titulo" varchar(200),
        "ip" varchar(45),
        "user_agent" varchar(500),
        "creado_en" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_actividad_usuarios" PRIMARY KEY ("id"),
        CONSTRAINT "FK_actividad_usuarios_usuario"
          FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_actividad_usuarios_usuario"
        ON "actividad_usuarios" ("usuario_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_actividad_usuarios_ruta"
        ON "actividad_usuarios" ("ruta")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_actividad_usuarios_creado"
        ON "actividad_usuarios" ("creado_en" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_actividad_usuarios_creado"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_actividad_usuarios_ruta"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_actividad_usuarios_usuario"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "actividad_usuarios"`);
  }
}
