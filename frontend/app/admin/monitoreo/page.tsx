'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  ListChecks,
  MousePointerClick,
  RefreshCw,
  Route,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { esRol, etiquetaRol, normalizarRol } from '@/lib/roles';
import { mensajeGeneral } from '@/lib/validacion';

type Periodo = 'hoy' | '7d' | '30d' | 'todo';
type Vista = 'visitas' | 'acciones';
type RolFiltro = 'operativos' | 'todos' | 'ventas' | 'inventario' | 'admin';

interface UsuarioResumen {
  usuario_id: number | null;
  nombre: string;
  rol: string;
  visitas: number;
  acciones: number;
  ultima_actividad: string | null;
  ultima_ruta: string | null;
}

interface PaginaResumen {
  ruta: string;
  titulo: string | null;
  visitas: number;
  usuarios: number;
  ultima_visita: string | null;
}

interface AccionEntidad {
  entidad: string;
  accion: string;
  total: number;
}

interface Resumen {
  periodo: { desde: string | null; hasta: string | null };
  totales: {
    visitas: number;
    acciones: number;
    usuarios_activos: number;
    paginas_distintas: number;
  };
  usuarios: UsuarioResumen[];
  paginas: PaginaResumen[];
  porHora: Array<{ hora: number; visitas: number }>;
  accionesPorEntidad: AccionEntidad[];
}

interface Visita {
  id: number;
  usuario_id: number | null;
  usuario_nombre: string | null;
  usuario_rol: string | null;
  ruta: string;
  titulo: string | null;
  creado_en: string;
}

interface Accion {
  id: number;
  accion: string;
  entidad: string;
  entidad_id: number | null;
  usuario_id: number | null;
  usuario_nombre: string | null;
  usuario_rol: string | null;
  creado_en: string;
}

interface RespuestaPaginada<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

const LIMITE = 15;

const PERIODOS: Array<{ valor: Periodo; etiqueta: string }> = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: '7d', etiqueta: '7 días' },
  { valor: '30d', etiqueta: '30 días' },
  { valor: 'todo', etiqueta: 'Todo' },
];

const ROLES_FILTRO: Array<{ valor: RolFiltro; etiqueta: string }> = [
  { valor: 'operativos', etiqueta: 'Ventas e inventario' },
  { valor: 'ventas', etiqueta: 'Ventas' },
  { valor: 'inventario', etiqueta: 'Inventario' },
  { valor: 'admin', etiqueta: 'Admin' },
  { valor: 'todos', etiqueta: 'Todos' },
];

