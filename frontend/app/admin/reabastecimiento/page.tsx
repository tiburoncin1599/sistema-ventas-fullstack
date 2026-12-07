'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  PackagePlus,
  PackageSearch,
  Plus,
  RefreshCw,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { useValidacionFormulario } from '@/lib/hooks/use-validacion-formulario';
import {
  enteroMinimo,
  longitudMaxima,
  primero,
  requerido,
  type ErroresFormulario,
} from '@/lib/validacion';
import {
  AvisoErrorFormulario,
  CampoError,
  claseCampo,
} from '@/components/ui/CampoError';
import ToastNotificacion, {
  type ToastDatos,
} from '@/components/ui/ToastNotificacion';

type Prioridad = 'baja' | 'normal' | 'alta' | 'urgente';
type Estado = 'pendiente' | 'aprobado' | 'recibido' | 'cancelado';

interface Solicitud {
  id: number;
  producto_id: number;
  cantidad_solicitada: number;
  cantidad_recibida: number;
  prioridad: Prioridad;
  estado: Estado;
  motivo: string | null;
  notas: string | null;
  creado_en: string;
  recibido_en: string | null;
  producto?: { id: number; nombre: string; precio?: number } | null;
  proveedor?: { id: number; nombre: string } | null;
  solicitado_por?: { id: number; nombre: string } | null;
  atendido_por?: { id: number; nombre: string } | null;
}

interface Sugerencia {
  producto_id: number;
  nombre: string;
  codigo: string | null;
  precio: number | string;
  cantidad: number | string;
  cantidad_minima: number | string;
  faltante: number | string;
  cantidad_sugerida: number | string;
  solicitudes_abiertas: number | string;
  categoria: string | null;
}

interface Resumen {
  pendientes: number;
  aprobadas: number;
  urgentes: number;
  unidades_pendientes: number;
  recibidas_mes: number;
  unidades_recibidas_mes: number;
  productos_sin_stock: number;
  productos_stock_bajo: number;
}

interface Producto {
  id: number;
  nombre: string;
}

interface FormCrearReabastecimiento {
  producto_id: string;
  cantidad_solicitada: string;
  prioridad: Prioridad;
  motivo: string;
  notas: string;
}

interface FormRecibir {
  cantidad_recibida: string;
  notas: string;
}

/** Espejo de `CrearReabastecimientoDto`, con los valores del formulario como texto. */
function validarCrear(
  form: FormCrearReabastecimiento,
): ErroresFormulario<FormCrearReabastecimiento> {
  const errores: ErroresFormulario<FormCrearReabastecimiento> = {};

  const producto = primero(
    requerido(form.producto_id, 'Seleccioná un producto'),
    enteroMinimo(form.producto_id, 1, 'Seleccioná un producto válido'),
  );
  if (producto) errores.producto_id = producto;

  const cantidad = primero(
    requerido(form.cantidad_solicitada, 'Ingresá la cantidad'),
    enteroMinimo(
      form.cantidad_solicitada,
      1,
      'La cantidad debe ser un entero mayor a 0',
    ),
    Number(form.cantidad_solicitada) > 1_000_000
      ? 'La cantidad no puede superar 1.000.000'
      : undefined,
  );
  if (cantidad) errores.cantidad_solicitada = cantidad;

  const motivo = longitudMaxima(
    form.motivo,
    300,
    'El motivo no puede superar los 300 caracteres',
  );
  if (motivo) errores.motivo = motivo;

  const notas = longitudMaxima(
    form.notas,
    1000,
    'Las notas no pueden superar los 1000 caracteres',
  );
  if (notas) errores.notas = notas;

  return errores;
}

/** Espejo de `ActualizarEstadoReabastecimientoDto` para el ingreso de mercadería. */
function validarRecibir(form: FormRecibir): ErroresFormulario<FormRecibir> {
  const errores: ErroresFormulario<FormRecibir> = {};

  const cantidad = primero(
    requerido(form.cantidad_recibida, 'Ingresá la cantidad recibida'),
    enteroMinimo(
      form.cantidad_recibida,
      1,
      'La cantidad recibida debe ser un entero mayor a 0',
    ),
    Number(form.cantidad_recibida) > 1_000_000
      ? 'La cantidad no puede superar 1.000.000'
      : undefined,
  );
  if (cantidad) errores.cantidad_recibida = cantidad;

  const notas = longitudMaxima(
    form.notas,
    1000,
    'Las notas no pueden superar los 1000 caracteres',
  );
  if (notas) errores.notas = notas;

  return errores;
}

