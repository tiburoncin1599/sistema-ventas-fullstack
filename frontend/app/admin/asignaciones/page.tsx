'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  RefreshCw,
  UserCheck,
  UserRound,
  Wallet,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

interface Asignacion {
  id: number;
  pedido_id: number;
  creado_en: string;
  asignado_por_id: number | null;
  asignado_por: string | null;
  vendedor_id: number | null;
  vendedor: string | null;
  total: number | null;
  estado: string | null;
  tipo_pago: string | null;
  cliente: string | null;
}

function aISO(fecha: Date) {
  return fecha.toISOString().slice(0, 10);
}

function fechaHora(valor: string) {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminAsignaciones() {
  const hoy = useMemo(() => new Date(), []);
  const [desde, setDesde] = useState(() => {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - 30);
    return aISO(fecha);
  });
  const [hasta, setHasta] = useState(() => aISO(hoy));
  const [asignaciones, setAsignaciones] = useState<Asignacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = async () => {
    setCargando(true);
    setError('');
    try {
      const res = await api.get('/reportes/asignaciones', {
        params: { fechaInicio: desde, fechaFin: hasta },
      });
      setAsignaciones(Array.isArray(res.data) ? (res.data as Asignacion[]) : []);
    } catch {
      setError('No se pudo cargar el historial de asignaciones.');
      setAsignaciones([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resumen = useMemo(() => {
    const vendedores = new Set(asignaciones.map((a) => a.vendedor_id));
    const monto = asignaciones.reduce(
      (total, a) => total + (Number(a.total) || 0),
      0,
    );
    return {
      total: asignaciones.length,
      vendedores: vendedores.size,
      monto,
    };
  }, [asignaciones]);

  return (
    <div className="pb-10">
      <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="prolimal-eyebrow">Operación comercial</p>
          <h2 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
            Asignación de pedidos
          </h2>
          <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-prolimal-ink-500 dark:text-prolimal-ink-200">
            Registro de qué vendedor recibió cada pedido, quién lo asignó y en
            qué momento.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
            Desde
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="prolimal-input mt-1 w-40"
            />
          </label>
          <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
            Hasta
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="prolimal-input mt-1 w-40"
            />
          </label>
          <button
            onClick={() => void cargar()}
            disabled={cargando}
            className="prolimal-btn-primary h-[46px] px-4 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </section>

      {error && (
        <p className="mb-4 rounded-xl border border-prolimal-red-200 bg-prolimal-red-50 px-4 py-3 text-sm font-medium text-prolimal-red-700 dark:border-prolimal-red-700/40 dark:bg-prolimal-red-900/20 dark:text-prolimal-red-300">
          {error}
        </p>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          { etiqueta: 'Asignaciones', valor: String(resumen.total), Icono: ClipboardList },
          { etiqueta: 'Vendedores alcanzados', valor: String(resumen.vendedores), Icono: UserCheck },
          { etiqueta: 'Monto asignado', valor: formatCurrency(resumen.monto), Icono: Wallet },
        ].map(({ etiqueta, valor, Icono }) => (
          <div
            key={etiqueta}
            className="rounded-2xl border border-prolimal-ink-900/10 bg-card p-5 dark:border-prolimal-sand-100/10 dark:bg-card-dark"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-prolimal-teal-100 text-prolimal-teal-700 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-300">
              <Icono className="h-4 w-4" />
            </span>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
              {etiqueta}
            </p>
            <p className="mt-1 text-2xl font-extrabold tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
              {valor}
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-[2rem] border border-prolimal-ink-900/10 bg-card dark:border-prolimal-sand-100/10 dark:bg-card-dark">
        {cargando ? (
          <p className="px-6 py-16 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
            Cargando asignaciones…
          </p>
        ) : asignaciones.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <UserRound className="mx-auto h-10 w-10 text-prolimal-ink-300 dark:text-prolimal-ink-500" />
            <p className="mt-4 text-sm font-semibold text-prolimal-ink-500 dark:text-prolimal-ink-200">
              No hay asignaciones registradas en este período.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-prolimal-sand-100/70 text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-400 dark:bg-prolimal-ink-800/70 dark:text-prolimal-ink-300">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Vendedor asignado</th>
                  <th className="px-4 py-3">Asignado por</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-prolimal-ink-900/5 text-sm dark:divide-prolimal-sand-100/10">
                {asignaciones.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                      {fechaHora(a.creado_en)}
                    </td>
                    <td className="px-4 py-3 font-bold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                      #{a.pedido_id}
                      {a.estado && (
                        <span className="ml-2 rounded-full bg-prolimal-sand-200 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-prolimal-ink-600 dark:bg-prolimal-ink-700 dark:text-prolimal-sand-200">
                          {a.estado}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-prolimal-ink-700 dark:text-prolimal-sand-100">
                      {a.cliente || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-prolimal-teal-700 dark:text-prolimal-teal-300">
                        {a.vendedor || `Usuario #${a.vendedor_id ?? '—'}`}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                      {a.asignado_por || 'Sistema'}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                      {formatCurrency(Number(a.total) || 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