function fechaLocalISO(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function rangoDelPeriodo(periodo: Periodo): {
  desde?: string;
  hasta?: string;
} {
  if (periodo === 'todo') return {};
  const hoy = new Date();
  const hasta = fechaLocalISO(hoy);
  if (periodo === 'hoy') return { desde: hasta, hasta };
  const desde = new Date(hoy);
  desde.setDate(hoy.getDate() - (periodo === '7d' ? 6 : 29));
  return { desde: fechaLocalISO(desde), hasta };
}

function formatearFechaHora(valor: string | null): string {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleString('es-BO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function inicial(nombre: string): string {
  return nombre.trim().charAt(0).toUpperCase() || '?';
}

const TITULO_GENERICO = 'PROLIMAC SRL | Productos de limpieza';

/** Nombre legible de una pantalla cuando el título del documento es genérico. */
function nombrePantalla(titulo: string | null, ruta: string): string {
  if (titulo && titulo !== TITULO_GENERICO) return titulo;
  if (ruta === '/') return 'Inicio';
  const partes = ruta.split('/').filter(Boolean);
  const ultima = decodeURIComponent(partes[partes.length - 1] ?? '');
  const texto = ultima.replace(/[-_]/g, ' ').trim();
  if (!texto) return ruta;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function colorRol(rol: string | null): string {
  switch (normalizarRol(rol)) {
    case 'admin':
      return 'bg-prolimal-coral-100 text-prolimal-coral-700 dark:bg-prolimal-coral-900/25 dark:text-prolimal-coral-300';
    case 'ventas':
      return 'bg-prolimal-teal-100 text-prolimal-teal-700 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-300';
    case 'inventario':
      return 'bg-prolimal-sand-200 text-prolimal-sand-800 dark:bg-prolimal-sand-900/30 dark:text-prolimal-sand-200';
    default:
      return 'bg-prolimal-ink-100 text-prolimal-ink-700 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-200';
  }
}

function colorAccion(accion: string): string {
  switch (accion) {
    case 'crear':
      return 'bg-prolimal-teal-100 text-prolimal-teal-700 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-300';
    case 'eliminar':
      return 'bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/25 dark:text-prolimal-red-300';
    default:
      return 'bg-prolimal-sand-200 text-prolimal-sand-800 dark:bg-prolimal-sand-900/30 dark:text-prolimal-sand-200';
  }
}

function TablaVisitas({ visitas }: { visitas: Visita[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
            <th className="px-3 py-2">Usuario</th>
            <th className="px-3 py-2">Pantalla</th>
            <th className="px-3 py-2">Ruta</th>
            <th className="px-3 py-2 text-right">Hora</th>
          </tr>
        </thead>
        <tbody>
          {visitas.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                className="px-3 py-10 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300"
              >
                Sin visitas registradas en el período seleccionado.
              </td>
            </tr>
          ) : (
            visitas.map((visita) => (
              <tr
                key={visita.id}
                className="border-t border-prolimal-ink-900/5 dark:border-prolimal-sand-100/5"
              >
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-prolimal-teal-100 text-xs font-extrabold text-prolimal-teal-800 dark:bg-prolimal-teal-900/40 dark:text-prolimal-teal-200">
                      {inicial(visita.usuario_nombre || 'Usuario')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                        {visita.usuario_nombre || `Usuario #${visita.usuario_id ?? '—'}`}
                      </p>
                      <p className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                        {etiquetaRol(visita.usuario_rol)}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="max-w-[220px] px-3 py-3 font-semibold text-prolimal-ink-700 dark:text-prolimal-sand-100">
                  <span className="line-clamp-2">
                    {nombrePantalla(visita.titulo, visita.ruta)}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <span className="rounded-full bg-prolimal-sand-100 px-2 py-1 font-mono text-[10px] text-prolimal-ink-500 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-200">
                    {visita.ruta}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                  {formatearFechaHora(visita.creado_en)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function TablaAcciones({ acciones }: { acciones: Accion[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
            <th className="px-3 py-2">Usuario</th>
            <th className="px-3 py-2">Acción</th>
            <th className="px-3 py-2">Módulo</th>
            <th className="px-3 py-2 text-right">Hora</th>
          </tr>
        </thead>
        <tbody>
          {acciones.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                className="px-3 py-10 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300"
              >
                Sin acciones registradas en el período seleccionado.
              </td>
            </tr>
          ) : (
            acciones.map((accion) => (
              <tr
                key={accion.id}
                className="border-t border-prolimal-ink-900/5 dark:border-prolimal-sand-100/5"
              >
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-prolimal-sand-200 text-xs font-extrabold text-prolimal-sand-800 dark:bg-prolimal-sand-900/30 dark:text-prolimal-sand-200">
                      {inicial(accion.usuario_nombre || 'Usuario')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                        {accion.usuario_nombre || `Usuario #${accion.usuario_id ?? '—'}`}
                      </p>
                      <p className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                        {etiquetaRol(accion.usuario_rol)}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${colorAccion(accion.accion)}`}
                  >
                    {accion.accion}
                  </span>
                </td>
                <td className="px-3 py-3 font-semibold text-prolimal-ink-700 dark:text-prolimal-sand-100">
                  {accion.entidad}
                  {accion.entidad_id != null && (
                    <span className="ml-1 text-[10px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                      #{accion.entidad_id}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                  {formatearFechaHora(accion.creado_en)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function Paginador({
  pagina,
  totalPaginas,
  total,
  cargando,
  onCambio,
}: {
  pagina: number;
  totalPaginas: number;
  total: number;
  cargando: boolean;
  onCambio: (pagina: number) => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-prolimal-ink-900/5 pt-4 dark:border-prolimal-sand-100/5">
      <p className="text-xs font-semibold text-prolimal-ink-400 dark:text-prolimal-ink-300">
        Página {pagina} de {totalPaginas} · {total} registros
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onCambio(pagina - 1)}
          disabled={pagina <= 1 || cargando}
          className="inline-flex items-center gap-1 rounded-full border border-prolimal-ink-900/10 bg-card px-3 py-2 text-xs font-bold text-prolimal-ink-600 transition-colors hover:bg-prolimal-sand-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800 dark:text-prolimal-sand-100 dark:hover:bg-prolimal-ink-700"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>
        <button
          type="button"
          onClick={() => onCambio(pagina + 1)}
          disabled={pagina >= totalPaginas || cargando}
          className="inline-flex items-center gap-1 rounded-full border border-prolimal-ink-900/10 bg-card px-3 py-2 text-xs font-bold text-prolimal-ink-600 transition-colors hover:bg-prolimal-sand-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800 dark:text-prolimal-sand-100 dark:hover:bg-prolimal-ink-700"
        >
          Siguiente
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function MonitoreoPage() {
  const [rol, setRol] = useState<string | undefined>(undefined);
  const [rolListo, setRolListo] = useState(false);
  const [periodo, setPeriodo] = useState<Periodo>('7d');
  const [rolFiltro, setRolFiltro] = useState<RolFiltro>('operativos');
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [visitas, setVisitas] = useState<Visita[]>([]);
  const [acciones, setAcciones] = useState<Accion[]>([]);
  const [paginaVisitas, setPaginaVisitas] = useState(1);
  const [paginaAcciones, setPaginaAcciones] = useState(1);
  const [totalVisitas, setTotalVisitas] = useState(0);
  const [totalAcciones, setTotalAcciones] = useState(0);
  const [vista, setVista] = useState<Vista>('visitas');
  const [auto, setAuto] = useState(true);
  const [cargando, setCargando] = useState(true);
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('usuario');
      const usuario = raw
        ? (JSON.parse(raw) as { rol?: unknown })
        : null;
      setRol(usuario?.rol ? normalizarRol(usuario.rol) : undefined);
    } catch {
      setRol(undefined);
    } finally {
      setRolListo(true);
    }
  }, []);

  const esAdmin = esRol(rol, 'admin');
  const rango = useMemo(() => rangoDelPeriodo(periodo), [periodo]);
  const parametros = useMemo(
    () => ({
      ...rango,
      ...(rolFiltro !== 'todos' ? { rol: rolFiltro } : {}),
    }),
    [rango, rolFiltro],
  );

  const cargar = useCallback(
    async (silencioso = false) => {
      if (!esAdmin) return;
      if (!silencioso) setCargando(true);
      try {
        const [resumenRes, visitasRes, accionesRes] = await Promise.all([
          api.get<Resumen>('/monitoreo/resumen', { params: parametros }),
          api.get<RespuestaPaginada<Visita>>('/monitoreo/visitas', {
            params: { ...parametros, page: paginaVisitas, limit: LIMITE },
          }),
          api.get<RespuestaPaginada<Accion>>('/monitoreo/acciones', {
            params: { ...parametros, page: paginaAcciones, limit: LIMITE },
          }),
        ]);

        setResumen(resumenRes.data);
        setVisitas(visitasRes.data.data);
        setTotalVisitas(visitasRes.data.total);
        setAcciones(accionesRes.data.data);
        setTotalAcciones(accionesRes.data.total);
        setActualizadoEn(new Date());
        setError('');
      } catch (err) {
        if (!silencioso) {
          setError(
            mensajeGeneral(
              err,
              'No se pudo cargar el monitoreo de usuarios.',
            ),
          );
        }
      } finally {
        if (!silencioso) setCargando(false);
      }
    },
    [esAdmin, parametros, paginaVisitas, paginaAcciones],
  );

  useEffect(() => {
    if (esAdmin) void cargar();
  }, [esAdmin, cargar]);

  useEffect(() => {
    if (!auto || !esAdmin) return;
    const temporizador = window.setInterval(() => {
      void cargar(true);
    }, 30_000);
    return () => window.clearInterval(temporizador);
  }, [auto, esAdmin, cargar]);

  const totalPaginasVisitas = Math.max(1, Math.ceil(totalVisitas / LIMITE));
  const totalPaginasAcciones = Math.max(1, Math.ceil(totalAcciones / LIMITE));

  useEffect(() => {
    if (paginaVisitas > totalPaginasVisitas) {
      setPaginaVisitas(totalPaginasVisitas);
    }
  }, [paginaVisitas, totalPaginasVisitas]);

  useEffect(() => {
    if (paginaAcciones > totalPaginasAcciones) {
      setPaginaAcciones(totalPaginasAcciones);
    }
  }, [paginaAcciones, totalPaginasAcciones]);

  const cambiarPeriodo = (nuevo: Periodo) => {
    if (nuevo === periodo) return;
    setPeriodo(nuevo);
    setPaginaVisitas(1);
    setPaginaAcciones(1);
  };

  const cambiarRolFiltro = (nuevo: RolFiltro) => {
    if (nuevo === rolFiltro) return;
    setRolFiltro(nuevo);
    setPaginaVisitas(1);
    setPaginaAcciones(1);
  };

  const maxHora = resumen
    ? Math.max(...resumen.porHora.map((hora) => hora.visitas), 1)
    : 1;
  const maxPagina = resumen
    ? Math.max(...resumen.paginas.map((pagina) => pagina.visitas), 1)
    : 1;

  const tarjetas = resumen
    ? [
        {
          label: 'Visitas registradas',
          valor: String(resumen.totales.visitas),
          detalle: 'Pantallas abiertas',
          Icono: MousePointerClick,
          tono: 'teal',
        },
        {
          label: 'Usuarios activos',
          valor: String(resumen.totales.usuarios_activos),
          detalle: 'Con movimiento en el período',
          Icono: Users,
          tono: 'ink',
        },
        {
          label: 'Acciones realizadas',
          valor: String(resumen.totales.acciones),
          detalle: 'Altas, cambios y bajas',
          Icono: ListChecks,
          tono: 'coral',
        },
        {
          label: 'Páginas distintas',
          valor: String(resumen.totales.paginas_distintas),
          detalle: 'Rutas únicas visitadas',
          Icono: Eye,
          tono: 'sand',
        },
      ]
    : [];

  if (!rolListo) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-prolimal-teal-600" />
      </div>
    );
  }

  if (!esAdmin) {
    return (
      <section className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-10 text-center dark:border-prolimal-sand-100/10 dark:bg-card-dark">
        <ShieldCheck className="mx-auto h-10 w-10 text-prolimal-teal-600 dark:text-prolimal-teal-300" />
        <h2 className="prolimal-display mt-4 text-2xl text-prolimal-ink-900 dark:text-prolimal-sand-50">
          Acceso restringido
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
          El monitoreo de usuarios está disponible sólo para administradores.
        </p>
      </section>
    );
  }

  return (
    <div className="pb-10">
      <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="prolimal-eyebrow">Auditoría de uso</p>
          <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-prolimal-ink-500 dark:text-prolimal-ink-200">
            Seguí qué usuarios entran, qué pantallas abren y a qué horas. Las
            visitas se registran automáticamente cuando navegan por el sistema.
          </p>
          {actualizadoEn && (
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
              Actualizado {actualizadoEn.toLocaleTimeString('es-BO')}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void cargar()}
            disabled={cargando}
            className="inline-flex items-center gap-2 rounded-full border border-prolimal-ink-900/10 bg-card px-4 py-2 text-xs font-bold text-prolimal-ink-600 transition-colors hover:bg-prolimal-sand-100 disabled:opacity-50 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800 dark:text-prolimal-sand-100 dark:hover:bg-prolimal-ink-700"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => setAuto((valor) => !valor)}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
              auto
                ? 'border-prolimal-teal-500/30 bg-prolimal-teal-100 text-prolimal-teal-700 dark:border-prolimal-teal-500/20 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-300'
                : 'border-prolimal-ink-900/10 bg-card text-prolimal-ink-500 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-200'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${auto ? 'animate-pulse bg-prolimal-teal-500' : 'bg-prolimal-ink-300'}`}
            />
            {auto ? 'Tiempo real' : 'Pausado'}
          </button>
        </div>
      </section>

      <div className="mb-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-full border border-prolimal-ink-900/10 bg-card p-1 dark:border-prolimal-sand-100/10 dark:bg-card-dark">
          <span className="flex items-center gap-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
            <CalendarDays className="h-3.5 w-3.5" />
            Período
          </span>
          {PERIODOS.map((opcion) => (
            <button
              key={opcion.valor}
              type="button"
              onClick={() => cambiarPeriodo(opcion.valor)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                periodo === opcion.valor
                  ? 'bg-prolimal-teal-600 text-white'
                  : 'text-prolimal-ink-500 hover:bg-prolimal-sand-100 dark:text-prolimal-ink-200 dark:hover:bg-prolimal-ink-800'
              }`}
            >
              {opcion.etiqueta}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-full border border-prolimal-ink-900/10 bg-card p-1 dark:border-prolimal-sand-100/10 dark:bg-card-dark">
          <span className="flex items-center gap-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
            <Users className="h-3.5 w-3.5" />
            Usuarios
          </span>
          {ROLES_FILTRO.map((opcion) => (
            <button
              key={opcion.valor}
              type="button"
              onClick={() => cambiarRolFiltro(opcion.valor)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                rolFiltro === opcion.valor
                  ? 'bg-prolimal-ink-900 text-white dark:bg-prolimal-sand-100 dark:text-prolimal-ink-900'
                  : 'text-prolimal-ink-500 hover:bg-prolimal-sand-100 dark:text-prolimal-ink-200 dark:hover:bg-prolimal-ink-800'
              }`}
            >
              {opcion.etiqueta}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-[2rem] border border-prolimal-red-300/60 bg-prolimal-red-50 p-5 dark:border-prolimal-red-700/40 dark:bg-prolimal-red-900/20">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-prolimal-red-600 dark:text-prolimal-red-300" />
            <div>
              <p className="font-extrabold text-prolimal-red-800 dark:text-prolimal-red-100">
                No se pudo cargar el monitoreo
              </p>
              <p className="mt-1 text-sm font-medium text-prolimal-red-700/80 dark:text-prolimal-red-200/80">
                {error}
              </p>
            </div>
          </div>
        </div>
      )}

      {!resumen && cargando ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <RefreshCw className="h-6 w-6 animate-spin text-prolimal-teal-600" />
        </div>
      ) : resumen ? (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tarjetas.map(({ label, valor, detalle, Icono, tono }) => (
              <div
                key={label}
                className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                    tono === 'teal'
                      ? 'bg-prolimal-teal-100 text-prolimal-teal-700 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-300'
                      : tono === 'coral'
                        ? 'bg-prolimal-coral-100 text-prolimal-coral-700 dark:bg-prolimal-coral-900/25 dark:text-prolimal-coral-300'
                        : tono === 'sand'
                          ? 'bg-prolimal-sand-200 text-prolimal-sand-800 dark:bg-prolimal-sand-900/30 dark:text-prolimal-sand-200'
                          : 'bg-prolimal-ink-100 text-prolimal-ink-700 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-200'
                  }`}
                >
                  <Icono className="h-5 w-5" />
                </span>
                <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  {label}
                </p>
                <p className="mt-1 text-4xl font-extrabold tracking-[-0.05em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  {valor}
                </p>
                <p className="mt-1 text-xs font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  {detalle}
                </p>
              </div>
            ))}
          </div>

          <section className="mb-6 rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-[0_24px_60px_-50px_rgba(11,37,32,0.4)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="prolimal-eyebrow">Actividad por hora</p>
                <h2 className="prolimal-display mt-1 text-2xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  ¿A qué horas usan el sistema?
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-prolimal-sand-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-200">
                <Clock3 className="h-3.5 w-3.5" />
                Hora del servidor
              </span>
            </div>

            <div className="mt-6 flex items-end gap-1">
              {resumen.porHora.map(({ hora, visitas: total }) => (
                <div
                  key={hora}
                  className="group flex min-w-0 flex-1 flex-col items-center"
                  title={`${String(hora).padStart(2, '0')}:00 · ${total} visitas`}
                >
                  <div className="flex h-32 w-full items-end">
                    <div
                      className={`w-full rounded-t-md transition-colors ${
                        total > 0
                          ? 'bg-prolimal-teal-500/80 group-hover:bg-prolimal-teal-500'
                          : 'bg-prolimal-sand-200 dark:bg-prolimal-ink-700'
                      }`}
                      style={{
                        height: `${Math.max(3, (total / maxHora) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="mt-1 h-3 text-[8px] font-semibold text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    {hora % 3 === 0 ? String(hora).padStart(2, '0') : ''}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <div className="mb-6 grid gap-4 xl:grid-cols-2">
            <section className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-[0_24px_60px_-50px_rgba(11,37,32,0.4)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="prolimal-eyebrow">Páginas más visitadas</p>
                  <h2 className="prolimal-display mt-1 text-2xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                    Recorrido del sistema
                  </h2>
                </div>
                <Route className="h-5 w-5 text-prolimal-teal-600 dark:text-prolimal-teal-300" />
              </div>
              <div className="mt-4">
                {resumen.paginas.length === 0 ? (
                  <p className="py-10 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    Todavía no hay visitas registradas.
                  </p>
                ) : (
                  resumen.paginas.map((pagina) => (
                    <div key={pagina.ruta} className="py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={pagina.ruta}
                            className="block truncate text-sm font-bold text-prolimal-ink-800 transition-colors hover:text-prolimal-teal-700 dark:text-prolimal-sand-50 dark:hover:text-prolimal-teal-300"
                          >
                            {nombrePantalla(pagina.titulo, pagina.ruta)}
                          </Link>
                          <p className="truncate font-mono text-[10px] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                            {pagina.ruta}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                            {pagina.visitas}
                          </p>
                          <p className="text-[10px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                            {pagina.usuarios} usuario{pagina.usuarios === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-prolimal-sand-200 dark:bg-prolimal-ink-700">
                        <div
                          className="h-full rounded-full bg-prolimal-teal-500"
                          style={{
                            width: `${Math.max(4, (pagina.visitas / maxPagina) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-[0_24px_60px_-50px_rgba(11,37,32,0.4)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="prolimal-eyebrow">Acciones por módulo</p>
                  <h2 className="prolimal-display mt-1 text-2xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                    Qué se está modificando
                  </h2>
                </div>
                <ListChecks className="h-5 w-5 text-prolimal-coral-500" />
              </div>
              <div className="mt-4">
                {resumen.accionesPorEntidad.length === 0 ? (
                  <p className="py-10 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    Todavía no hay acciones registradas.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {resumen.accionesPorEntidad.map((accion) => (
                      <div
                        key={`${accion.entidad}-${accion.accion}`}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-prolimal-sand-50 px-3 py-2.5 dark:bg-prolimal-ink-800/60"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] ${colorAccion(accion.accion)}`}
                          >
                            {accion.accion}
                          </span>
                          <span className="truncate text-sm font-bold text-prolimal-ink-700 dark:text-prolimal-sand-100">
                            {accion.entidad}
                          </span>
                        </div>
                        <span className="shrink-0 text-sm font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                          {accion.total}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          <section className="mb-6 rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-[0_24px_60px_-50px_rgba(11,37,32,0.4)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="prolimal-eyebrow">Usuarios</p>
                <h2 className="prolimal-display mt-1 text-2xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  Movimiento por usuario
                </h2>
              </div>
              <Users className="h-5 w-5 text-prolimal-teal-600 dark:text-prolimal-teal-300" />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    <th className="px-3 py-2">Usuario</th>
                    <th className="px-3 py-2">Rol</th>
                    <th className="px-3 py-2 text-right">Visitas</th>
                    <th className="px-3 py-2 text-right">Acciones</th>
                    <th className="px-3 py-2">Última actividad</th>
                    <th className="px-3 py-2">Última pantalla</th>
                  </tr>
                </thead>
                <tbody>
                  {resumen.usuarios.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-10 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300"
                      >
                        Sin actividad en el período seleccionado.
                      </td>
                    </tr>
                  ) : (
                    resumen.usuarios.map((usuario) => (
                      <tr
                        key={usuario.usuario_id ?? 'sistema'}
                        className="border-t border-prolimal-ink-900/5 dark:border-prolimal-sand-100/5"
                      >
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-prolimal-teal-100 text-xs font-extrabold text-prolimal-teal-800 dark:bg-prolimal-teal-900/40 dark:text-prolimal-teal-200">
                              {inicial(usuario.nombre)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                                {usuario.nombre}
                              </p>
                              {usuario.usuario_id != null && (
                                <p className="text-[10px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                                  ID {usuario.usuario_id}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${colorRol(usuario.rol)}`}
                          >
                            {etiquetaRol(usuario.rol)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                          {usuario.visitas}
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                          {usuario.acciones}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                          {formatearFechaHora(usuario.ultima_actividad)}
                        </td>
                        <td className="max-w-[200px] px-3 py-3">
                          <span className="block truncate rounded-full bg-prolimal-sand-100 px-2 py-1 font-mono text-[10px] text-prolimal-ink-500 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-200">
                            {usuario.ultima_ruta || '—'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-[0_24px_60px_-50px_rgba(11,37,32,0.4)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-full border border-prolimal-ink-900/10 p-1 dark:border-prolimal-sand-100/10">
                <button
                  type="button"
                  onClick={() => setVista('visitas')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    vista === 'visitas'
                      ? 'bg-prolimal-teal-600 text-white'
                      : 'text-prolimal-ink-500 hover:bg-prolimal-sand-100 dark:text-prolimal-ink-200 dark:hover:bg-prolimal-ink-800'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Visitas ({totalVisitas})
                </button>
                <button
                  type="button"
                  onClick={() => setVista('acciones')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    vista === 'acciones'
                      ? 'bg-prolimal-teal-600 text-white'
                      : 'text-prolimal-ink-500 hover:bg-prolimal-sand-100 dark:text-prolimal-ink-200 dark:hover:bg-prolimal-ink-800'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  Acciones ({totalAcciones})
                </button>
              </div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                Movimientos más recientes
              </p>
            </div>

            <div className="mt-4">
              {vista === 'visitas' ? (
                <>
                  <TablaVisitas visitas={visitas} />
                  <Paginador
                    pagina={paginaVisitas}
                    totalPaginas={totalPaginasVisitas}
                    total={totalVisitas}
                    cargando={cargando}
                    onCambio={setPaginaVisitas}
                  />
                </>
              ) : (
                <>
                  <TablaAcciones acciones={acciones} />
                  <Paginador
                    pagina={paginaAcciones}
                    totalPaginas={totalPaginasAcciones}
                    total={totalAcciones}
                    cargando={cargando}
                    onCambio={setPaginaAcciones}
                  />
                </>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
