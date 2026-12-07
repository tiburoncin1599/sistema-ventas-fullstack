import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Distrito o zona del cliente, elegido por el vendedor al registrarlo.
 * Alimenta el mapa de ventas y de clientes del panel administrador.
 */
export class AddDistritoUsuarios1717000000027 implements MigrationInterface {
  name = 'AddDistritoUsuarios1717000000027';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "distrito" varchar(100)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_usuarios_distrito" ON "usuarios" ("distrito")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_usuarios_distrito"`);
    await queryRunner.query(
      `ALTER TABLE "usuarios" DROP COLUMN IF EXISTS "distrito"`,
    );
  }
}
