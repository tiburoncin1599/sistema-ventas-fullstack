'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bot,
  ChevronRight,
  Send,
  Sparkles,
  Speech,
  Volume2,
  X,
} from 'lucide-react';
import {
  consultarAsistenteInterno,
  OPCIONES_INTERNAS,
  type AccionAsistente,
  type ProductoAsistente,
} from '@/lib/asistente';
import {
  detenerVoz,
  hablar,
  limpiarTextoParaVoz,
  prepararVoces,
  soporteVoz,
} from '@/lib/voz';
import { conectarSSE } from '@/lib/sse';

const CLAVE_VOZ_ASISTENTE = 'prolimac:asistente:voz';

interface AlertaStockEvento {
  productos?: Array<{
    id?: number;
    producto_id?: number;
    nombre: string;
    cantidad?: number | string;
    cantidad_minima?: number | string;
    stock?: number;
  }>;
  total?: number;
}

interface SolicitudProductoEvento {
  type?: string;
  data?: {
    id?: number;
    producto_id?: number;
    producto?: string;
    cantidad?: number | string;
    nombre_contacto?: string | null;
    telefono_contacto?: string | null;
    email_contacto?: string | null;
    notas?: string | null;
    usuario?: { id: number; nombre: string } | null;
  };
}

interface MensajeInterno {
  id: number;
  autor: 'asistente' | 'usuario';
  texto: string;
  productos?: ProductoAsistente[];
  acciones?: AccionAsistente[];
}

const MENSAJE_INICIAL: MensajeInterno = {
  id: 1,
  autor: 'asistente',
  texto:
    'Soy el asistente interno de PROLIMAC. Puedo revisar stock bajo, reabastecimiento, ventas, deudas, ranking de productos y avisos de clientes. Elegí una consulta o escribila.',
  acciones: [
    { etiqueta: 'Ir a reabastecimiento', url: '/admin/reabastecimiento' },
  ],
};

/** Robot compacto para el panel interno, con antena y ojos animados. */
function RobotInterno({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Asistente interno PROLIMAC"
    >
      <defs>
        <linearGradient id="robot-interno-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5eead4" />
          <stop offset="55%" stopColor="#14b8a6" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <line x1="32" y1="9" x2="32" y2="17" stroke="#0f766e" strokeWidth="2.5" />
      <circle cx="32" cy="8" r="3.4" fill="#f97362">
        <animate
          attributeName="opacity"
          values="1;0.35;1"
          dur="1.8s"
          repeatCount="indefinite"
        />
      </circle>
      <rect
        x="11"
        y="17"
        width="42"
        height="34"
        rx="13"
        fill="url(#robot-interno-grad)"
      />
      <rect x="18" y="26" width="28" height="15" rx="7.5" fill="#0b2520" />
      <circle cx="26" cy="33.5" r="2.8" fill="#99f6e4">
        <animate
          attributeName="ry"
          values="2.8;0.5;2.8"
          dur="4.2s"
          repeatCount="indefinite"
        />
      </circle>
      <circle cx="38" cy="33.5" r="2.8" fill="#99f6e4">
        <animate
          attributeName="ry"
          values="2.8;0.5;2.8"
          dur="4.2s"
          repeatCount="indefinite"
        />
      </circle>
      <rect x="23" y="44" width="18" height="3.6" rx="1.8" fill="#ccfbf1" />
      <rect x="15" y="51" width="8" height="4" rx="2" fill="#0f766e" />
      <rect x="41" y="51" width="8" height="4" rx="2" fill="#0f766e" />
    </svg>
  );
}

