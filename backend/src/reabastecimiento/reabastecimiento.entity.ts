import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Producto } from '../productos/producto.entity';
import { Proveedor } from '../proveedores/proveedor.entity';
import { Usuario } from '../usuarios/usuario.entity';

export type PrioridadReabastecimiento = 'baja' | 'normal' | 'alta' | 'urgente';
export type EstadoReabastecimiento =
  | 'pendiente'
  | 'aprobado'
  | 'recibido'
  | 'cancelado';

/**
 * Solicitud de reposición de stock. Se genera desde una alerta de inventario
 * o manualmente, y al marcarse como recibida suma unidades al Kardex.
 */
@Entity('reabastecimientos')
export class Reabastecimiento {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'producto_id' })
  producto!: Producto;

  @Column({ type: 'int' })
  producto_id!: number;

  @Column({ type: 'int' })
  cantidad_solicitada!: number;

  @Column({ type: 'int', default: 0 })
  cantidad_recibida!: number;

  @Column({ type: 'varchar', length: 20, default: 'normal' })
  prioridad!: PrioridadReabastecimiento;

  @Column({ type: 'varchar', length: 20, default: 'pendiente' })
  estado!: EstadoReabastecimiento;

  @Column({ type: 'varchar', length: 300, nullable: true })
  motivo!: string | null;

  @Column({ type: 'text', nullable: true })
  notas!: string | null;

  @ManyToOne(() => Proveedor, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'proveedor_id' })
  proveedor?: Proveedor | null;

  @Column({ type: 'int', nullable: true })
  proveedor_id!: number | null;

  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'solicitado_por_id' })
  solicitado_por?: Usuario | null;

  @Column({ type: 'int', nullable: true })
  solicitado_por_id!: number | null;

  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'atendido_por_id' })
  atendido_por?: Usuario | null;

  @Column({ type: 'int', nullable: true })
  atendido_por_id!: number | null;

  @Column({ type: 'timestamp', nullable: true })
  recibido_en!: Date | null;

  @CreateDateColumn({ name: 'creado_en' })
  creado_en!: Date;

  @UpdateDateColumn({ name: 'actualizado_en' })
  actualizado_en!: Date;
}
