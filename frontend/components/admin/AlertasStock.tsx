'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BellRing,
  ChevronRight,
  Megaphone,
  PackageSearch,
  RefreshCw,
  Speech,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import {
  detenerVoz,
  hablar,
  prepararVoces,
  soporteVoz,
  textoStockBajo,
} from '@/lib/voz';

interface StockBajo {
  id: number;
  producto_id: number;
  nombre: string;
  cantidad: number | string;
  cantidad_minima: number | string;
  faltante: number | string;
}

interface SolicitudPendiente {
  id: number;
  producto_id: number;
  producto: string;
  nombre_contacto: string | null;
  telefono_contacto: string | null;
  cantidad: number | string;
  creado_en: string;
}

interface Alertas {
  stockBajo: StockBajo[];
  solicitudesPendientes?: SolicitudPendiente[];
}

const CLAVE_SONIDO = 'prolimac:alerta-stock:sonido';
const CLAVE_VOZ = 'prolimac:alerta-stock:voz';

function numero(valor: unknown) {
  const n = Number(valor ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function hace(valor: string) {
  const fecha = new Date(valor).getTime();
  if (!Number.isFinite(fecha)) return '';
  const minutos = Math.max(0, Math.floor((Date.now() - fecha) / 60_000));
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  return `hace ${Math.floor(horas / 24)} d`;
}

export default function AlertasStock() {
  const [abierto, setAbierto] = useState(false);
  const [stock, setStock] = useState<StockBajo[]>([]);
  const [solicitudes, setSolicitudes] = useState<SolicitudPendiente[]>([]);
  const [nuevoMensaje, setNuevoMensaje] = useState('');
  const [sonido, setSonido] = useState(true);
  const [voz, setVoz] = useState(true);
  const [vozDisponible, setVozDisponible] = useState(false);
  const [audioBloqueado, setAudioBloqueado] = useState(false);
  const [cargando, setCargando] = useState(false);

  const sonidoRef = useRef(true);
  const vozRef = useRef(true);
  const audioRef = useRef<AudioContext | null>(null);
  const stockPrevios = useRef<Set<number> | null>(null);
  const solicitudesPrevias = useRef<Set<number> | null>(null);
  const vozSesionRef = useRef(false);

  useEffect(() => {
    setVozDisponible(soporteVoz());
    prepararVoces();
    try {
      const guardado = localStorage.getItem(CLAVE_SONIDO);
      if (guardado === '0') {
        setSonido(false);
        sonidoRef.current = false;
      }
      const vozGuardada = localStorage.getItem(CLAVE_VOZ);
      if (vozGuardada === '0') {
        setVoz(false);
        vozRef.current = false;
      }
    } catch {
      // Sin localStorage se mantienen sonido y voz activos.
    }
  }, []);

  const reproducir = useCallback(async (forzar = false) => {
    if (!forzar && !sonidoRef.current) return;
    if (typeof window === 'undefined') return;

    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;

      if (!audioRef.current) audioRef.current = new Ctor();
      const contexto = audioRef.current;
      if (contexto.state === 'suspended') await contexto.resume();

      const inicio = contexto.currentTime;
      [0, 0.24].forEach((desfase, indice) => {
        const oscilador = contexto.createOscillator();
        const ganancia = contexto.createGain();
        oscilador.type = 'sine';
        oscilador.frequency.value = indice === 0 ? 880 : 660;
        ganancia.gain.setValueAtTime(0, inicio + desfase);
        ganancia.gain.linearRampToValueAtTime(0.16, inicio + desfase + 0.02);
        ganancia.gain.exponentialRampToValueAtTime(
          0.001,
          inicio + desfase + 0.2,
        );
        oscilador.connect(ganancia);
        ganancia.connect(contexto.destination);
        oscilador.start(inicio + desfase);
        oscilador.stop(inicio + desfase + 0.22);
      });
      setAudioBloqueado(false);
    } catch {
      setAudioBloqueado(true);
    }
  }, []);

  const avisarPorVoz = useCallback(
    (lista: StockBajo[], forzar = false) => {
      if (!soporteVoz()) return;
      if (!forzar && !vozRef.current) return;
      hablar(textoStockBajo(lista));
    },
    [],
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const { data } = await api.get<Alertas>('/notificaciones');
      const listaStock = Array.isArray(data?.stockBajo) ? data.stockBajo : [];
      const listaSolicitudes = Array.isArray(data?.solicitudesPendientes)
        ? data.solicitudesPendientes
        : [];

      const idsStock = new Set(listaStock.map((item) => item.producto_id));
      const idsSolicitudes = new Set(listaSolicitudes.map((item) => item.id));

      const primeraCarga =
        stockPrevios.current === null || solicitudesPrevias.current === null;
      const nuevosStock = primeraCarga
        ? []
        : listaStock.filter(
            (item) => !stockPrevios.current?.has(item.producto_id),
          );
      const nuevasSolicitudes = primeraCarga
        ? []
        : listaSolicitudes.filter(
            (item) => !solicitudesPrevias.current?.has(item.id),
          );

      stockPrevios.current = idsStock;
      solicitudesPrevias.current = idsSolicitudes;
      setStock(listaStock);
      setSolicitudes(listaSolicitudes);

      if (nuevosStock.length > 0 || nuevasSolicitudes.length > 0) {
        const partes: string[] = [];
        if (nuevosStock.length > 0) {
          partes.push(
            `${nuevosStock.length} producto${nuevosStock.length === 1 ? '' : 's'} con stock bajo`,
          );
        }
        if (nuevasSolicitudes.length > 0) {
          partes.push(
            `${nuevasSolicitudes.length} cliente${nuevasSolicitudes.length === 1 ? '' : 's'} busca${nuevasSolicitudes.length === 1 ? '' : 'n'} un producto`,
          );
        }
        setNuevoMensaje(partes.join(' · '));
        setAbierto(true);
        void reproducir();
        if (nuevosStock.length > 0) {
          // El asistente interno escucha este evento para dejar la alerta en el
          // chat; la voz la reproduce este panel para no duplicar el audio.
          window.dispatchEvent(
            new CustomEvent('prolimac:stock-bajo', {
              detail: { productos: nuevosStock, total: listaStock.length },
            }),
          );
          avisarPorVoz(nuevosStock);
        }
      }

      if (primeraCarga && listaStock.length > 0) {
        setNuevoMensaje(
          `${listaStock.length} producto${listaStock.length === 1 ? '' : 's'} en o por debajo del mínimo`,
        );

        // Al entrar (admin/inventario) se anuncia el estado del stock una vez
        // por montaje del panel (al entrar al sistema), respetando la preferencia.
        let vozHabilitada = vozRef.current;
        try {
          vozHabilitada = localStorage.getItem(CLAVE_VOZ) !== '0';
        } catch {
          // Si el navegador bloquea storage, usamos el estado en memoria.
        }
        if (vozHabilitada && !vozSesionRef.current) {
          vozSesionRef.current = true;
          window.setTimeout(() => {
            avisarPorVoz(listaStock, true);
          }, 400);
        }
      }
    } catch {
      // Sin conexión: se conserva la última alerta visible.
    } finally {
      setCargando(false);
    }
  }, [reproducir, avisarPorVoz]);

  useEffect(() => {
    void cargar();
    const temporizador = window.setInterval(() => void cargar(), 60_000);
    const alVolver = () => {
      if (document.visibilityState === 'visible') void cargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.clearInterval(temporizador);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [cargar]);

  const alternarSonido = () => {
    const siguiente = !sonido;
    setSonido(siguiente);
    sonidoRef.current = siguiente;
    try {
      localStorage.setItem(CLAVE_SONIDO, siguiente ? '1' : '0');
    } catch {
      // Preferencia sólo en memoria si el navegador lo impide.
    }
    if (siguiente) {
      void reproducir(true);
    }
  };

  const alternarVoz = () => {
    const siguiente = !voz;
    setVoz(siguiente);
    vozRef.current = siguiente;
    try {
      localStorage.setItem(CLAVE_VOZ, siguiente ? '1' : '0');
    } catch {
      // Preferencia sólo en memoria si el navegador lo impide.
    }
    if (siguiente) {
      // El clic del usuario habilita la síntesis de voz en el navegador.
      avisarPorVoz(stock, true);
    } else {
      detenerVoz();
    }
  };

  const total = stock.length + solicitudes.length;

  return (
    <div className="relative z-[1200] flex flex-col items-end">
      {abierto && (
        <section
          className="absolute right-0 top-[calc(100%+0.6rem)] z-[1201] max-h-[min(72vh,600px)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-[1.75rem] border border-prolimal-ink-900/10 bg-card shadow-[0_36px_90px_-45px_rgba(11,37,32,0.65)] dark:border-prolimal-sand-100/10 dark:bg-card-dark"
          aria-label="Alertas de stock y reposición"
        >
          <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-prolimal-ink-900/5 bg-card/95 px-4 py-3 backdrop-blur dark:border-prolimal-sand-100/10 dark:bg-card-dark/95">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/30 dark:text-prolimal-red-300">
              <BellRing className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-prolimal-ink-900 dark:text-prolimal-sand-50">
                Alertas de stock
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                {total === 0 ? 'Todo en orden' : `${total} aviso${total === 1 ? '' : 's'} activo${total === 1 ? '' : 's'}`}
              </p>
            </div>
            <button
              type="button"
              onClick={alternarSonido}
              aria-label={sonido ? 'Silenciar alertas' : 'Activar sonido de alertas'}
              aria-pressed={sonido}
              className={`rounded-full p-2 transition-colors ${
                sonido
                  ? 'bg-prolimal-teal-100 text-prolimal-teal-700 dark:bg-prolimal-teal-900/40 dark:text-prolimal-teal-200'
                  : 'bg-prolimal-sand-100 text-prolimal-ink-400 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-300'
              }`}
            >
              {sonido ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
            {vozDisponible && (
              <button
                type="button"
                onClick={alternarVoz}
                aria-label={
                  voz
                    ? 'Silenciar voz del almacén'
                    : 'Activar voz del almacén'
                }
                aria-pressed={voz}
                title="Voz del almacén"
                className={`rounded-full p-2 transition-colors ${
                  voz
                    ? 'bg-prolimal-orange-100 text-prolimal-orange-700 dark:bg-prolimal-orange-900/40 dark:text-prolimal-orange-200'
                    : 'bg-prolimal-sand-100 text-prolimal-ink-400 dark:bg-prolimal-ink-800 dark:text-prolimal-ink-300'
                }`}
              >
                <Speech className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void cargar()}
              aria-label="Actualizar alertas"
              className="rounded-full p-2 text-prolimal-ink-400 transition-colors hover:bg-prolimal-sand-100 dark:text-prolimal-ink-300 dark:hover:bg-prolimal-ink-800"
            >
              <RefreshCw
                className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar alertas"
              className="rounded-full p-2 text-prolimal-ink-400 transition-colors hover:bg-prolimal-sand-100 dark:text-prolimal-ink-300 dark:hover:bg-prolimal-ink-800"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {audioBloqueado && sonido && (
            <button
              type="button"
              onClick={() => void reproducir(true)}
              className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-2 rounded-xl border border-prolimal-orange-300/50 bg-prolimal-orange-50 px-3 py-2 text-left text-[11px] font-semibold text-prolimal-orange-800 dark:border-prolimal-orange-700/40 dark:bg-prolimal-orange-900/20 dark:text-prolimal-orange-200"
            >
              <Volume2 className="h-4 w-4 shrink-0" />
              El navegador bloqueó el audio. Tocá acá para activarlo.
            </button>
          )}

          {nuevoMensaje && (
            <div className="mx-4 mt-3 rounded-xl bg-prolimal-red-50 px-3 py-2 text-[11px] font-bold text-prolimal-red-700 dark:bg-prolimal-red-900/25 dark:text-prolimal-red-200">
              {nuevoMensaje}
            </div>
          )}

          {vozDisponible && stock.length > 0 && (
            <button
              type="button"
              onClick={() => avisarPorVoz(stock, true)}
              className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center justify-center gap-2 rounded-xl bg-prolimal-orange-600 px-3 py-2.5 text-[11px] font-bold text-white transition-colors hover:bg-prolimal-orange-700 dark:bg-prolimal-orange-300 dark:text-prolimal-orange-950 dark:hover:bg-prolimal-orange-200"
            >
              <Megaphone className="h-4 w-4 shrink-0" />
              Avisar al almacén por voz
            </button>
          )}

          <div className="p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
              Stock bajo o agotado
            </p>
            <div className="mt-2 space-y-2">
              {stock.length === 0 && (
                <p className="rounded-xl bg-prolimal-sand-50 px-3 py-4 text-center text-xs font-medium text-prolimal-ink-400 dark:bg-prolimal-ink-800/60 dark:text-prolimal-ink-300">
                  Ningún producto por debajo del mínimo.
                </p>
              )}
              {stock.map((item) => (
                <Link
                  key={item.id}
                  href="/admin/reabastecimiento"
                  className="flex items-center gap-3 rounded-xl border border-prolimal-ink-900/5 bg-prolimal-sand-50/70 px-3 py-2.5 transition-colors hover:border-prolimal-teal-500/40 dark:border-prolimal-sand-100/5 dark:bg-prolimal-ink-800/40"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold ${
                      numero(item.cantidad) <= 0
                        ? 'bg-prolimal-red-100 text-prolimal-red-700 dark:bg-prolimal-red-900/40 dark:text-prolimal-red-200'
                        : 'bg-prolimal-orange-100 text-prolimal-orange-800 dark:bg-prolimal-orange-900/30 dark:text-prolimal-orange-200'
                    }`}
                  >
                    {numero(item.cantidad)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                      {item.nombre}
                    </span>
                    <span className="block text-[10px] font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
                      Mínimo {numero(item.cantidad_minima)} · faltan{' '}
                      {numero(item.faltante)}
                    </span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-prolimal-ink-300" />
                </Link>
              ))}
            </div>

            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
              Clientes buscando productos
            </p>
            <div className="mt-2 space-y-2">
              {solicitudes.length === 0 && (
                <p className="rounded-xl bg-prolimal-sand-50 px-3 py-4 text-center text-xs font-medium text-prolimal-ink-400 dark:bg-prolimal-ink-800/60 dark:text-prolimal-ink-300">
                  No hay avisos pendientes de clientes.
                </p>
              )}
              {solicitudes.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-prolimal-ink-900/5 bg-prolimal-sand-50/70 px-3 py-2.5 dark:border-prolimal-sand-100/5 dark:bg-prolimal-ink-800/40"
                >
                  <p className="text-xs font-bold text-prolimal-ink-800 dark:text-prolimal-sand-50">
                    {item.producto}
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium text-prolimal-ink-500 dark:text-prolimal-ink-300">
                    {item.nombre_contacto || 'Cliente sin nombre'}
                    {item.telefono_contacto
                      ? ` · ${item.telefono_contacto}`
                      : ''}{' '}
                    · {numero(item.cantidad)} uds. · {hace(item.creado_en)}
                  </p>
                </div>
              ))}
            </div>

            <Link
              href="/admin/reabastecimiento"
              className="mt-4 flex items-center justify-center gap-2 rounded-full bg-prolimal-ink-900 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-prolimal-sand-50 transition-colors hover:bg-prolimal-teal-700 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900"
            >
              <PackageSearch className="h-3.5 w-3.5" />
              Generar reabastecimiento
            </Link>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setAbierto((valor) => !valor)}
        aria-expanded={abierto}
        aria-label="Abrir alertas de stock"
        className={`relative flex h-11 w-11 items-center justify-center rounded-full shadow-[0_20px_50px_-20px_rgba(11,37,32,0.65)] ring-2 transition-transform hover:-translate-y-0.5 ${
          total > 0
            ? 'bg-prolimal-red-600 text-white ring-prolimal-red-300/50 dark:bg-prolimal-red-500'
            : 'bg-prolimal-ink-900 text-prolimal-sand-50 ring-prolimal-teal-400/40 dark:bg-prolimal-sand-100 dark:text-prolimal-ink-900'
        }`}
      >
        {total > 0 && (
          <span className="absolute inset-0 animate-ping rounded-full bg-prolimal-red-500/25" />
        )}
        <BellRing className="relative h-5 w-5" />
        {total > 0 && (
          <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-prolimal-ink-900 px-1 text-[10px] font-extrabold text-white dark:border-prolimal-ink-900 dark:bg-prolimal-sand-50 dark:text-prolimal-ink-900">
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>
    </div>
  );
}
