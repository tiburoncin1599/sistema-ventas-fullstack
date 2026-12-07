import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Producto } from '../productos/producto.entity';
import { Usuario } from '../usuarios/usuario.entity';

export type EstadoSolicitudProducto = 'pendiente' | 'atendido' | 'descartado';

/**
 * Pedido de un cliente para un producto sin stock. Alimenta el panel del
 * almacén y el asistente interno con los productos que la gente está buscando.
 */
@Entity('solicitudes_producto')
export class SolicitudProducto {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'producto_id' })
  producto!: Producto;

  @Column({ type: 'int' })
  producto_id!: number;

  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'usuario_id' })
  usuario?: Usuario | null;

  @Column({ type: 'int', nullable: true })
  usuario_id!: number | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  nombre_contacto!: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  telefono_contacto!: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  email_contacto!: string | null;

  @Column({ type: 'int', default: 1 })
  cantidad!: number;

  @Column({ type: 'varchar', length: 20, default: 'pendiente' })
  estado!: EstadoSolicitudProducto;

  @Column({ type: 'varchar', length: 500, nullable: true })
  notas!: string | null;

  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'atendido_por_id' })
  atendido_por?: Usuario | null;

  @Column({ type: 'int', nullable: true })
  atendido_por_id!: number | null;

  @Column({ type: 'timestamp', nullable: true })
  atendido_en!: Date | null;

  @CreateDateColumn({ name: 'creado_en' })
  creado_en!: Date;
}
