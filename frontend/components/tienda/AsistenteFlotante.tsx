'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ExternalLink,
  Headphones,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  consultarAsistente,
  MENSAJE_BIENVENIDA,
  OPCIONES_RAPIDAS,
  type AccionAsistente,
  type PedidoAsistente,
  type ProductoAsistente,
} from '@/lib/asistente';

type MensajeChat = {
  id: string;
  autor: 'asistente' | 'usuario';
  texto: string;
  opciones?: string[];
  acciones?: AccionAsistente[];
  productos?: ProductoAsistente[];
  pedidos?: PedidoAsistente[];
};

/** Clave legacy: se limpia al montar para no conservar chats anteriores. */
const LLAVE_SESION = 'prolimac:asistente:historial:v3';
const WHATSAPP_NUMERO = (
  process.env.NEXT_PUBLIC_WHATSAPP || '59170000000'
).replace(/\D/g, '') || '59170000000';

/** Sólo compara identidades; el contenido nunca se guarda ni se envía acá. */
function identidadSesion(): string {
  if (typeof window === 'undefined') return 'invitado';
  try {
    return (
      localStorage.getItem('usuario') ||
      localStorage.getItem('token') ||
      'invitado'
    );
  } catch {
    return 'invitado';
  }
}

/** Robot con flotación, antena pulsante y parpadeo; respeta movimiento reducido. */
function RobotAnimado({
  className,
  animado = true,
}: {
  className?: string;
  animado?: boolean;
}) {
  const reducirMovimiento = useReducedMotion();
  const conMovimiento = animado && !reducirMovimiento;

  return (
    <motion.svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
      animate={
        conMovimiento ? { y: [0, -2, 0], rotate: [0, -5, 5, 0] } : undefined
      }
      transition={
        conMovimiento
          ? { duration: 3, repeat: Infinity, ease: 'easeInOut' }
          : undefined
      }
    >
      <path
        d="M24 10V5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <motion.circle
        cx="24"
        cy="4.5"
        r="2.5"
        fill="currentColor"
        animate={conMovimiento ? { opacity: [1, 0.35, 1] } : undefined}
        transition={
          conMovimiento
            ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
            : undefined
        }
      />
      <path
        d="M9 18H6.5v7H9m30-7h2.5v7H39"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="9"
        y="10"
        width="30"
        height="26"
        rx="9"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      {[18, 30].map((x) => (
        <motion.ellipse
          key={x}
          cx={x}
          cy="22"
          rx="2.6"
          ry="2.6"
          fill="currentColor"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          animate={conMovimiento ? { scaleY: [1, 1, 0.15, 1, 1] } : undefined}
          transition={
            conMovimiento
              ? {
                  duration: 4.2,
                  times: [0, 0.46, 0.5, 0.54, 1],
                  repeat: Infinity,
                }
              : undefined
          }
        />
      ))}
      <path
        d="M19 29.5c1.5 1.5 3.5 2.2 5 2.2s3.5-.7 5-2.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M17 36v3m14-3v3"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

function crearMensaje(
  autor: MensajeChat['autor'],
  texto: string,
  extra: Partial<MensajeChat> = {},
): MensajeChat {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    autor,
    texto,
    ...extra,
  };
}

type BloqueMensaje =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'lista'; ordenada: boolean; items: string[] };

const NUMERADA = /^\s*\d+\.\s+(.*)$/;
const VINETA = /^\s*[•*\-]\s+(.*)$/;