const RESUMEN_VACIO: Resumen = {
  pendientes: 0,
  aprobadas: 0,
  urgentes: 0,
  unidades_pendientes: 0,
  recibidas_mes: 0,
  unidades_recibidas_mes: 0,
  productos_sin_stock: 0,
  productos_stock_bajo: 0,
};

const PRIORIDADES: Record<
  Prioridad,
  { etiqueta: string; clases: string; orden: number }
> = {
  urgente: {
    etiqueta: 'Urgente',
    clases:
      'bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/30 dark:text-prolimal-red-200',
    orden: 0,
  },
  alta: {
    etiqueta: 'Alta',
    clases:
      'bg-prolimal-orange-100 text-prolimal-orange-800 dark:bg-prolimal-orange-900/30 dark:text-prolimal-orange-200',
    orden: 1,
  },
  normal: {
    etiqueta: 'Normal',
    clases:
      'bg-prolimal-sand-200 text-prolimal-sand-800 dark:bg-prolimal-ink-700 dark:text-prolimal-sand-100',
    orden: 2,
  },
  baja: {
    etiqueta: 'Baja',
    clases:
      'bg-prolimal-teal-100 text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200',
    orden: 3,
  },
};

const ESTADOS: Record<Estado, { etiqueta: string; clases: string }> = {
  pendiente: {
    etiqueta: 'Pendiente',
    clases:
      'bg-prolimal-sand-200 text-prolimal-sand-800 dark:bg-prolimal-ink-700 dark:text-prolimal-sand-100',
  },
  aprobado: {
    etiqueta: 'Aprobado',
    clases:
      'bg-prolimal-teal-100 text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200',
  },
  recibido: {
    etiqueta: 'Recibido',
    clases:
      'bg-prolimal-teal-100 text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200',
  },
  cancelado: {
    etiqueta: 'Cancelado',
    clases:
      'bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/30 dark:text-prolimal-red-200',
  },
};

const th =
  'whitespace-nowrap px-3 py-3 text-left text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 sm:px-4 dark:text-prolimal-ink-300';
const td =
  'px-3 py-4 align-top text-xs font-medium text-prolimal-ink-600 sm:px-4 sm:text-sm dark:text-prolimal-ink-200';

