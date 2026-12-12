'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { api, API_URL } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { Promocion } from '@/lib/promociones';
import { useValidacionFormulario } from '@/lib/hooks/use-validacion-formulario';
import {
  enteroMinimo,
  longitudMaxima,
  numero,
  numeroMinimo,
  primero,
  requerido,
  type ErroresFormulario,
} from '@/lib/validacion';
import {
  AvisoErrorFormulario,
  CampoError,
  claseCampo,
} from '@/components/ui/CampoError';

interface ProductoOpcion {
  id: number;
  nombre: string;
  precio: number;
}

interface CategoriaOpcion {
  id: number;
  nombre: string;
}

interface FormPromocion {
  nombre: string;
  descripcion: string;
  alcance: 'PRODUCTO' | 'CATEGORIA';
  producto_id: string;
  categoria_id: string;
  descuento_porcentaje: string;
  fecha_inicio: string;
  fecha_fin: string;
  activo: boolean;
  banner_texto: string;
  banner_url: string;
}

function paraInputFecha(valor?: string) {
  const fecha = valor ? new Date(valor) : new Date();
  if (Number.isNaN(fecha.getTime())) return '';
  const desplazada = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
  return desplazada.toISOString().slice(0, 16);
}

/** Quita comillas y espacios que suelen venir al copiar una ruta o URL. */
function limpiarUrlBanner(valor: string) {
  return valor.trim().replace(/^["']+|["']+$/g, '');
}

/** Solo http(s) o rutas internas servidas por el backend. */
function urlBannerValida(valor: string) {
  const url = limpiarUrlBanner(valor);
  return !url || /^https?:\/\//i.test(url) || url.startsWith('/uploads/');
}

function srcBanner(valor: string) {
  const url = limpiarUrlBanner(valor);
  if (!url) return '';
  return /^https?:\/\//i.test(url) ? url : `${API_URL}${url}`;
}

function formInicial(): FormPromocion {
  const inicio = new Date();
  const fin = new Date();
  fin.setDate(fin.getDate() + 7);
  return {
    nombre: '',
    descripcion: '',
    alcance: 'PRODUCTO',
    producto_id: '',
    categoria_id: '',
    descuento_porcentaje: '10',
    fecha_inicio: paraInputFecha(inicio.toISOString()),
    fecha_fin: paraInputFecha(fin.toISOString()),
    activo: true,
    banner_texto: '',
    banner_url: '',
  };
}

/** Espejo de `CrearPromocionDto`, adaptado a los valores de texto del formulario. */
function validarPromocion(form: FormPromocion): ErroresFormulario<FormPromocion> {
  const errores: ErroresFormulario<FormPromocion> = {};

  const nombre = primero(
    requerido(form.nombre, 'Ingresá un nombre para la promoción'),
    longitudMaxima(form.nombre, 150, 'El nombre no puede superar los 150 caracteres'),
  );
  if (nombre) errores.nombre = nombre;

  const descripcion = longitudMaxima(
    form.descripcion,
    300,
    'La descripción no puede superar los 300 caracteres',
  );
  if (descripcion) errores.descripcion = descripcion;

  if (form.alcance === 'PRODUCTO') {
    const producto = primero(
      requerido(form.producto_id, 'Seleccioná el producto al que aplica el descuento'),
      enteroMinimo(form.producto_id, 1, 'Seleccioná un producto válido'),
    );
    if (producto) errores.producto_id = producto;
  } else {
    const categoria = primero(
      requerido(form.categoria_id, 'Seleccioná la categoría a la que aplica el descuento'),
      enteroMinimo(form.categoria_id, 1, 'Seleccioná una categoría válida'),
    );
    if (categoria) errores.categoria_id = categoria;
  }

  const descuento = primero(
    requerido(form.descuento_porcentaje, 'Ingresá el descuento'),
    numero(form.descuento_porcentaje, 'El descuento debe ser un número'),
    numeroMinimo(form.descuento_porcentaje, 0.01, 'El descuento debe ser mayor a 0'),
  );
  if (descuento) errores.descuento_porcentaje = descuento;
  else if (Number(form.descuento_porcentaje) > 100) {
    errores.descuento_porcentaje = 'El descuento no puede superar el 100%';
  }

  if (!form.fecha_inicio) errores.fecha_inicio = 'Definí el inicio de la vigencia';
  if (!form.fecha_fin) errores.fecha_fin = 'Definí el fin de la vigencia';
  if (
    form.fecha_inicio &&
    form.fecha_fin &&
    new Date(form.fecha_fin) < new Date(form.fecha_inicio)
  ) {
    errores.fecha_fin = 'La fecha de fin no puede ser anterior al inicio';
  }

  const bannerTexto = longitudMaxima(
    form.banner_texto,
    200,
    'El texto del banner no puede superar los 200 caracteres',
  );
  if (bannerTexto) errores.banner_texto = bannerTexto;

  const bannerUrl = longitudMaxima(
    limpiarUrlBanner(form.banner_url),
    500,
    'La URL no puede superar los 500 caracteres',
  );
  if (bannerUrl) errores.banner_url = bannerUrl;
  else if (!urlBannerValida(form.banner_url)) {
    errores.banner_url =
      'Subí la imagen desde tu equipo o usá una URL http(s) o /uploads/…';
  }

  return errores;
}

function estadoPromocion(promo: Promocion) {
  if (!promo.activo) return { texto: 'Inactiva', clase: 'bg-prolimal-ink-100 text-prolimal-ink-600 dark:bg-prolimal-ink-800 dark:text-prolimal-sand-200' };
  const ahora = Date.now();
  const inicio = new Date(promo.fecha_inicio).getTime();
  const fin = new Date(promo.fecha_fin).getTime();
  if (inicio > ahora) return { texto: 'Programada', clase: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200' };
  if (fin < ahora) return { texto: 'Vencida', clase: 'bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/25 dark:text-prolimal-red-300' };
  return { texto: 'Vigente', clase: 'bg-prolimal-teal-100 text-prolimal-teal-800 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200' };
}

function fecha(valor: string) {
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

export default function AdminPromociones() {
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  const [productos, setProductos] = useState<ProductoOpcion[]>([]);
  const [categorias, setCategorias] = useState<CategoriaOpcion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [form, setForm] = useState<FormPromocion>(formInicial);
  const [guardando, setGuardando] = useState(false);
  const [subiendoBanner, setSubiendoBanner] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [eliminandoId, setEliminandoId] = useState<number | null>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);

  const {
    errores,
    tocados,
    enviado,
    errorGeneral,
    validarCampo,
    validarTodo,
    aplicarErroresBackend,
    reiniciar,
  } = useValidacionFormulario<FormPromocion>(validarPromocion);

  const errorDe = (campo: keyof FormPromocion) =>
    enviado || tocados[campo] ? errores[campo] : undefined;

  const cargar = async () => {
    setCargando(true);
    setError('');
    try {
      const [promos, prods, cats] = await Promise.all([
        api.get<Promocion[]>('/promociones'),
        api.get<ProductoOpcion[]>('/productos/admin'),
        api.get<CategoriaOpcion[]>('/categorias', { params: { limit: 100 } }),
      ]);
      setPromociones(Array.isArray(promos.data) ? promos.data : []);
      setProductos(Array.isArray(prods.data) ? prods.data : []);
      setCategorias(Array.isArray(cats.data) ? cats.data : []);
    } catch {
      setError('No se pudieron cargar las promociones.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargar();
  }, []);

  const resumen = useMemo(() => {
    const vigentes = promociones.filter((p) => estadoPromocion(p).texto === 'Vigente').length;
    return {
      total: promociones.length,
      vigentes,
      descuentoMaximo: promociones.reduce(
        (max, p) => Math.max(max, Number(p.descuento_porcentaje) || 0),
        0,
      ),
    };
  }, [promociones]);

  const abrirCrear = () => {
    setEditandoId(null);
    setForm(formInicial());
    reiniciar();
    setErrorBanner('');
    if (bannerFileRef.current) bannerFileRef.current.value = '';
    setModalAbierto(true);
  };

  const abrirEditar = (promo: Promocion) => {
    setEditandoId(promo.id);
    setForm({
      nombre: promo.nombre,
      descripcion: promo.descripcion || '',
      alcance: promo.alcance,
      producto_id: promo.producto_id ? String(promo.producto_id) : '',
      categoria_id: promo.categoria_id ? String(promo.categoria_id) : '',
      descuento_porcentaje: String(promo.descuento_porcentaje),
      fecha_inicio: paraInputFecha(promo.fecha_inicio),
      fecha_fin: paraInputFecha(promo.fecha_fin),
      activo: promo.activo,
      banner_texto: promo.banner_texto || '',
      banner_url: promo.banner_url || '',
    });
    reiniciar();
    setErrorBanner('');
    if (bannerFileRef.current) bannerFileRef.current.value = '';
    setModalAbierto(true);
  };

  const subirBanner = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorBanner('El archivo debe ser una imagen JPG, PNG, WEBP o GIF.');
      return;
    }
    const fd = new FormData();
    fd.append('banner', file);
    setSubiendoBanner(true);
    setErrorBanner('');
    try {
      const { data } = await api.post<{ banner_url: string }>(
        '/promociones/upload',
        fd,
      );
      actualizar('banner_url', data.banner_url);
    } catch {
      setErrorBanner(
        'No se pudo subir la imagen. Usá JPG, PNG, WEBP o GIF de hasta 5 MB.',
      );
    } finally {
      setSubiendoBanner(false);
      if (bannerFileRef.current) bannerFileRef.current.value = '';
    }
  };

  const actualizar = <K extends keyof FormPromocion>(
    campo: K,
    valor: FormPromocion[K],
  ) => {
    const siguiente = { ...form, [campo]: valor };
    setForm(siguiente);
    validarCampo(campo, siguiente);
  };

  const guardar = async () => {
    if (!validarTodo(form)) return;
    const descuento = Number(form.descuento_porcentaje);

    setGuardando(true);
    try {
      const payload = {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || undefined,
        alcance: form.alcance,
        producto_id:
          form.alcance === 'PRODUCTO' ? Number(form.producto_id) : undefined,
        categoria_id:
          form.alcance === 'CATEGORIA' ? Number(form.categoria_id) : undefined,
        descuento_porcentaje: descuento,
        fecha_inicio: new Date(form.fecha_inicio).toISOString(),
        fecha_fin: new Date(form.fecha_fin).toISOString(),
        activo: form.activo,
        banner_texto: form.banner_texto.trim() || undefined,
        banner_url: limpiarUrlBanner(form.banner_url) || undefined,
      };
      if (editandoId) {
        await api.put(`/promociones/${editandoId}`, payload);
        setAviso('Promoción actualizada.');
      } else {
        await api.post('/promociones', payload);
        setAviso('Promoción creada.');
      }
      setModalAbierto(false);
      await cargar();
      setTimeout(() => setAviso(''), 2500);
    } catch (err: unknown) {
      aplicarErroresBackend(
        err,
        [
          'nombre',
          'descripcion',
          'alcance',
          'producto_id',
          'categoria_id',
          'descuento_porcentaje',
          'fecha_inicio',
          'fecha_fin',
          'banner_texto',
          'banner_url',
          '_general',
        ],
        {
          nombre: 'nombre',
          descuento: 'descuento_porcentaje',
          fecha: 'fecha_inicio',
          producto: 'producto_id',
          categor: 'categoria_id',
        },
        'No se pudo guardar la promoción. Revisá los datos.',
      );
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (promo: Promocion) => {
    if (
      !window.confirm(
        `¿Eliminar la promoción "${promo.nombre}"? Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    setEliminandoId(promo.id);
    try {
      await api.delete(`/promociones/${promo.id}`);
      setPromociones((actual) => actual.filter((p) => p.id !== promo.id));
      setAviso('Promoción eliminada.');
      setTimeout(() => setAviso(''), 2500);
    } catch {
      setError('No se pudo eliminar la promoción.');
    } finally {
      setEliminandoId(null);
    }
  };

  return (
    <div className="pb-10">
      <section className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="prolimal-eyebrow">Marketing · Catálogo</p>
          <h2 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
            Promociones
          </h2>
          <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-prolimal-ink-500 dark:text-prolimal-ink-200">
            Descuentos por producto o categoría con vigencia. El precio se
            aplica en la tienda y en los pedidos.
          </p>
        </div>
        <button onClick={abrirCrear} className="prolimal-btn-primary sm:w-auto">
          <Plus className="h-4 w-4" />
          Nueva promoción
        </button>
      </section>

      {error && (
        <p className="mb-4 rounded-xl border border-prolimal-red-200 bg-prolimal-red-50 px-4 py-3 text-sm font-medium text-prolimal-red-700 dark:border-prolimal-red-700/40 dark:bg-prolimal-red-900/20 dark:text-prolimal-red-300">
          {error}
        </p>
      )}
      {aviso && (
        <p className="mb-4 flex items-center gap-2 rounded-xl border border-prolimal-teal-200 bg-prolimal-teal-50 px-4 py-3 text-sm font-semibold text-prolimal-teal-800 dark:border-prolimal-teal-700/40 dark:bg-prolimal-teal-900/20 dark:text-prolimal-teal-200">
          <CheckCircle2 className="h-4 w-4" />
          {aviso}
        </p>
      )}

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        {[
          { etiqueta: 'Promociones', valor: resumen.total },
          { etiqueta: 'Vigentes ahora', valor: resumen.vigentes },
          {
            etiqueta: 'Descuento máximo',
            valor: `${Number(resumen.descuentoMaximo.toFixed(2))}%`,
          },
        ].map((kpi) => (
          <div
            key={kpi.etiqueta}
            className="rounded-2xl border border-prolimal-ink-900/10 bg-card p-5 dark:border-prolimal-sand-100/10 dark:bg-card-dark"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
              {kpi.etiqueta}
            </p>
            <p className="mt-1 text-2xl font-extrabold tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
              {kpi.valor}
            </p>
          </div>
        ))}
      </div>

      {cargando ? (
        <div className="prolimal-surface px-6 py-20 text-center text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
          Cargando promociones…
        </div>
      ) : promociones.length === 0 ? (
        <div className="prolimal-surface px-6 py-20 text-center">
          <BadgePercent className="mx-auto h-10 w-10 text-prolimal-ink-300 dark:text-prolimal-ink-500" />
          <p className="mt-4 text-sm font-semibold text-prolimal-ink-500 dark:text-prolimal-ink-200">
            Todavía no hay promociones cargadas.
          </p>
          <button onClick={abrirCrear} className="prolimal-btn-secondary mt-5">
            Crear la primera
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {promociones.map((promo) => {
            const estado = estadoPromocion(promo);
            const objetivo =
              promo.alcance === 'PRODUCTO'
                ? promo.producto?.nombre
                : promo.categoria?.nombre;
            return (
              <article
                key={promo.id}
                className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-5 shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-prolimal-coral-500 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white">
                        -{Number(Number(promo.descuento_porcentaje).toFixed(2))}%
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] ${estado.clase}`}>
                        {estado.texto}
                      </span>
                    </div>
                    <h3 className="mt-2 truncate text-lg font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                      {promo.nombre}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                      {promo.alcance === 'PRODUCTO' ? 'Producto' : 'Categoría'}:{' '}
                      <span className="font-bold text-prolimal-ink-700 dark:text-prolimal-sand-100">
                        {objetivo || 'Sin asignar'}
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => abrirEditar(promo)}
                      aria-label={`Editar ${promo.nombre}`}
                      className="prolimal-icon-btn h-9 w-9"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => void eliminar(promo)}
                      disabled={eliminandoId === promo.id}
                      aria-label={`Eliminar ${promo.nombre}`}
                      className="prolimal-icon-btn h-9 w-9 text-prolimal-red-600 disabled:opacity-40 dark:text-prolimal-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {promo.descripcion && (
                  <p className="mt-3 text-xs font-medium leading-relaxed text-prolimal-ink-500 dark:text-prolimal-ink-200">
                    {promo.descripcion}
                  </p>
                )}

                <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  <CalendarClock className="h-3.5 w-3.5" />
                  {fecha(promo.fecha_inicio)} → {fecha(promo.fecha_fin)}
                </p>

                {(promo.banner_texto || promo.banner_url) && (
                  <div className="mt-3 overflow-hidden rounded-xl bg-prolimal-sand-100/70 dark:bg-prolimal-ink-800/60">
                    {promo.banner_url && urlBannerValida(promo.banner_url) ? (
                      <img
                        src={srcBanner(promo.banner_url)}
                        alt={promo.banner_texto || promo.nombre}
                        className="h-24 w-full bg-prolimal-sand-100/70 object-contain dark:bg-prolimal-ink-800/60"
                      />
                    ) : promo.banner_url ? (
                      <p className="m-2 rounded-lg bg-prolimal-red-50 px-2 py-1.5 text-[10px] font-semibold text-prolimal-red-700 dark:bg-prolimal-red-900/25 dark:text-prolimal-red-300">
                        La imagen guardada no es válida (parece una ruta local).
                        Editá la promoción y subila de nuevo.
                      </p>
                    ) : null}
                    <div className="px-3 py-2">
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                        Banner
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-prolimal-ink-700 dark:text-prolimal-sand-100">
                        {promo.banner_texto || 'Sin texto'}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-prolimal-ink-900/50 p-4 backdrop-blur-sm"
          onClick={() => setModalAbierto(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-6 shadow-[0_40px_90px_-40px_rgba(11,37,32,0.6)] dark:border-prolimal-sand-100/10 dark:bg-card-dark sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-start justify-between gap-3">
              <div>
                <p className="prolimal-eyebrow">Catálogo</p>
                <h2 className="prolimal-display mt-2 text-2xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
                  {editandoId ? 'Editar promoción' : 'Nueva promoción'}
                </h2>
              </div>
              <button
                onClick={() => setModalAbierto(false)}
                aria-label="Cerrar"
                className="prolimal-icon-btn h-10 w-10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Nombre
                </label>
                <input
                  value={form.nombre}
                  onChange={(e) => actualizar('nombre', e.target.value)}
                  maxLength={150}
                  aria-invalid={Boolean(errorDe('nombre'))}
                  aria-describedby={errorDe('nombre') ? 'error-promo-nombre' : undefined}
                  className={claseCampo(Boolean(errorDe('nombre')), 'prolimal-input')}
                  placeholder="Ej: Semana de lavandinas"
                />
                <CampoError id="error-promo-nombre" mensaje={errorDe('nombre')} />
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Aplica a
                </label>
                <select
                  value={form.alcance}
                  onChange={(e) =>
                    actualizar('alcance', e.target.value as 'PRODUCTO' | 'CATEGORIA')
                  }
                  aria-invalid={Boolean(errorDe('alcance'))}
                  className={claseCampo(Boolean(errorDe('alcance')), 'prolimal-input')}
                >
                  <option value="PRODUCTO">Un producto</option>
                  <option value="CATEGORIA">Una categoría</option>
                </select>
                <CampoError mensaje={errorDe('alcance')} />
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Descuento (%)
                </label>
                <input
                  type="number"
                  min={0.01}
                  max={100}
                  step={0.01}
                  value={form.descuento_porcentaje}
                  onChange={(e) =>
                    actualizar('descuento_porcentaje', e.target.value)
                  }
                  aria-invalid={Boolean(errorDe('descuento_porcentaje'))}
                  aria-describedby={
                    errorDe('descuento_porcentaje')
                      ? 'error-promo-descuento'
                      : undefined
                  }
                  className={claseCampo(
                    Boolean(errorDe('descuento_porcentaje')),
                    'prolimal-input',
                  )}
                />
                <CampoError
                  id="error-promo-descuento"
                  mensaje={errorDe('descuento_porcentaje')}
                />
              </div>

              {form.alcance === 'PRODUCTO' ? (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    Producto
                  </label>
                  <select
                    value={form.producto_id}
                    onChange={(e) => actualizar('producto_id', e.target.value)}
                    aria-invalid={Boolean(errorDe('producto_id'))}
                    aria-describedby={
                      errorDe('producto_id') ? 'error-promo-producto' : undefined
                    }
                    className={claseCampo(
                      Boolean(errorDe('producto_id')),
                      'prolimal-input',
                    )}
                  >
                    <option value="">Seleccioná un producto…</option>
                    {productos.map((producto) => (
                      <option key={producto.id} value={producto.id}>
                        {producto.nombre} · {formatCurrency(producto.precio)}
                      </option>
                    ))}
                  </select>
                  <CampoError
                    id="error-promo-producto"
                    mensaje={errorDe('producto_id')}
                  />
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                    Categoría
                  </label>
                  <select
                    value={form.categoria_id}
                    onChange={(e) => actualizar('categoria_id', e.target.value)}
                    aria-invalid={Boolean(errorDe('categoria_id'))}
                    aria-describedby={
                      errorDe('categoria_id') ? 'error-promo-categoria' : undefined
                    }
                    className={claseCampo(
                      Boolean(errorDe('categoria_id')),
                      'prolimal-input',
                    )}
                  >
                    <option value="">Seleccioná una categoría…</option>
                    {categorias.map((categoria) => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.nombre}
                      </option>
                    ))}
                  </select>
                  <CampoError
                    id="error-promo-categoria"
                    mensaje={errorDe('categoria_id')}
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Inicio
                </label>
                <input
                  type="datetime-local"
                  value={form.fecha_inicio}
                  onChange={(e) => actualizar('fecha_inicio', e.target.value)}
                  aria-invalid={Boolean(errorDe('fecha_inicio'))}
                  aria-describedby={
                    errorDe('fecha_inicio') ? 'error-promo-inicio' : undefined
                  }
                  className={claseCampo(
                    Boolean(errorDe('fecha_inicio')),
                    'prolimal-input',
                  )}
                />
                <CampoError
                  id="error-promo-inicio"
                  mensaje={errorDe('fecha_inicio')}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Fin
                </label>
                <input
                  type="datetime-local"
                  value={form.fecha_fin}
                  onChange={(e) => actualizar('fecha_fin', e.target.value)}
                  aria-invalid={Boolean(errorDe('fecha_fin'))}
                  aria-describedby={
                    errorDe('fecha_fin') ? 'error-promo-fin' : undefined
                  }
                  className={claseCampo(
                    Boolean(errorDe('fecha_fin')),
                    'prolimal-input',
                  )}
                />
                <CampoError id="error-promo-fin" mensaje={errorDe('fecha_fin')} />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Descripción
                </label>
                <input
                  value={form.descripcion}
                  onChange={(e) => actualizar('descripcion', e.target.value)}
                  maxLength={300}
                  aria-invalid={Boolean(errorDe('descripcion'))}
                  className={claseCampo(
                    Boolean(errorDe('descripcion')),
                    'prolimal-input',
                  )}
                  placeholder="Detalle opcional de la promoción"
                />
                <CampoError mensaje={errorDe('descripcion')} />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Texto del banner
                </label>
                <input
                  value={form.banner_texto}
                  onChange={(e) => actualizar('banner_texto', e.target.value)}
                  maxLength={200}
                  aria-invalid={Boolean(errorDe('banner_texto'))}
                  className={claseCampo(
                    Boolean(errorDe('banner_texto')),
                    'prolimal-input',
                  )}
                  placeholder="Ej: Hasta 20% en toda la línea de pisos"
                />
                <CampoError mensaje={errorDe('banner_texto')} />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Imagen del banner
                </label>

                <input
                  ref={bannerFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => void subirBanner(e.target.files?.[0])}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => bannerFileRef.current?.click()}
                    disabled={subiendoBanner}
                    className="prolimal-btn-secondary disabled:opacity-60"
                  >
                    {subiendoBanner ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4" />
                    )}
                    {subiendoBanner
                      ? 'Subiendo…'
                      : form.banner_url
                        ? 'Cambiar imagen'
                        : 'Subir imagen'}
                  </button>
                  {form.banner_url &&
                    !subiendoBanner &&
                    urlBannerValida(form.banner_url) && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-prolimal-teal-700 dark:text-prolimal-teal-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Imagen cargada
                      </span>
                    )}
                </div>

                {errorBanner && (
                  <p className="mt-2 rounded-xl border border-prolimal-red-200 bg-prolimal-red-50 px-3 py-2 text-xs font-medium text-prolimal-red-700 dark:border-prolimal-red-700/40 dark:bg-prolimal-red-900/20 dark:text-prolimal-red-300">
                    {errorBanner}
                  </p>
                )}

                {form.banner_url && urlBannerValida(form.banner_url) && (
                  <img
                    src={srcBanner(form.banner_url)}
                    alt="Vista previa del banner"
                    className="mt-2 h-28 w-full rounded-xl bg-prolimal-sand-100/70 object-contain dark:bg-prolimal-ink-800/60"
                  />
                )}

                <p className="mt-2 text-[11px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  JPG, PNG, WEBP o GIF, hasta 5 MB.
                </p>
                <CampoError mensaje={errorDe('banner_url')} />
              </div>

              <label className="flex items-center gap-2 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => actualizar('activo', e.target.checked)}
                  className="prolimal-checkbox"
                />
                <span className="text-xs font-semibold text-prolimal-ink-600 dark:text-prolimal-ink-200">
                  Promoción activa
                </span>
              </label>
            </div>

            <AvisoErrorFormulario mensaje={errorGeneral} />

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button
                onClick={() => setModalAbierto(false)}
                className="prolimal-btn-secondary sm:w-auto"
              >
                Cancelar
              </button>
              <button
                onClick={() => void guardar()}
                disabled={guardando}
                className="prolimal-btn-primary flex-1 disabled:opacity-60"
              >
                {guardando
                  ? 'Guardando…'
                  : editandoId
                    ? 'Guardar cambios'
                    : 'Crear promoción'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
