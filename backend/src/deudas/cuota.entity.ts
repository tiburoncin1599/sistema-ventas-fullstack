import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Deuda } from './deuda.entity';

const decimal = () => ({
  from: (v?: string | null) => (v ? Number(v) : v),
  to: (v?: number | null) => v,
});

/**
 * Cuota del plan de pagos de una deuda a crédito. Cada cuota determina el
 * monto que vence en una fecha concreta; los abonos se aplican de la cuota
 * más antigua a la más nueva.
 */
@Entity('cuotas_deuda')
export class CuotaDeuda {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Deuda, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deuda_id' })
  deuda!: Deuda;

  @Column({ type: 'int' })
  deuda_id!: number;

  /** Orden cronológico dentro del plan (1 = primera cuota). */
  @Column({ type: 'int' })
  numero!: number;

  /** Fecha en que vence la cuota (formato YYYY-MM-DD). */
  @Column({ type: 'date' })
  fecha_vencimiento!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimal() })
  monto!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: decimal(),
  })
  monto_pagado!: number;

  @CreateDateColumn()
  creado_en!: Date;
}