export default function AsistenteInterno() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [burbuja, setBurbuja] = useState(true);
  const [entrada, setEntrada] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeInterno[]>([MENSAJE_INICIAL]);
  const [voz, setVoz] = useState(false);
  const [vozDisponible, setVozDisponible] = useState(false);
  const [burbujaTexto, setBurbujaTexto] = useState(
    '¿Revisamos el stock y las ventas de hoy?',
  );
  const [noLeidos, setNoLeidos] = useState(0);
  const idRef = useRef(2);
  const finRef = useRef<HTMLDivElement | null>(null);
  const vozRef = useRef(false);
  const abiertoRef = useRef(false);
  // IDs ya mostrados: evita duplicar un aviso si el SSE reconecta.
  const solicitudesVistasRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const temporizador = window.setTimeout(() => setBurbuja(false), 8000);
    return () => window.clearTimeout(temporizador);
  }, []);

  useEffect(() => {
    setVozDisponible(soporteVoz());
    prepararVoces();
    try {
      if (localStorage.getItem(CLAVE_VOZ_ASISTENTE) === '1') {
        setVoz(true);
        vozRef.current = true;
      }
    } catch {
      // Sin localStorage la lectura por voz queda desactivada.
    }

    // Alertas de stock emitidas por AlertasStock: se dejan en el chat. El audio
    // lo reproduce ese panel para no superponer dos voces.
    const alRecibirAlerta = (evento: Event) => {
      const detalle = (evento as CustomEvent<AlertaStockEvento>).detail;
      const productos = detalle?.productos ?? [];
      const total = detalle?.total ?? productos.length;
      if (productos.length === 0) return;

      const detalleProductos = productos.slice(0, 6).map((producto) => {
        const cantidad = Number(
          producto.cantidad ?? producto.stock ?? 0,
        );
        return `• ${producto.nombre}${Number.isFinite(cantidad) ? ` — ${cantidad} uds.` : ''}`;
      });
      const restantes = productos.length - detalleProductos.length;

      setMensajes((prev) => [
        ...prev,
        {
          id: idRef.current++,
          autor: 'asistente',
          texto:
            `⚠️ Alerta de stock bajo: ${total} producto${total === 1 ? '' : 's'} ` +
            `necesita${total === 1 ? '' : 'n'} reabastecimiento.\n` +
            detalleProductos.join('\n') +
            (restantes > 0 ? `\n• y ${restantes} más` : ''),
          acciones: [
            {
              etiqueta: 'Generar reabastecimiento',
              url: '/admin/reabastecimiento',
            },
            {
              etiqueta: 'Ver notificaciones',
              url: '/admin/notificaciones',
            },
          ],
        },
      ]);
      setBurbujaTexto(
        `Stock bajo: ${total} producto${total === 1 ? '' : 's'} para reabastecer.`,
      );
      if (abiertoRef.current) {
        setBurbuja(false);
      } else {
        setNoLeidos((prev) => prev + 1);
        setBurbuja(true);
      }
    };

    window.addEventListener('prolimac:stock-bajo', alRecibirAlerta);
    return () => {
      window.removeEventListener('prolimac:stock-bajo', alRecibirAlerta);
    };
  }, []);

  // Avisos de clientes que buscan un producto agotado. Llegan por SSE al
  // dispositivo con la sesión de admin/inventario iniciada.
  useEffect(() => {
    const desconectar = conectarSSE('/solicitudes-producto/eventos', {
      onData: (crudo) => {
        const evento = crudo as SolicitudProductoEvento;
        if (evento.type !== 'solicitud_producto' || !evento.data) return;

        const datos = evento.data;
        const solicitudId = Number(datos.id);
        if (!Number.isFinite(solicitudId)) return;
        if (solicitudesVistasRef.current.has(solicitudId)) return;
        solicitudesVistasRef.current.add(solicitudId);

        const producto = datos.producto?.trim() || 'un producto';
        const cantidad = Number(datos.cantidad ?? 1) || 1;
        const cliente =
          datos.usuario?.nombre?.trim() ||
          datos.nombre_contacto?.trim() ||
          'Un cliente';
        const contacto = datos.telefono_contacto?.trim();
        const texto =
          `🔔 ${cliente} está buscando "${producto}".\n` +
          `Cantidad estimada: ${cantidad} uds.${contacto ? `\nContacto: ${contacto}` : ''}\n` +
          'Revisá stock y generá reabastecimiento.';

        setMensajes((prev) => [
          ...prev,
          {
            id: idRef.current++,
            autor: 'asistente',
            texto,
            acciones: [
              {
                etiqueta: 'Generar reabastecimiento',
                url: '/admin/reabastecimiento',
              },
              {
                etiqueta: 'Ver notificaciones',
                url: '/admin/notificaciones',
              },
            ],
          },
        ]);
        setBurbujaTexto(`${cliente} busca "${producto}".`);
        if (abiertoRef.current) {
          setBurbuja(false);
        } else {
          setNoLeidos((prev) => prev + 1);
          setBurbuja(true);
        }
        if (vozRef.current) {
          hablar(
            limpiarTextoParaVoz(
              `Nuevo aviso de cliente. Buscan ${producto}, ${cantidad} unidades.`,
            ),
          );
        }
      },
      onError: () => {
        // Sin sesión válida o backend caído: el polling de AlertasStock sigue.
      },
    });

    return desconectar;
  }, []);

  useEffect(() => {
    if (!abierto) return;
    finRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [mensajes, cargando, abierto]);

  const leerTexto = (texto: string) => {
    if (!vozRef.current || !texto.trim()) return;
    hablar(limpiarTextoParaVoz(texto));
  };

  const alternarVoz = () => {
    const siguiente = !voz;
    setVoz(siguiente);
    vozRef.current = siguiente;
    try {
      localStorage.setItem(CLAVE_VOZ_ASISTENTE, siguiente ? '1' : '0');
    } catch {
      // Preferencia sólo en memoria si el navegador lo impide.
    }
    if (siguiente) {
      // El clic del usuario habilita la síntesis de voz en el navegador.
      hablar('Lectura por voz del asistente activada.');
    } else {
      detenerVoz();
    }
  };

  const abrir = () => {
    setAbierto((valor) => {
      const siguiente = !valor;
      abiertoRef.current = siguiente;
      if (!siguiente) detenerVoz();
      return siguiente;
    });
    setBurbuja(false);
    setNoLeidos(0);
  };

  const enviar = async (texto: string) => {
    const consulta = texto.trim();
    if (!consulta || cargando) return;

    const idUsuario = idRef.current++;
    setMensajes((prev) => [
      ...prev,
      { id: idUsuario, autor: 'usuario', texto: consulta },
    ]);
    setEntrada('');
    setCargando(true);

    try {
      const respuesta = await consultarAsistenteInterno(consulta);
      setMensajes((prev) => [
        ...prev,
        {
          id: idRef.current++,
          autor: 'asistente',
          texto: respuesta.mensaje,
          productos: respuesta.productos,
          acciones: respuesta.acciones,
        },
      ]);
      leerTexto(respuesta.mensaje);
    } catch {
      setMensajes((prev) => [
        ...prev,
        {
          id: idRef.current++,
          autor: 'asistente',
          texto:
            'No pude consultar los datos en este momento. Verificá que el backend esté activo y que tu sesión siga vigente.',
        },
      ]);
    } finally {
      setCargando(false);
    }
  };

  const manejarEnvio = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    void enviar(entrada);
  };

  return (
    <div className="fixed bottom-4 right-4 z-[75] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {abierto && (
        <section
          className="flex max-h-[min(85vh,720px)] w-[min(34rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[1.85rem] border border-prolimal-ink-900/10 bg-card shadow-[0_40px_100px_-45px_rgba(11,37,32,0.65)] dark:border-prolimal-sand-100/10 dark:bg-card-dark"
          aria-label="Asistente interno"
        >
          <header className="relative overflow-hidden bg-prolimal-ink-900 px-5 py-4 text-prolimal-sand-50">
            <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-prolimal-teal-400/20 blur-2xl" />
            <div className="relative flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 p-1.5">
                <RobotInterno className="h-full w-full" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">Asistente interno</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-prolimal-teal-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-prolimal-teal-300" />
                  Stock, ventas y cobranza en vivo
                </p>
              </div>
              {vozDisponible && (
                <button
                  type="button"
                  onClick={alternarVoz}
                  aria-label={
                    voz
                      ? 'Silenciar lectura del asistente'
                      : 'Activar lectura del asistente'
                  }
                  aria-pressed={voz}
                  title="Lectura por voz"
                  className={`rounded-full p-2 transition-colors ${
                    voz
                      ? 'bg-prolimal-teal-400/20 text-prolimal-teal-100'
                      : 'text-prolimal-sand-100/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {voz ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <Speech className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  detenerVoz();
                  abiertoRef.current = false;
                  setAbierto(false);
                }}
                aria-label="Cerrar asistente interno"
                className="rounded-full p-2 text-prolimal-sand-100/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {mensajes.map((mensaje) => (
              <div
                key={mensaje.id}
                className={`flex ${mensaje.autor === 'usuario' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3 text-[13px] font-medium leading-relaxed ${
                    mensaje.autor === 'usuario'
                      ? 'rounded-tr-md bg-prolimal-teal-700 text-white dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900'
                      : 'rounded-tl-md bg-prolimal-sand-100 text-prolimal-ink-700 dark:bg-prolimal-ink-800 dark:text-prolimal-sand-100'
                  }`}
                >
                  <p className="whitespace-pre-line break-words">{mensaje.texto}</p>

                  {mensaje.autor === 'asistente' && vozDisponible && (
                    <button
                      type="button"
                      onClick={() =>
                        hablar(limpiarTextoParaVoz(mensaje.texto))
                      }
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-bold opacity-70 transition-opacity hover:opacity-100"
                      aria-label="Escuchar este mensaje"
                    >
                      <Volume2 className="h-3 w-3" />
                      Escuchar
                    </button>
                  )}

                  {mensaje.productos && mensaje.productos.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {mensaje.productos.slice(0, 6).map((producto) => (
                        <div
                          key={`${mensaje.id}-${producto.id}`}
                          className="rounded-xl border border-prolimal-ink-900/10 bg-white/70 px-3 py-2 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-900/40"
                        >
                          <p className="text-xs font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                            {producto.nombre}
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-prolimal-ink-500 dark:text-prolimal-ink-300">
                            {producto.stock} uds. · {producto.estado} ·{' '}
                            {producto.equivalencia}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {mensaje.acciones && mensaje.acciones.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {mensaje.acciones.map((accion) => (
                        <button
                          key={`${mensaje.id}-${accion.url}`}
                          onClick={() => router.push(accion.url)}
                          className="rounded-full border border-prolimal-teal-600/25 bg-prolimal-teal-50 px-3.5 py-2 text-left text-xs font-bold leading-snug text-prolimal-teal-800 transition-colors hover:bg-prolimal-teal-100 disabled:opacity-50 dark:border-prolimal-teal-400/25 dark:bg-prolimal-teal-900/25 dark:text-prolimal-teal-200 sm:text-[13px]"
                        >
                          {accion.etiqueta}
                          <ChevronRight className="h-3 w-3 ml-1" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {cargando && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-tl-md bg-prolimal-sand-100 px-4 py-3 dark:bg-prolimal-ink-800">
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-prolimal-teal-600 [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-prolimal-teal-600 [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-prolimal-teal-600" />
                  </span>
                </div>
              </div>
            )}
            <div ref={finRef} />
          </div>

          <div className="border-t border-prolimal-ink-900/5 px-4 py-3 dark:border-prolimal-sand-100/10">
            <div className="mb-3 flex flex-wrap gap-2">
              {OPCIONES_INTERNAS.map((opcion) => (
                <button
                  key={opcion}
                  type="button"
                  onClick={() => void enviar(opcion)}
                  disabled={cargando}
                  className="rounded-full border border-prolimal-teal-600/25 bg-prolimal-teal-50 px-3.5 py-2 text-left text-xs font-bold leading-snug text-prolimal-teal-800 transition-colors hover:bg-prolimal-teal-100 disabled:opacity-50 dark:border-prolimal-teal-400/25 dark:bg-prolimal-teal-900/25 dark:text-prolimal-teal-200 sm:text-[13px]"
                >
                  {opcion}
                </button>
              ))}
            </div>
            <form onSubmit={manejarEnvio} className="flex items-end gap-2">
              <input
                value={entrada}
                onChange={(evento) => setEntrada(evento.target.value)}
                maxLength={500}
                placeholder="Escribí tu consulta…"
                aria-label="Consulta para el asistente interno"
                className="prolimal-input min-h-11 flex-1 text-sm"
              />
              <button
                type="submit"
                disabled={!entrada.trim() || cargando}
                aria-label="Enviar consulta"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-prolimal-teal-700 text-white transition-colors hover:bg-prolimal-ink-900 disabled:opacity-40 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>
      )}

      <div className="flex items-center gap-2">
        {burbuja && !abierto && (
          <div className="relative max-w-[15rem] rounded-2xl rounded-br-md border border-prolimal-ink-900/10 bg-card px-4 py-3 shadow-[0_20px_50px_-32px_rgba(11,37,32,0.6)] dark:border-prolimal-sand-100/10 dark:bg-card-dark">
            <button
              type="button"
              onClick={() => setBurbuja(false)}
              aria-label="Ocultar mensaje del asistente"
              className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-prolimal-ink-900 text-prolimal-sand-50 dark:bg-prolimal-sand-100 dark:text-prolimal-ink-900"
            >
              <X className="h-3 w-3" />
            </button>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-teal-700 dark:text-prolimal-teal-300">
              <Sparkles className="h-3 w-3" />
              Asistente interno
            </p>
            <p className="mt-1 text-xs font-semibold leading-snug text-prolimal-ink-700 dark:text-prolimal-sand-100">
              {burbujaTexto}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={abrir}
          aria-expanded={abierto}
          aria-label={abierto ? 'Cerrar asistente interno' : 'Abrir asistente interno'}
          className="relative flex h-16 w-16 items-center justify-center rounded-full bg-prolimal-ink-900 text-prolimal-sand-50 shadow-[0_22px_50px_-18px_rgba(11,37,32,0.7)] ring-2 ring-prolimal-teal-400/40 transition-transform hover:-translate-y-0.5 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-prolimal-teal-400/20" />
          {abierto ? (
            <X className="relative h-6 w-6" />
          ) : (
            <>
              <RobotInterno className="relative h-12 w-12" />
              {noLeidos > 0 ? (
                <span
                  className="absolute -bottom-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-prolimal-coral-500 px-1 text-[10px] font-bold leading-none text-white"
                  aria-label={`${noLeidos} avisos sin leer`}
                >
                  {noLeidos > 9 ? '9+' : noLeidos}
                </span>
              ) : (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-prolimal-coral-500 text-white">
                  <Bot className="h-3 w-3" />
                </span>
              )}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