/** Convierte las líneas `1. ...` y `• ...` del backend en bloques listos para renderizar. */
function parsearMensaje(texto: string): BloqueMensaje[] {
  const bloques: BloqueMensaje[] = [];
  let pendiente: string[] = [];

  const volcarTexto = () => {
    if (pendiente.length === 0) return;
    bloques.push({ tipo: 'texto', texto: pendiente.join('\n') });
    pendiente = [];
  };

  const lineas = texto.split('\n');
  let indice = 0;

  while (indice < lineas.length) {
    const linea = lineas[indice] ?? '';
    const esNumerada = NUMERADA.test(linea);
    const esVineta = VINETA.test(linea);

    if (esNumerada || esVineta) {
      volcarTexto();
      const ordenada = esNumerada;
      const items: string[] = [];

      while (indice < lineas.length) {
        const actual = lineas[indice] ?? '';
        const coincidencia = ordenada
          ? NUMERADA.exec(actual)
          : VINETA.exec(actual);
        if (!coincidencia) break;
        items.push(coincidencia[1] ?? '');
        indice += 1;
      }

      bloques.push({ tipo: 'lista', ordenada, items });
      continue;
    }

    if (linea.trim() === '') {
      volcarTexto();
      indice += 1;
      continue;
    }

    pendiente.push(linea);
    indice += 1;
  }

  volcarTexto();
  return bloques;
}

/** Resalta la etiqueta antes de los dos puntos, p. ej. "Crear cuenta:". */
function resaltarEtiqueta(item: string): ReactNode {
  const separador = item.indexOf(':');
  if (separador <= 0 || separador > 60) return item;
  return (
    <>
      <strong className="font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
        {item.slice(0, separador + 1)}
      </strong>
      {item.slice(separador + 1)}
    </>
  );
}

/**
 * Cinta horizontal de opciones: se puede deslizar con el dedo o arrastrar con
 * el mouse. Así las consultas rápidas no se apilan ni quedan cortadas cuando
 * el panel es bajo. Los clics se conservan salvo que el gesto sea un arrastre.
 */
function CintaOpciones({
  children,
  etiqueta,
}: {
  children: ReactNode;
  etiqueta: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const inicio = useRef({ x: 0, left: 0, movido: false });

  useEffect(() => {
    if (!arrastrando) return;

    const mover = (evento: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const desplazamiento = evento.clientX - inicio.current.x;
      if (Math.abs(desplazamiento) > 4) inicio.current.movido = true;
      el.scrollLeft = inicio.current.left - desplazamiento;
    };
    const soltar = () => {
      setArrastrando(false);
      // Se libera después del click para poder descartar el clic del arrastre.
      window.setTimeout(() => {
        inicio.current.movido = false;
      }, 0);
    };

    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    return () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
  }, [arrastrando]);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={etiqueta}
      onPointerDown={(evento) => {
        // En pantallas táctiles dejamos que el navegador haga el swipe nativo.
        if (evento.pointerType === 'touch') return;
        const el = ref.current;
        if (!el) return;
        inicio.current = {
          x: evento.clientX,
          left: el.scrollLeft,
          movido: false,
        };
        setArrastrando(true);
      }}
      onClickCapture={(evento) => {
        if (!inicio.current.movido) return;
        evento.preventDefault();
        evento.stopPropagation();
        inicio.current.movido = false;
      }}
      onDragStart={(evento) => evento.preventDefault()}
      className={`-mx-1 flex select-none gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:pb-0 ${
        arrastrando ? 'cursor-grabbing' : 'cursor-grab sm:cursor-default'
      }`}
    >
      {children}
    </div>
  );
}

function ContenidoMensaje({ texto }: { texto: string }) {
  const bloques = parsearMensaje(texto);

  return (
    <div className="space-y-3">
      {bloques.map((bloque, indice) => {
        if (bloque.tipo === 'texto') {
          return (
            <p key={`t-${indice}`} className="whitespace-pre-line">
              {bloque.texto}
            </p>
          );
        }

        const items = bloque.items.map((item, posicion) => (
          <li key={`${indice}-${posicion}`}>{resaltarEtiqueta(item)}</li>
        ));

        return bloque.ordenada ? (
          <ol
            key={`l-${indice}`}
            className="ml-5 list-decimal space-y-2 pl-1 text-[15px] leading-relaxed marker:font-bold marker:text-prolimal-teal-700 dark:marker:text-prolimal-teal-300 sm:text-base"
          >
            {items}
          </ol>
        ) : (
          <ul
            key={`l-${indice}`}
            className="ml-5 list-disc space-y-2 pl-1 text-[15px] leading-relaxed marker:text-prolimal-teal-600 dark:marker:text-prolimal-teal-300 sm:text-base"
          >
            {items}
          </ul>
        );
      })}
    </div>
  );
}

