'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  CalendarDays,
  MapPin,
  Phone,
  RefreshCw,
  Store,
  UserRound,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ZonaMapa } from '@/components/admin/MapaDistritos';

const MapaDistritos = dynamic(
  () => import('@/components/admin/MapaDistritos'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[420px] items-center justify-center rounded-[1.6rem] border border-prolimal-ink-900/10 bg-prolimal-sand-100 text-sm font-medium text-prolimal-ink-400 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-300">
        Cargando mapa…
      </div>
    ),
  },
);

interface VentaDistrito {
  distrito: string;
  total_pedidos: number;
  clientes: number;
  total_vendido: number;
}

interface ClienteDistrito {
  id: number;
  nombre: string;
  email: string;
  telefono: string | null;
  ubicacion: string | null;
  vendedor: string | null;
  latitud: number | null;
  longitud: number | null;
  pedidos_semana: number;
  pedidos_mes: number;
  pedidos_totales: number;
  total_gastado: number;
  ultima_compra: string | null;
}

interface ZonaClientes {
  distrito: string;
  total_clientes: number;
  pedidos_semana: number;
  pedidos_mes: number;
  total_gastado: number;
  vendedores: string[];
  clientes: ClienteDistrito[];
}

function aISO(fecha: Date) {
  return fecha.toISOString().slice(0, 10);
}