function numero(valor: unknown) {
  const n = Number(valor ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function fecha(valor?: string | null) {
  if (!valor) return '—';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return valor;
  return d.toLocaleString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export default function AdminReabastecimiento() {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [resumen, setResumen] = useState<Resumen>(RESUMEN_VACIO);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<'todos' | Estado>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [toast, setToast] = useState<ToastDatos | null>(null);
  const [accionando, setAccionando] = useState<number | null>(null);

  const [modalCrear, setModalCrear] = useState(false);
  const [form, setForm] = useState<FormCrearReabastecimiento>({
    producto_id: '',
    cantidad_solicitada: '1',
    prioridad: 'normal',
    motivo: '',
    notas: '',
  });
  const [guardando, setGuardando] = useState(false);

  const {
    errores: erroresCrear,
    tocados: tocadosCrear,
    enviado: enviadoCrear,
    errorGeneral: errorGeneralCrear,
    validarCampo: validarCampoCrear,
    validarTodo: validarTodoCrear,
    aplicarErroresBackend: aplicarErroresCrear,
    reiniciar: reiniciarCrear,
  } = useValidacionFormulario<FormCrearReabastecimiento>(validarCrear);

  const errorCrearDe = (campo: keyof FormCrearReabastecimiento) =>
    enviadoCrear || tocadosCrear[campo] ? erroresCrear[campo] : undefined;

  const actualizarCrear = <K extends keyof FormCrearReabastecimiento>(
    campo: K,
    valor: FormCrearReabastecimiento[K],
  ) => {
    const siguiente = { ...form, [campo]: valor };
    setForm(siguiente);
    validarCampoCrear(campo, siguiente);
  };

  const [recibir, setRecibir] = useState<Solicitud | null>(null);
  const [formRecibir, setFormRecibir] = useState<FormRecibir>({
    cantidad_recibida: '1',
    notas: '',
  });

  const {
    errores: erroresRecibir,
    tocados: tocadosRecibir,
    enviado: enviadoRecibir,
    errorGeneral: errorGeneralRecibir,
    validarCampo: validarCampoRecibir,
    validarTodo: validarTodoRecibir,
    aplicarErroresBackend: aplicarErroresRecibir,
    reiniciar: reiniciarRecibir,
  } = useValidacionFormulario<FormRecibir>(validarRecibir);

  const errorRecibirDe = (campo: keyof FormRecibir) =>
    enviadoRecibir || tocadosRecibir[campo] ? erroresRecibir[campo] : undefined;

  const actualizarRecibir = <K extends keyof FormRecibir>(
    campo: K,
    valor: FormRecibir[K],
  ) => {
    const siguiente = { ...formRecibir, [campo]: valor };
    setFormRecibir(siguiente);
    validarCampoRecibir(campo, siguiente);
  };

  const mostrarToast = (tipo: 'exito' | 'error', mensaje: string) => {
    setToast({ id: Date.now(), tipo, mensaje });
  };

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [lista, sugs, res, prods] = await Promise.all([
        api.get<{ data: Solicitud[] }>('/reabastecimiento', {
          params: {
            limit: 200,
            ...(desde ? { desde } : {}),
            ...(hasta ? { hasta } : {}),
          },
        }),
        api.get<Sugerencia[]>('/reabastecimiento/sugerencias'),
        api.get<Resumen>('/reabastecimiento/resumen'),
        api.get<Producto[]>('/productos', { params: { limit: 200 } }),
      ]);
      setSolicitudes(Array.isArray(lista.data?.data) ? lista.data.data : []);
      setSugerencias(Array.isArray(sugs.data) ? sugs.data : []);
      setResumen(res.data ?? RESUMEN_VACIO);
      setProductos(Array.isArray(prods.data) ? prods.data : []);
    } catch {
      setError(
        'No se pudo cargar el módulo de reabastecimiento. Verificá que el backend esté activo y que la migración esté aplicada.',
      );
    } finally {
      setCargando(false);
    }
  }, [desde, hasta]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return solicitudes
      .filter((s) => (estadoFiltro === 'todos' ? true : s.estado === estadoFiltro))
      .filter((s) => {
        if (!q) return true;
        return [
          s.producto?.nombre,
          s.solicitado_por?.nombre,
          s.motivo,
          s.notas,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (a.estado === 'pendiente' && b.estado !== 'pendiente') return -1;
        if (b.estado === 'pendiente' && a.estado !== 'pendiente') return 1;
        return (
          PRIORIDADES[a.prioridad].orden - PRIORIDADES[b.prioridad].orden ||
          new Date(b.creado_en).getTime() - new Date(a.creado_en).getTime()
        );
      });
  }, [solicitudes, estadoFiltro, busqueda]);

  const abrirCrear = (sugerencia?: Sugerencia) => {
    setForm({
      producto_id: sugerencia ? String(sugerencia.producto_id) : '',
      cantidad_solicitada: sugerencia
        ? String(Math.max(1, numero(sugerencia.cantidad_sugerida)))
        : '1',
      prioridad:
        sugerencia && numero(sugerencia.cantidad) <= 0 ? 'urgente' : 'normal',
      motivo: sugerencia ? 'Stock bajo en inventario' : '',
      notas: '',
    });
    reiniciarCrear();
    setModalCrear(true);
  };

  const crear = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (!validarTodoCrear(form)) return;
    const productoId = Number(form.producto_id);
    const cantidad = Number(form.cantidad_solicitada);
    setGuardando(true);
    try {
      await api.post('/reabastecimiento', {
        producto_id: productoId,
        cantidad_solicitada: cantidad,
        prioridad: form.prioridad,
        motivo: form.motivo.trim() || undefined,
        notas: form.notas.trim() || undefined,
      });
      setModalCrear(false);
      mostrarToast('exito', 'Solicitud de reabastecimiento creada.');
      await cargar();
    } catch (err: unknown) {
      aplicarErroresCrear(
        err,
        [
          'producto_id',
          'cantidad_solicitada',
          'prioridad',
          'motivo',
          'notas',
          '_general',
        ],
        {
          producto: 'producto_id',
          cantidad: 'cantidad_solicitada',
          prioridad: 'prioridad',
          motivo: 'motivo',
          notas: 'notas',
        },
        'No se pudo crear la solicitud. Revisá los datos e intentá de nuevo.',
      );
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (
    solicitud: Solicitud,
    estado: Estado,
  ) => {
    setAccionando(solicitud.id);
    try {
      await api.put(`/reabastecimiento/${solicitud.id}/estado`, { estado });
      const etiqueta = ESTADOS[estado].etiqueta.toLowerCase();
      mostrarToast('exito', `Solicitud #${solicitud.id} marcada como ${etiqueta}.`);
      await cargar();
    } catch {
      mostrarToast(
        'error',
        'No se pudo actualizar la solicitud. Intentá de nuevo.',
      );
    } finally {
      setAccionando(null);
    }
  };

  const abrirRecibir = (solicitud: Solicitud) => {
    setRecibir(solicitud);
    setFormRecibir({
      cantidad_recibida: String(solicitud.cantidad_solicitada),
      notas: solicitud.notas ?? '',
    });
    reiniciarRecibir();
  };

  const confirmarRecibir = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (!recibir || !validarTodoRecibir(formRecibir)) return;
    const cantidad = Number(formRecibir.cantidad_recibida);
    setGuardando(true);
    try {
      await api.put(`/reabastecimiento/${recibir.id}/estado`, {
        estado: 'recibido',
        cantidad_recibida: cantidad,
        notas: formRecibir.notas.trim() || undefined,
      });
      setRecibir(null);
      mostrarToast(
        'exito',
        `Ingresaron ${cantidad} unidades al inventario y al Kardex.`,
      );
      await cargar();
    } catch (err: unknown) {
      aplicarErroresRecibir(
        err,
        ['cantidad_recibida', 'notas', '_general'],
        {
          cantidad: 'cantidad_recibida',
          notas: 'notas',
        },
        'No se pudo registrar la recepción. Verificá la cantidad e intentá de nuevo.',
      );
    } finally {
      setGuardando(false);
    }
  };

  const kpis = [
    {
      etiqueta: 'Solicitudes pendientes',
      valor: resumen.pendientes,
      detalle: `${resumen.aprobadas} aprobadas`,
      Icono: Clock3,
      tono: 'sand',
    },
    {
      etiqueta: 'Urgentes',
      valor: resumen.urgentes,
      detalle: 'Requieren atención inmediata',
      Icono: AlertTriangle,
      tono: 'coral',
    },
    {
      etiqueta: 'Unidades por reponer',
      valor: resumen.unidades_pendientes,
      detalle: 'Suma de solicitudes abiertas',
      Icono: Truck,
      tono: 'teal',
    },
    {
      etiqueta: 'Recibidas este mes',
      valor: resumen.unidades_recibidas_mes,
      detalle: `${resumen.recibidas_mes} solicitudes completadas`,
      Icono: CheckCircle2,
      tono: 'teal',
    },
  ];

  return (
    <div className="pb-10">
      <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="prolimal-eyebrow">Operaciones · Almacén</p>
          <h2 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
            Reabastecimiento
          </h2>
          <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-prolimal-ink-500 dark:text-prolimal-ink-200">
            Solicitá reposición de los productos con stock bajo, priorizá las
            compras y registrá el ingreso real de unidades al inventario.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void cargar()}
            disabled={cargando}
            className="inline-flex items-center gap-2 rounded-full border border-prolimal-ink-900/10 bg-card px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-500 transition-colors hover:bg-prolimal-sand-100 disabled:opacity-60 dark:border-prolimal-sand-100/10 dark:bg-card-dark dark:text-prolimal-ink-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => abrirCrear()}
            className="inline-flex items-center gap-2 rounded-full bg-prolimal-teal-700 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-prolimal-ink-900 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva solicitud
          </button>
        </div>
      </section>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-[1.5rem] border border-prolimal-red-200 bg-prolimal-red-50 px-5 py-4 dark:border-prolimal-red-700/40 dark:bg-prolimal-red-900/20">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-prolimal-red-600 dark:text-prolimal-red-300" />
          <p className="text-sm font-medium text-prolimal-red-700 dark:text-prolimal-red-200">
            {error}
          </p>
        </div>
      )}

      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ etiqueta, valor, detalle, Icono, tono }) => {
          const clases = {
            sand: 'bg-prolimal-sand-100 text-prolimal-sand-800 dark:bg-prolimal-ink-800 dark:text-prolimal-sand-100',
            coral:
              'bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/30 dark:text-prolimal-red-300',
            teal: 'bg-prolimal-teal-100 text-prolimal-teal-700 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-300',
          }[tono];
          return (
            <div
              key={etiqueta}
              className="flex items-center gap-4 rounded-[1.5rem] border border-prolimal-ink-900/10 bg-card px-5 py-4 dark:border-prolimal-sand-100/10 dark:bg-card-dark"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${clases}`}
              >
                <Icono className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  {etiqueta}
                </p>
                <p className="mt-1 break-words text-xl font-extrabold tracking-[-0.03em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  {valor}
                </p>
                <p className="text-[10px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  {detalle}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {(resumen.productos_sin_stock > 0 || resumen.productos_stock_bajo > 0) && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-[1.5rem] border border-prolimal-orange-300/50 bg-prolimal-orange-50 px-5 py-4 dark:border-prolimal-orange-700/40 dark:bg-prolimal-orange-900/20">
          <PackageSearch className="h-5 w-5 shrink-0 text-prolimal-orange-700 dark:text-prolimal-orange-300" />
          <p className="flex-1 text-sm font-semibold text-prolimal-orange-800 dark:text-prolimal-orange-200">
            {resumen.productos_sin_stock} producto
            {resumen.productos_sin_stock === 1 ? '' : 's'} sin stock y{' '}
            {resumen.productos_stock_bajo} con stock bajo. Generá la reposición
            desde las sugerencias.
          </p>
          <Link
            href="/admin/inventario"
            className="rounded-full bg-prolimal-orange-700 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white dark:bg-prolimal-orange-300 dark:text-prolimal-orange-950"
          >
            Ver inventario
          </Link>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <section className="overflow-hidden rounded-[2rem] border border-prolimal-ink-900/10 bg-card shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                Historial
              </p>
              <h3 className="mt-1 text-lg font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                Solicitudes de reposición
              </h3>
            </div>
            <p className="text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-300">
              {filtradas.length} de {solicitudes.length}
            </p>
          </div>

          <div className="grid gap-3 border-t border-prolimal-ink-900/5 px-6 py-4 dark:border-prolimal-sand-100/10 sm:grid-cols-2">
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto, motivo o usuario"
              aria-label="Buscar solicitudes"
              className="prolimal-search-input w-full"
            />
            <select
              value={estadoFiltro}
              onChange={(e) =>
                setEstadoFiltro(e.target.value as 'todos' | Estado)
              }
              aria-label="Filtrar por estado"
              className="prolimal-input"
            >
              <option value="todos">Todos los estados</option>
              {(Object.keys(ESTADOS) as Estado[]).map((estado) => (
                <option key={estado} value={estado}>
                  {ESTADOS[estado].etiqueta}
                </option>
              ))}
            </select>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                Desde
              </span>
              <input
                type="date"
                value={desde}
                max={hasta || undefined}
                onChange={(e) => setDesde(e.target.value)}
                aria-label="Fecha desde"
                className="prolimal-input w-full"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                Hasta
              </span>
              <input
                type="date"
                value={hasta}
                min={desde || undefined}
                onChange={(e) => setHasta(e.target.value)}
                aria-label="Fecha hasta"
                className="prolimal-input w-full"
              />
            </label>
            {(desde || hasta) && (
              <button
                type="button"
                onClick={() => {
                  setDesde('');
                  setHasta('');
                }}
                className="w-fit rounded-full border border-prolimal-ink-900/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 transition-colors hover:bg-prolimal-sand-100 dark:border-prolimal-sand-100/10 dark:text-prolimal-ink-200 dark:hover:bg-prolimal-ink-800 sm:col-span-2"
              >
                Limpiar fechas
              </button>
            )}
          </div>

          <p className="mb-1 px-6 text-[11px] font-medium text-prolimal-ink-400 md:hidden dark:text-prolimal-ink-300">
            Deslizá para ver más columnas →
          </p>
          <div className="scrollbar-hide overflow-x-auto">
            <table
              className="w-full min-w-[760px]"
              aria-label="Solicitudes de reabastecimiento"
            >
              <thead>
                <tr className="border-b border-prolimal-ink-900/5 bg-prolimal-sand-50/60 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800/40">
                  <th className={th}>Producto</th>
                  <th className={th}>Cantidad</th>
                  <th className={th}>Prioridad</th>
                  <th className={th}>Estado</th>
                  <th className={th}>Fechas</th>
                  <th className={th}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {cargando && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-14 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300"
                    >
                      Cargando solicitudes...
                    </td>
                  </tr>
                )}
                {!cargando &&
                  filtradas.map((solicitud) => {
                    const prioridad = PRIORIDADES[solicitud.prioridad];
                    const estado = ESTADOS[solicitud.estado];
                    const abierta =
                      solicitud.estado === 'pendiente' ||
                      solicitud.estado === 'aprobado';
                    return (
                      <tr
                        key={solicitud.id}
                        className="border-b border-prolimal-ink-900/5 last:border-0 dark:border-prolimal-sand-100/5"
                      >
                        <td className={td}>
                          <p className="font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                            {solicitud.producto?.nombre || 'Producto'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                            #{solicitud.id}
                            {solicitud.motivo ? ` · ${solicitud.motivo}` : ''}
                          </p>
                          {solicitud.notas && (
                            <p className="mt-1 max-w-[16rem] break-words text-[11px] font-medium text-prolimal-ink-500 dark:text-prolimal-ink-300">
                              {solicitud.notas}
                            </p>
                          )}
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          <p className="font-extrabold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                            {solicitud.cantidad_solicitada} uds.
                          </p>
                          {solicitud.estado === 'recibido' && (
                            <p className="text-[11px] text-prolimal-teal-700 dark:text-prolimal-teal-300">
                              Recibidas {solicitud.cantidad_recibida}
                            </p>
                          )}
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${prioridad.clases}`}
                          >
                            {prioridad.etiqueta}
                          </span>
                        </td>
                        <td className={`${td} whitespace-nowrap`}>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${estado.clases}`}
                          >
                            {estado.etiqueta}
                          </span>
                        </td>
                        <td className={`${td} whitespace-nowrap text-[11px]`}>
                          <p>Creada {fecha(solicitud.creado_en)}</p>
                          {solicitud.recibido_en && (
                            <p className="text-prolimal-teal-700 dark:text-prolimal-teal-300">
                              Recibida {fecha(solicitud.recibido_en)}
                            </p>
                          )}
                          <p className="mt-0.5 text-[10px] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                            {solicitud.solicitado_por?.nombre
                              ? `Solicitó ${solicitud.solicitado_por.nombre}`
                              : 'Origen automático'}
                          </p>
                          {solicitud.atendido_por?.nombre && (
                            <p className="text-[10px] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                              Atendió {solicitud.atendido_por.nombre}
                            </p>
                          )}
                          {solicitud.proveedor?.nombre && (
                            <p className="text-[10px] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                              Proveedor: {solicitud.proveedor.nombre}
                            </p>
                          )}
                        </td>
                        <td className={td}>
                          {abierta ? (
                            <div className="flex flex-wrap gap-1.5">
                              {solicitud.estado === 'pendiente' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void cambiarEstado(solicitud, 'aprobado')
                                  }
                                  disabled={accionando === solicitud.id}
                                  className="rounded-full bg-prolimal-teal-700 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-white disabled:opacity-50 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900"
                                >
                                  Aprobar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => abrirRecibir(solicitud)}
                                disabled={accionando === solicitud.id}
                                className="rounded-full bg-prolimal-ink-900 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-white disabled:opacity-50 dark:bg-prolimal-sand-100 dark:text-prolimal-ink-900"
                              >
                                Recibir
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void cambiarEstado(solicitud, 'cancelado')
                                }
                                disabled={accionando === solicitud.id}
                                className="rounded-full border border-prolimal-red-300/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-prolimal-red-700 disabled:opacity-50 dark:border-prolimal-red-700/50 dark:text-prolimal-red-300"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Sin acciones
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                {!cargando && filtradas.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-14 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300"
                    >
                      No hay solicitudes que coincidan con los filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-5 shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-prolimal-orange-100 text-prolimal-orange-700 dark:bg-prolimal-orange-900/30 dark:text-prolimal-orange-300">
                <PackageSearch className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  Sugerencias de reposición
                </h3>
                <p className="text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Calculadas con el mínimo de cada producto
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {sugerencias.length === 0 && (
                <p className="rounded-xl bg-prolimal-sand-50 px-4 py-6 text-center text-sm font-medium text-prolimal-ink-400 dark:bg-prolimal-ink-800/60 dark:text-prolimal-ink-300">
                  No hay productos por debajo del mínimo.
                </p>
              )}
              {sugerencias.map((sugerencia) => (
                <div
                  key={sugerencia.producto_id}
                  className="rounded-xl border border-prolimal-ink-900/5 bg-prolimal-sand-50/70 p-3 dark:border-prolimal-sand-100/5 dark:bg-prolimal-ink-800/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                        {sugerencia.nombre}
                      </p>
                      <p className="mt-0.5 text-[10px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                        Stock {numero(sugerencia.cantidad)} · mínimo{' '}
                        {numero(sugerencia.cantidad_minima)} ·{' '}
                        {formatCurrency(numero(sugerencia.precio))}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] ${
                        numero(sugerencia.cantidad) <= 0
                          ? 'bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/30 dark:text-prolimal-red-200'
                          : 'bg-prolimal-orange-100 text-prolimal-orange-800 dark:bg-prolimal-orange-900/30 dark:text-prolimal-orange-200'
                      }`}
                    >
                      {numero(sugerencia.cantidad) <= 0
                        ? 'Sin stock'
                        : 'Stock bajo'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-[10px] font-medium text-prolimal-ink-500 dark:text-prolimal-ink-300">
                      Sugerido: {numero(sugerencia.cantidad_sugerida)} uds.
                      {numero(sugerencia.solicitudes_abiertas) > 0
                        ? ` · ${numero(sugerencia.solicitudes_abiertas)} abierta(s)`
                        : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() => abrirCrear(sugerencia)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-prolimal-teal-700 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.1em] text-white dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900"
                    >
                      <Plus className="h-3 w-3" />
                      Solicitar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-prolimal-ink-900 p-5 text-prolimal-sand-50 dark:border-prolimal-sand-100/10">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-teal-300">
              Cómo funciona
            </p>
            <ol className="mt-3 space-y-2 text-xs font-medium leading-relaxed text-prolimal-sand-100/80">
              <li>1. Se detecta stock bajo o un cliente pide el producto.</li>
              <li>2. Creás la solicitud con cantidad y prioridad.</li>
              <li>3. Al recibirla, las unidades entran al inventario y al Kardex.</li>
            </ol>
            <Link
              href="/admin/notificaciones"
              className="mt-4 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-prolimal-teal-300 hover:underline"
            >
              Ver productos buscados →
            </Link>
          </div>
        </aside>
      </div>

      {modalCrear && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-prolimal-ink-900/60 p-4 backdrop-blur-sm sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Nueva solicitud de reabastecimiento"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[1.75rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-2xl dark:border-prolimal-sand-100/10 dark:bg-card-dark"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-teal-700 dark:text-prolimal-teal-300">
                  Almacén
                </p>
                <h3 className="mt-1 text-xl font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  Nueva solicitud
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalCrear(false)}
                aria-label="Cerrar formulario"
                className="rounded-full p-2 text-prolimal-ink-400 hover:bg-prolimal-sand-100 dark:text-prolimal-ink-300 dark:hover:bg-prolimal-ink-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={crear} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="reab-producto"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:text-prolimal-ink-300"
                >
                  Producto
                </label>
                <select
                  id="reab-producto"
                  value={form.producto_id}
                  onChange={(e) => actualizarCrear('producto_id', e.target.value)}
                  aria-invalid={Boolean(errorCrearDe('producto_id'))}
                  aria-describedby={
                    errorCrearDe('producto_id') ? 'error-reab-producto' : undefined
                  }
                  className={claseCampo(
                    Boolean(errorCrearDe('producto_id')),
                    'prolimal-input w-full',
                  )}
                >
                  <option value="">Seleccioná un producto</option>
                  {productos.map((producto) => (
                    <option key={producto.id} value={producto.id}>
                      {producto.nombre}
                    </option>
                  ))}
                </select>
                <CampoError
                  id="error-reab-producto"
                  mensaje={errorCrearDe('producto_id')}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reab-cantidad"
                    className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:text-prolimal-ink-300"
                  >
                    Cantidad
                  </label>
                  <input
                    id="reab-cantidad"
                    type="number"
                    min={1}
                    step={1}
                    value={form.cantidad_solicitada}
                    onChange={(e) =>
                      actualizarCrear('cantidad_solicitada', e.target.value)
                    }
                    aria-invalid={Boolean(errorCrearDe('cantidad_solicitada'))}
                    aria-describedby={
                      errorCrearDe('cantidad_solicitada')
                        ? 'error-reab-cantidad'
                        : undefined
                    }
                    className={claseCampo(
                      Boolean(errorCrearDe('cantidad_solicitada')),
                      'prolimal-input w-full',
                    )}
                  />
                  <CampoError
                    id="error-reab-cantidad"
                    mensaje={errorCrearDe('cantidad_solicitada')}
                  />
                </div>
                <div>
                  <label
                    htmlFor="reab-prioridad"
                    className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:text-prolimal-ink-300"
                  >
                    Prioridad
                  </label>
                  <select
                    id="reab-prioridad"
                    value={form.prioridad}
                    onChange={(e) =>
                      actualizarCrear('prioridad', e.target.value as Prioridad)
                    }
                    aria-invalid={Boolean(errorCrearDe('prioridad'))}
                    className={claseCampo(
                      Boolean(errorCrearDe('prioridad')),
                      'prolimal-input w-full',
                    )}
                  >
                    {(Object.keys(PRIORIDADES) as Prioridad[]).map(
                      (prioridad) => (
                        <option key={prioridad} value={prioridad}>
                          {PRIORIDADES[prioridad].etiqueta}
                        </option>
                      ),
                    )}
                  </select>
                  <CampoError mensaje={errorCrearDe('prioridad')} />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reab-motivo"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:text-prolimal-ink-300"
                >
                  Motivo
                </label>
                <input
                  id="reab-motivo"
                  value={form.motivo}
                  onChange={(e) => actualizarCrear('motivo', e.target.value)}
                  placeholder="Ej. Stock bajo, pedido de cliente, reposición mensual"
                  aria-invalid={Boolean(errorCrearDe('motivo'))}
                  className={claseCampo(
                    Boolean(errorCrearDe('motivo')),
                    'prolimal-input w-full',
                  )}
                  maxLength={300}
                />
                <CampoError mensaje={errorCrearDe('motivo')} />
              </div>

              <div>
                <label
                  htmlFor="reab-notas"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:text-prolimal-ink-300"
                >
                  Notas para el almacén
                </label>
                <textarea
                  id="reab-notas"
                  value={form.notas}
                  onChange={(e) => actualizarCrear('notas', e.target.value)}
                  rows={3}
                  aria-invalid={Boolean(errorCrearDe('notas'))}
                  className={claseCampo(
                    Boolean(errorCrearDe('notas')),
                    'prolimal-input w-full resize-y',
                  )}
                  maxLength={1000}
                  placeholder="Proveedor, presentación, urgencia o cualquier detalle útil"
                />
                <CampoError mensaje={errorCrearDe('notas')} />
              </div>

              <AvisoErrorFormulario mensaje={errorGeneralCrear} />

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalCrear(false)}
                  className="rounded-full border border-prolimal-ink-900/10 px-5 py-2.5 text-xs font-bold text-prolimal-ink-600 dark:border-prolimal-sand-100/10 dark:text-prolimal-sand-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 rounded-full bg-prolimal-teal-700 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900"
                >
                  <PackagePlus className="h-4 w-4" />
                  {guardando ? 'Guardando...' : 'Crear solicitud'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {recibir && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-prolimal-ink-900/60 p-4 backdrop-blur-sm sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Registrar recepción de stock"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[1.75rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-2xl dark:border-prolimal-sand-100/10 dark:bg-card-dark"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-teal-700 dark:text-prolimal-teal-300">
                  Ingreso a inventario
                </p>
                <h3 className="mt-1 text-xl font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  Recibir mercadería
                </h3>
                <p className="mt-1 text-sm font-medium text-prolimal-ink-500 dark:text-prolimal-ink-300">
                  {recibir.producto?.nombre}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecibir(null)}
                aria-label="Cerrar recepción"
                className="rounded-full p-2 text-prolimal-ink-400 hover:bg-prolimal-sand-100 dark:text-prolimal-ink-300 dark:hover:bg-prolimal-ink-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={confirmarRecibir} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="recibir-cantidad"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:text-prolimal-ink-300"
                >
                  Unidades recibidas
                </label>
                <input
                  id="recibir-cantidad"
                  type="number"
                  min={1}
                  step={1}
                  value={formRecibir.cantidad_recibida}
                  onChange={(e) =>
                    actualizarRecibir('cantidad_recibida', e.target.value)
                  }
                  aria-invalid={Boolean(errorRecibirDe('cantidad_recibida'))}
                  aria-describedby={
                    errorRecibirDe('cantidad_recibida')
                      ? 'error-recibir-cantidad'
                      : undefined
                  }
                  className={claseCampo(
                    Boolean(errorRecibirDe('cantidad_recibida')),
                    'prolimal-input w-full',
                  )}
                />
                <CampoError
                  id="error-recibir-cantidad"
                  mensaje={errorRecibirDe('cantidad_recibida')}
                />
                <span className="mt-1 block text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Solicitadas: {recibir.cantidad_solicitada} unidades
                </span>
              </div>

              <div>
                <label
                  htmlFor="recibir-notas"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-prolimal-ink-500 dark:text-prolimal-ink-300"
                >
                  Notas
                </label>
                <textarea
                  id="recibir-notas"
                  value={formRecibir.notas}
                  onChange={(e) => actualizarRecibir('notas', e.target.value)}
                  rows={3}
                  maxLength={1000}
                  aria-invalid={Boolean(errorRecibirDe('notas'))}
                  className={claseCampo(
                    Boolean(errorRecibirDe('notas')),
                    'prolimal-input w-full resize-y',
                  )}
                  placeholder="Número de factura, proveedor o diferencia de cantidad"
                />
                <CampoError mensaje={errorRecibirDe('notas')} />
              </div>

              <AvisoErrorFormulario mensaje={errorGeneralRecibir} />

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRecibir(null)}
                  className="rounded-full border border-prolimal-ink-900/10 px-5 py-2.5 text-xs font-bold text-prolimal-ink-600 dark:border-prolimal-sand-100/10 dark:text-prolimal-sand-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 rounded-full bg-prolimal-ink-900 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50 dark:bg-prolimal-sand-100 dark:text-prolimal-ink-900"
                >
                  <Truck className="h-4 w-4" />
                  {guardando ? 'Registrando...' : 'Confirmar ingreso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!cargando && solicitudes.length === 0 && !error && (
        <p className="mt-4 flex items-center gap-2 text-xs font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
          <XCircle className="h-3.5 w-3.5" />
          Todavía no hay solicitudes. Usá las sugerencias o creá una nueva.
        </p>
      )}

      <ToastNotificacion toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
