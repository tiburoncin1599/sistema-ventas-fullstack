import { Exclude } from 'class-transformer';
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from 'typeorm';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 100 })
  nombre!: string;

  @Column({ unique: true, length: 150 })
  email!: string;

  @Column({ nullable: true })
  google_id?: string;

  @Column({ name: 'password_hash', nullable: false })
  @Exclude()
  password_hash!: string;

  @Column({ default: 'cliente' })
  rol!: string;

  @Column({ nullable: true })
  telefono?: string;

  @Column({ nullable: true })
  carnet?: string;

  @Column({ nullable: true })
  ubicacion?: string;

  /** Distrito o zona declarada por el vendedor al registrar al cliente. */
  @Column({ nullable: true, length: 100 })
  distrito?: string;

  /** Coordenadas guardadas al marcar la ubicación de entrega en el mapa. */
  @Column({ type: 'double precision', nullable: true })
  latitud?: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitud?: number | null;

  @Column({ default: true })
  activo!: boolean;

  @CreateDateColumn({ name: 'creado_en' })
  creado_en!: Date;
}