function fechaCorta(valor: string | null) {
  if (!valor) return 'Sin pedidos';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Sin pedidos';
  return fecha.toLocaleDateString('es-BO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminMapaClientes() {
  const hoy = useMemo(() => new Date(), []);
  const [desde, setDesde] = useState(() => {
    const fecha = new Date();
    fecha.setDate(1);
    return aISO(fecha);
  });
  const [hasta, setHasta] = useState(() => aISO(hoy));
  const [ventas, setVentas] = useState<VentaDistrito[]>([]);
  const [zonas, setZonas] = useState<ZonaClientes[]>([]);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = async () => {
    setCargando(true);
    setError('');
    try {
      const [resVentas, resZonas] = await Promise.all([
        api.get('/reportes/ventas-por-distrito', {
          params: { fechaInicio: desde, fechaFin: hasta },
        }),
        api.get('/reportes/clientes-por-distrito'),
      ]);
      const listaVentas = Array.isArray(resVentas.data)
        ? (resVentas.data as VentaDistrito[])
        : [];
      const listaZonas = Array.isArray(resZonas.data)
        ? (resZonas.data as ZonaClientes[])
        : [];
      setVentas(listaVentas);
      setZonas(listaZonas);
      const primero =
        listaVentas[0]?.distrito ??
        listaZonas[0]?.distrito ??
        null;
      setSeleccionado((actual) =>
        actual && [...listaVentas, ...listaZonas].some((z) => z.distrito === actual)
          ? actual
          : primero,
      );
    } catch {
      setError('No se pudieron cargar los distritos. Verificá la conexión.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zonasMapa = useMemo<ZonaMapa[]>(() => {
    const mapa = new Map<string, ZonaMapa>();
    for (const venta of ventas) {
      mapa.set(venta.distrito, {
        distrito: venta.distrito,
        total_pedidos: Number(venta.total_pedidos) || 0,
        total_vendido: Number(venta.total_vendido) || 0,
        clientes: Number(venta.clientes) || 0,
      });
    }
    for (const zona of zonas) {
      const actual = mapa.get(zona.distrito);
      if (actual) {
        actual.clientes = Math.max(actual.clientes, zona.total_clientes);
      } else {
        mapa.set(zona.distrito, {
          distrito: zona.distrito,
          total_pedidos: zona.pedidos_mes,
          total_vendido: zona.total_gastado,
          clientes: zona.total_clientes,
        });
      }
    }
    return Array.from(mapa.values()).sort(
      (a, b) => b.total_vendido - a.total_vendido,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ventas, zonas]);

  const zonaSeleccionada = useMemo(
    () => zonas.find((zona) => zona.distrito === seleccionado) ?? null,
    [zonas, seleccionado],
  );

  const totales = useMemo(
    () =>
      zonasMapa.reduce(
        (acc, zona) => ({
          ventas: acc.ventas + zona.total_vendido,
          pedidos: acc.pedidos + zona.total_pedidos,
          clientes: acc.clientes + zona.clientes,
        }),
        { ventas: 0, pedidos: 0, clientes: 0 },
      ),
    [zonasMapa],
  );

  return (
    <div className="pb-10">
      <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="prolimal-eyebrow">Geografía comercial</p>
          <h2 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
            Clientes por distrito
          </h2>
          <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-prolimal-ink-500 dark:text-prolimal-ink-200">
            Mapa de ventas por zona y detalle de cada cliente registrado por los
            vendedores, con pedidos de la semana y del mes.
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

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { etiqueta: 'Zonas con movimiento', valor: String(zonasMapa.length), Icono: MapPin },
          { etiqueta: 'Clientes registrados', valor: String(totales.clientes), Icono: Users },
          { etiqueta: 'Pedidos del período', valor: String(totales.pedidos), Icono: Store },
          { etiqueta: 'Ventas del período', valor: formatCurrency(totales.ventas), Icono: CalendarDays },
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

      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-4 dark:border-prolimal-sand-100/10 dark:bg-card-dark">
            <MapaDistritos
              zonas={zonasMapa}
              seleccionado={seleccionado}
              onSelect={setSeleccionado}
            />
            <p className="mt-3 px-1 text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
              El tamaño del círculo representa el monto vendido en la zona.
              Hacé clic en una zona para ver sus clientes.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {zonasMapa.length === 0 ? (
              <p className="sm:col-span-2 rounded-2xl border border-prolimal-ink-900/10 bg-card px-5 py-10 text-center text-sm font-medium text-prolimal-ink-400 dark:border-prolimal-sand-100/10 dark:bg-card-dark dark:text-prolimal-ink-300">
                Todavía no hay ventas ni clientes con distrito asignado.
              </p>
            ) : (
              zonasMapa.map((zona) => {
                const activo = seleccionado === zona.distrito;
                return (
                  <button
                    key={zona.distrito}
                    onClick={() => setSeleccionado(zona.distrito)}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      activo
                        ? 'border-prolimal-teal-500 bg-prolimal-teal-50 dark:border-prolimal-teal-400/60 dark:bg-prolimal-teal-900/20'
                        : 'border-prolimal-ink-900/10 bg-card hover:border-prolimal-teal-500/40 dark:border-prolimal-sand-100/10 dark:bg-card-dark'
                    }`}
                  >
                    <p className="truncate text-sm font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                      {zona.distrito}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-prolimal-ink-500 dark:text-prolimal-ink-200">
                      {formatCurrency(zona.total_vendido)} · {zona.total_pedidos} pedidos
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                      {zona.clientes} cliente{zona.clientes === 1 ? '' : 's'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-5 dark:border-prolimal-sand-100/10 dark:bg-card-dark">
          {!zonaSeleccionada ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
              <Users className="h-10 w-10 text-prolimal-ink-300 dark:text-prolimal-ink-500" />
              <p className="mt-4 text-sm font-semibold text-prolimal-ink-500 dark:text-prolimal-ink-200">
                {seleccionado
                  ? 'Ese distrito no tiene clientes registrados todavía.'
                  : 'Seleccioná una zona del mapa para ver el detalle.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="prolimal-eyebrow">Distrito</p>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                    {zonaSeleccionada.distrito}
                  </h3>
                </div>
                <span className="rounded-full bg-prolimal-teal-100 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200">
                  {zonaSeleccionada.total_clientes} clientes
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-prolimal-sand-100/80 p-3 dark:bg-prolimal-ink-800/60">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    Pedidos semana
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                    {zonaSeleccionada.pedidos_semana}
                  </p>
                </div>
                <div className="rounded-xl bg-prolimal-sand-100/80 p-3 dark:bg-prolimal-ink-800/60">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    Pedidos mes
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                    {zonaSeleccionada.pedidos_mes}
                  </p>
                </div>
              </div>

              {zonaSeleccionada.vendedores.length > 0 && (
                <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                  <UserRound className="h-3.5 w-3.5" />
                  Vendedores:{' '}
                  <span className="font-bold">
                    {zonaSeleccionada.vendedores.join(', ')}
                  </span>
                </p>
              )}

              <div className="mt-4 max-h-[520px] space-y-3 overflow-y-auto pr-1">
                {zonaSeleccionada.clientes.map((cliente) => (
                  <article
                    key={cliente.id}
                    className="rounded-2xl border border-prolimal-ink-900/10 p-4 dark:border-prolimal-sand-100/10"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                          {cliente.nombre}
                        </p>
                        <p className="truncate text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                          {cliente.email}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-prolimal-coral-100 px-2.5 py-1 text-[10px] font-bold text-prolimal-coral-700 dark:bg-prolimal-coral-900/25 dark:text-prolimal-coral-300">
                        {formatCurrency(cliente.total_gastado)}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                      {cliente.telefono && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {cliente.telefono}
                        </span>
                      )}
                      {cliente.ubicacion && (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{cliente.ubicacion}</span>
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.08em]">
                      <span className="rounded-full bg-prolimal-teal-100 px-2 py-0.5 text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200">
                        {cliente.pedidos_semana} esta semana
                      </span>
                      <span className="rounded-full bg-prolimal-sand-200 px-2 py-0.5 text-prolimal-ink-600 dark:bg-prolimal-ink-800 dark:text-prolimal-sand-200">
                        {cliente.pedidos_mes} este mes
                      </span>
                    </div>

                    <p className="mt-2 text-[10px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                      {cliente.vendedor
                        ? `Registrado por ${cliente.vendedor}`
                        : 'Sin vendedor asociado'}
                      {' · '}
                      Última compra: {fechaCorta(cliente.ultima_compra)}
                    </p>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
