import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Una visita a una pantalla del sistema. Se registra desde el frontend con el
 * usuario del JWT; el `ip` y el `user_agent` los completa el backend.
 */
@Entity('actividad_usuarios')
export class ActividadUsuario {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'int', nullable: true })
  usuario_id!: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  usuario_nombre!: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  usuario_rol!: string | null;

  @Index()
  @Column({ type: 'varchar', length: 300 })
  ruta!: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  titulo!: string | null;

  @Column({ type: 'varchar', length: 45, nullable: true })
  ip!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  user_agent!: string | null;

  @Index()
  @CreateDateColumn()
  creado_en!: Date;
}
