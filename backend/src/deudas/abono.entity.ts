import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Deuda } from './deuda.entity';
import { Usuario } from '../usuarios/usuario.entity';

const decimal = () => ({
  from: (v?: string | null) => (v ? Number(v) : v),
  to: (v?: number | null) => v,
});

export const METODOS_ABONO = [
  'EFECTIVO',
  'QR',
  'TRANSFERENCIA',
  'TARJETA',
  'OTRO',
] as const;
export type MetodoAbono = (typeof METODOS_ABONO)[number];

/**
 * Registro individual de cada pago/abono aplicado a una deuda. Permite ver
 * cuánto se cobró por fecha, monto y método, en lugar de tener sólo el
 * acumulado de la deuda.
 */
@Entity('abonos')
export class Abono {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Deuda, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deuda_id' })
  deuda!: Deuda;

  @Column({ type: 'int' })
  deuda_id!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal() })
  monto!: number;

  @Column({ type: 'varchar', length: 30, default: 'EFECTIVO' })
  metodo_pago!: MetodoAbono;

  @Column({ type: 'varchar', length: 100, nullable: true })
  referencia!: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  notas!: string | null;

  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'registrado_por_id' })
  registrado_por?: Usuario | null;

  @Column({ type: 'int', nullable: true })
  registrado_por_id!: number | null;

  @CreateDateColumn({ name: 'creado_en' })
  creado_en!: Date;
}
