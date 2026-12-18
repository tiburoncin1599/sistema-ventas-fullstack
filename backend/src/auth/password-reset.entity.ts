import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity';

/**
 * Token de un solo uso para recuperar contraseña.
 *
 * Solo se guarda el hash SHA-256 del token; el valor en claro viaja únicamente
 * en el correo electrónico. Válido para todos los roles porque todos comparten
 * la tabla `usuarios` y un email único.
 */
@Entity('password_reset_tokens')
export class PasswordResetToken {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario?: Usuario;

  @Column()
  usuario_id!: number;

  @Column({ name: 'token_hash', length: 64 })
  token_hash!: string;

  @Column({ name: 'expires_at', type: 'timestamp' })
  expires_at!: Date;

  @Column({ name: 'usado_en', type: 'timestamp', nullable: true })
  usado_en?: Date | null;

  @CreateDateColumn({ name: 'creado_en' })
  creado_en!: Date;

  @Column({ type: 'varchar', length: 45, nullable: true })
  ip?: string | null;

  @Column({ type: 'varchar', name: 'user_agent', length: 500, nullable: true })
  user_agent?: string | null;
}
