import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tabla de tokens de recuperación de contraseña. El token se guarda hasheado
 * (SHA-256 de 64 caracteres), por lo que nadie con acceso a la BD puede
 * rearmar el enlace enviado por correo.
 */
export class CreatePasswordResetTokens1717000000032
  implements MigrationInterface
{
  name = 'CreatePasswordResetTokens1717000000032';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
        "id" SERIAL NOT NULL,
        "usuario_id" INTEGER NOT NULL,
        "token_hash" VARCHAR(64) NOT NULL,
        "expires_at" TIMESTAMP NOT NULL,
        "usado_en" TIMESTAMP NULL,
        "creado_en" TIMESTAMP NOT NULL DEFAULT NOW(),
        "ip" VARCHAR(45) NULL,
        "user_agent" VARCHAR(500) NULL,
        CONSTRAINT "PK_password_reset_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "FK_password_reset_tokens_usuario"
          FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_password_reset_token_hash"
        ON "password_reset_tokens" ("token_hash")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_password_reset_tokens_usuario"
        ON "password_reset_tokens" ("usuario_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "password_reset_tokens"`);
  }
}
