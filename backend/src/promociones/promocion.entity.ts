import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Producto } from '../productos/producto.entity';
import { Categoria } from '../categorias/categoria.entity';

const decimal = () => ({
  from: (v?: string | null) => (v === null || v === undefined ? 0 : Number(v)),
  to: (v?: number | null) => v ?? 0,
});

export const ALCANCES_PROMOCION = ['PRODUCTO', 'CATEGORIA'] as const;
export type AlcancePromocion = (typeof ALCANCES_PROMOCION)[number];

/**
 * Descuento porcentual con vigencia. Aplica a un producto puntual o a toda
 * una categoría. El pedido recalcula el precio desde la promoción activa.
 */
@Entity('promociones')
export class Promocion {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  descripcion!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'PRODUCTO' })
  alcance!: AlcancePromocion;

  @Column({ type: 'int', nullable: true })
  producto_id!: number | null;

  @ManyToOne(() => Producto, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'producto_id' })
  producto?: Producto | null;

  @Column({ type: 'int', nullable: true })
  categoria_id!: number | null;

  @ManyToOne(() => Categoria, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'categoria_id' })
  categoria?: Categoria | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, transformer: decimal() })
  descuento_porcentaje!: number;

  @Column({ type: 'timestamp' })
  fecha_inicio!: Date;

  @Column({ type: 'timestamp' })
  fecha_fin!: Date;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @Column({ type: 'varchar', length: 500, nullable: true })
  banner_url!: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  banner_texto!: string | null;

  @CreateDateColumn({ name: 'creado_en' })
  creado_en!: Date;
}