/**
 * Widget flotante del asistente. z-[55] queda por encima del header sticky
 * (z-50) pero debajo de toasts (z-60), menú móvil (z-70) y carrito (z-80).
 * En /checkout se oculta para no tapar los botones de pago.
 */
export default function AsistenteFlotante() {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [entrada, setEntrada] = useState('');
  const [cargando, setCargando] = useState(false);
  const [burbujaInicial, setBurbujaInicial] = useState(false);
  const [burbujaActiva, setBurbujaActiva] = useState(false);
  const reducirMovimiento = useReducedMotion();
  const [mensajes, setMensajes] = useState<MensajeChat[]>([
    crearMensaje('asistente', MENSAJE_BIENVENIDA),
  ]);
  const finMensajesRef = useRef<HTMLDivElement | null>(null);
  const identidadRef = useRef(identidadSesion());

  const reiniciarChat = useCallback((cerrarPanel = false) => {
    setMensajes([crearMensaje('asistente', MENSAJE_BIENVENIDA)]);
    setEntrada('');
    setCargando(false);
    setBurbujaInicial(false);
    setBurbujaActiva(false);
    if (cerrarPanel) setAbierto(false);
  }, []);

  useEffect(() => {
    try {
      sessionStorage.removeItem(LLAVE_SESION);
    } catch {
      // Sin almacenamiento: tampoco hay conversaciones previas que limpiar.
    }

    const verificarSesion = () => {
      const actual = identidadSesion();
      if (actual === identidadRef.current) return;
      identidadRef.current = actual;
      reiniciarChat(true);
    };

    window.addEventListener('auth-change', verificarSesion);
    window.addEventListener('storage', verificarSesion);
    window.addEventListener('focus', verificarSesion);
    document.addEventListener('visibilitychange', verificarSesion);
    return () => {
      window.removeEventListener('auth-change', verificarSesion);
      window.removeEventListener('storage', verificarSesion);
      window.removeEventListener('focus', verificarSesion);
      document.removeEventListener('visibilitychange', verificarSesion);
    };
  }, [reiniciarChat]);

  // Saludo breve al entrar a la tienda; se oculta solo y vuelve al enfocar el botón.
  useEffect(() => {
    const mostrar = window.setTimeout(() => setBurbujaInicial(true), 700);
    return () => window.clearTimeout(mostrar);
  }, []);

  useEffect(() => {
    if (!burbujaInicial) return;
    const ocultar = window.setTimeout(() => setBurbujaInicial(false), 7000);
    return () => window.clearTimeout(ocultar);
  }, [burbujaInicial]);

  useEffect(() => {
    if (!abierto) return;
    finMensajesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [abierto, mensajes, cargando]);

  async function enviar(texto: string) {
    const consulta = texto.trim();
    if (!consulta || cargando) return;

    const identidad = identidadRef.current;
    setMensajes((prev) => [...prev, crearMensaje('usuario', consulta)]);
    setEntrada('');
    setCargando(true);

    try {
      const respuesta = await consultarAsistente(consulta);
      if (identidadRef.current !== identidad) return;
      setMensajes((prev) => [
        ...prev,
        crearMensaje('asistente', respuesta.mensaje, {
          opciones: respuesta.opciones,
          acciones: respuesta.acciones,
          productos: respuesta.productos,
          pedidos: respuesta.pedidos,
        }),
      ]);
    } catch {
      if (identidadRef.current !== identidad) return;
      setMensajes((prev) => [
        ...prev,
        crearMensaje(
          'asistente',
          'No pude completar tu consulta en este momento. Inténtalo de nuevo o escríbenos directamente y te atendemos.',
          {
            acciones: [
              {
                etiqueta: 'Contactar con ventas',
                url: `https://wa.me/${WHATSAPP_NUMERO}`,
                externa: true,
              },
            ],
          },
        ),
      ]);
    } finally {
      setCargando(false);
    }
  }

  function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void enviar(entrada);
  }

  function alternarAsistente() {
    setBurbujaInicial(false);
    setBurbujaActiva(false);
    setAbierto((valor) => !valor);
  }

  function limpiarChat() {
    reiniciarChat();
  }

  // En el checkout los botones de pago tienen prioridad sobre el widget.
  if (pathname.startsWith('/checkout')) return null;

  const mostrarBurbuja = !abierto && (burbujaInicial || burbujaActiva);

  return (
    <>
      <AnimatePresence>
        {abierto && (
          <motion.section
            key="asistente-panel"
            role="dialog"
            aria-label="Asistente PROLIMAC SRL"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 right-4 z-[55] flex max-h-[min(85vh,calc(100dvh-8.5rem))] w-[calc(100vw-2rem)] max-w-[560px] flex-col overflow-hidden rounded-[1.75rem] border border-prolimal-ink-900/10 bg-card shadow-[0_30px_80px_-30px_rgba(11,37,32,0.7)] dark:border-prolimal-sand-100/10 dark:bg-prolimal-dark-900 sm:left-auto sm:right-6 sm:max-h-[min(88vh,780px)] sm:w-[560px]"
          >
            <header className="flex shrink-0 items-start gap-3 bg-prolimal-ink-900 px-5 py-5 text-prolimal-sand-50 dark:bg-prolimal-teal-900">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-prolimal-teal-500/20 text-prolimal-teal-200">
                <RobotAnimado
                  className="h-7 w-7 text-prolimal-teal-200"
                  animado={false}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="prolimal-eyebrow text-prolimal-teal-200">
                  Atención inmediata
                </p>
                <h2 className="mt-0.5 truncate text-lg font-extrabold tracking-tight sm:text-xl">
                  Asistente PROLIMAC SRL
                </h2>
                <p className="mt-0.5 text-sm text-prolimal-sand-200/80">
                  Productos, paquetes, pagos y pedidos
                </p>
              </div>
              <button
                type="button"
                onClick={limpiarChat}
                aria-label="Limpiar conversación"
                title="Limpiar conversación"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-prolimal-sand-200/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Minimizar chat"
                title="Minimizar chat"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-prolimal-sand-200/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </header>

            <div
              className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-prolimal-sand-50 px-4 py-5 dark:bg-prolimal-dark-900 sm:px-5"
              aria-live="polite"
            >
              {mensajes.map((mensaje) => {
                const esUsuario = mensaje.autor === 'usuario';
                return (
                  <div
                    key={mensaje.id}
                    className={`flex ${esUsuario ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[94%] break-words rounded-2xl px-4 py-3 text-[15px] leading-relaxed shadow-sm sm:text-base ${
                        esUsuario
                          ? 'rounded-br-sm bg-prolimal-teal-700 text-white'
                          : 'rounded-bl-sm border border-prolimal-ink-900/10 bg-card text-prolimal-ink-700 dark:border-prolimal-sand-100/10 dark:bg-prolimal-dark-800 dark:text-prolimal-sand-100'
                      }`}
                    >
                      <ContenidoMensaje texto={mensaje.texto} />

                      {!esUsuario &&
                        mensaje.acciones &&
                        mensaje.acciones.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-prolimal-ink-900/10 pt-3 dark:border-prolimal-sand-100/10">
                            {mensaje.acciones.map((accion) =>
                              accion.externa ? (
                                <a
                                  key={accion.etiqueta}
                                  href={accion.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex max-w-full items-center gap-2 whitespace-normal rounded-xl bg-prolimal-teal-700 px-3.5 py-2 text-left text-[13px] font-bold leading-snug text-white transition-colors hover:bg-prolimal-teal-800 sm:text-sm"
                                >
                                  <ExternalLink
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                  {accion.etiqueta}
                                </a>
                              ) : (
                                <Link
                                  key={accion.etiqueta}
                                  href={accion.url}
                                  className="inline-flex max-w-full items-center gap-2 whitespace-normal rounded-xl border border-prolimal-teal-600/30 px-3.5 py-2 text-left text-[13px] font-bold leading-snug text-prolimal-teal-700 transition-colors hover:bg-prolimal-teal-50 dark:text-prolimal-teal-300 dark:hover:bg-prolimal-teal-900/30 sm:text-sm"
                                >
                                  {accion.etiqueta}
                                </Link>
                              ),
                            )}
                          </div>
                        )}

                      {!esUsuario &&
                        mensaje.opciones &&
                        mensaje.opciones.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {mensaje.opciones.map((opcion) => (
                              <button
                                key={opcion}
                                type="button"
                                disabled={cargando}
                                onClick={() => void enviar(opcion)}
                                className="max-w-full whitespace-normal rounded-xl border border-prolimal-ink-900/10 px-3.5 py-2 text-left text-sm font-semibold leading-snug text-prolimal-ink-600 transition-colors hover:border-prolimal-teal-500/40 hover:text-prolimal-teal-700 disabled:opacity-50 dark:border-prolimal-sand-100/10 dark:text-prolimal-sand-300 sm:text-[15px]"
                              >
                                {opcion}
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}

              {cargando && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-prolimal-ink-900/10 bg-card px-4 py-2.5 text-sm font-semibold text-prolimal-ink-500 dark:border-prolimal-sand-100/10 dark:bg-prolimal-dark-800 dark:text-prolimal-sand-300">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Consultando…
                  </div>
                </div>
              )}
              <div ref={finMensajesRef} />
            </div>

            <div className="shrink-0 border-t border-prolimal-ink-900/10 bg-card px-4 pb-4 pt-4 dark:border-prolimal-sand-100/10 dark:bg-prolimal-dark-800 sm:px-5">
              <div className="mb-3 flex items-center justify-between px-1">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-prolimal-ink-500 dark:text-prolimal-sand-300">
                  Consultas rápidas
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-prolimal-teal-700 dark:text-prolimal-teal-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  En línea
                </span>
              </div>

              <CintaOpciones etiqueta="Consultas rápidas deslizables">
                {OPCIONES_RAPIDAS.map((opcion) => (
                  <button
                    key={opcion}
                    type="button"
                    disabled={cargando}
                    onClick={() => void enviar(opcion)}
                    className="max-w-full shrink-0 snap-start whitespace-nowrap rounded-2xl border border-prolimal-teal-600/25 bg-prolimal-teal-50 px-4 py-3 text-left text-sm font-bold leading-snug text-prolimal-teal-800 transition-colors hover:bg-prolimal-teal-100 disabled:opacity-50 dark:border-prolimal-teal-400/20 dark:bg-prolimal-teal-900/30 dark:text-prolimal-teal-200 sm:text-[15px]"
                  >
                    {opcion}
                  </button>
                ))}
              </CintaOpciones>

              <form onSubmit={manejarEnvio} className="mt-3 flex items-center gap-2">
                <input
                  type="text"
                  value={entrada}
                  onChange={(evento) => setEntrada(evento.target.value)}
                  maxLength={500}
                  placeholder="Escribe tu consulta…"
                  aria-label="Escribir consulta para el asistente"
                  autoComplete="off"
                  disabled={cargando}
                  className="min-w-0 flex-1 rounded-full border border-prolimal-ink-900/15 bg-prolimal-sand-50 px-4 py-3 text-base font-medium text-prolimal-ink-800 outline-none transition-colors placeholder:text-prolimal-ink-400 focus:border-prolimal-teal-600 focus:ring-2 focus:ring-prolimal-teal-500/20 disabled:opacity-60 dark:border-prolimal-sand-100/15 dark:bg-prolimal-dark-900 dark:text-prolimal-sand-50 dark:placeholder:text-prolimal-ink-400"
                />
                <button
                  type="submit"
                  disabled={!entrada.trim() || cargando}
                  aria-label="Enviar consulta"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-prolimal-teal-700 text-white transition-colors hover:bg-prolimal-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cargando ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </form>

              <a
                href={`https://wa.me/${WHATSAPP_NUMERO}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex items-center justify-center gap-2 text-xs font-semibold text-prolimal-ink-500 transition-colors hover:text-prolimal-teal-700 dark:text-prolimal-sand-300 sm:text-[13px]"
              >
                <Headphones className="h-4 w-4" aria-hidden="true" />
                ¿Prefieres hablar con una persona? Escribe a ventas
              </a>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={alternarAsistente}
        onMouseEnter={() => setBurbujaActiva(true)}
        onMouseLeave={() => setBurbujaActiva(false)}
        onFocus={() => setBurbujaActiva(true)}
        onBlur={() => setBurbujaActiva(false)}
        aria-label={abierto ? 'Minimizar asistente' : 'Abrir asistente'}
        aria-expanded={abierto}
        aria-describedby={mostrarBurbuja ? 'asistente-burbuja' : undefined}
        whileHover={{ scale: reducirMovimiento ? 1 : 1.05 }}
        whileTap={{ scale: reducirMovimiento ? 1 : 0.95 }}
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-[55] flex h-14 w-14 items-center justify-center rounded-full bg-prolimal-ink-900 text-prolimal-sand-50 shadow-[0_18px_45px_-18px_rgba(11,37,32,0.9)] ring-1 ring-white/20 transition-colors hover:bg-prolimal-teal-800 dark:bg-prolimal-teal-700 sm:bottom-6 sm:right-6"
      >
        {!abierto && (
          <motion.span
            className="absolute inset-0 rounded-full bg-prolimal-teal-400/40 dark:bg-prolimal-teal-300/30"
            animate={
              reducirMovimiento
                ? undefined
                : { scale: [1, 1.45], opacity: [0.55, 0] }
            }
            transition={
              reducirMovimiento
                ? undefined
                : { duration: 1.9, repeat: Infinity, ease: 'easeOut' }
            }
            aria-hidden="true"
          />
        )}
        {abierto ? (
          <X className="relative z-10 h-6 w-6" aria-hidden="true" />
        ) : (
          <RobotAnimado className="relative z-10 h-8 w-8 text-prolimal-sand-50" />
        )}
        {!abierto && (
          <span
            className="absolute -right-0.5 -top-0.5 z-10 h-3 w-3 rounded-full border-2 border-prolimal-sand-50 bg-prolimal-coral-500 dark:border-prolimal-dark-900"
            aria-hidden="true"
          />
        )}
        <AnimatePresence>
          {mostrarBurbuja && (
            <motion.span
              id="asistente-burbuja"
              role="tooltip"
              initial={{ opacity: 0, y: 10, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 380, damping: 24 }}
              className="pointer-events-none absolute bottom-[calc(100%+0.6rem)] right-0 w-max max-w-[190px] rounded-2xl rounded-br-sm bg-card px-3 py-2 text-center text-xs font-bold text-prolimal-ink-800 shadow-[0_12px_30px_-12px_rgba(11,37,32,0.6)] ring-1 ring-prolimal-ink-900/10 dark:bg-prolimal-dark-800 dark:text-prolimal-sand-50 dark:ring-prolimal-sand-100/10"
            >
              ¿Necesitas ayuda?
              <span
                className="absolute -bottom-1.5 right-4 h-3 w-3 rotate-45 rounded-[2px] bg-card ring-1 ring-prolimal-ink-900/10 dark:bg-prolimal-dark-800 dark:ring-prolimal-sand-100/10"
                aria-hidden="true"
              />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </>
  );
}
