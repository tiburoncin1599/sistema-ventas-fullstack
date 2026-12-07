import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Coordenadas de la ubicación elegida en el mapa al crear/editar un cliente.
 * Se guardan junto al resto de sus datos para precargar el mapa y mostrarla
 * en los paneles de ventas y administración.
 */
export class AddCoordenadasUsuarios1717000000028 implements MigrationInterface {
  name = 'AddCoordenadasUsuarios1717000000028';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "latitud" DOUBLE PRECISION`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "longitud" DOUBLE PRECISION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN IF EXISTS "longitud"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN IF EXISTS "latitud"`);
  }
}
