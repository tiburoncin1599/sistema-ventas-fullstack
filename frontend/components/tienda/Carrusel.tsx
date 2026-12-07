'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

interface CarruselProps {
  children: ReactNode;
  etiqueta: string;
  className?: string;
  /** Activa el desplazamiento automático continuo. */
  autoplay?: boolean;
  /** Velocidad del desplazamiento continuo, en píxeles por segundo. */
  velocidad?: number;
}

/**
 * Carrusel horizontal infinito: el contenido se duplica y el scroll avanza de
 * forma continua, saltando de una copia a la otra sin cortes. Mantiene flechas,
 * arrastre con mouse, swipe táctil y un botón de pausa.
 *
 * Los hijos deben traer su propio ancho (en `cqw`) y `shrink-0`, para que las
 * dos copias midan exactamente lo mismo.
 */
export default function Carrusel({
  children,
  etiqueta,
  className = '',
  autoplay = true,
  velocidad = 45,
}: CarruselProps) {
  const pistaRef = useRef<HTMLDivElement | null>(null);
  const grupoRef = useRef<HTMLDivElement | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [automatico, setAutomatico] = useState(autoplay);
  const tipoPuntero = useRef<'mouse' | 'otro'>('mouse');
  const arrastre = useRef({ x: 0, left: 0, movido: false });
  const mitadRef = useRef(0);

  // Se mide una sola copia del contenido para saber cuándo reiniciar el bucle.
  useEffect(() => {
    const grupo = grupoRef.current;
    if (!grupo) return;
    const actualizar = () => {
      mitadRef.current = grupo.getBoundingClientRect().width;
    };
    actualizar();
    const observador = new ResizeObserver(actualizar);
    observador.observe(grupo);
    window.addEventListener('resize', actualizar);
    return () => {
      observador.disconnect();
      window.removeEventListener('resize', actualizar);
    };
  }, [children]);

  const normalizar = useCallback((valor: number) => {
    const mitad = mitadRef.current;
    if (mitad <= 0) return valor;
    const resto = valor % mitad;
    return resto < 0 ? resto + mitad : resto;
  }, []);

  // Desplazamiento continuo: avanza el scroll y, al llegar al inicio de la
  // segunda copia, vuelve a la primera sin que se note el salto.
  useEffect(() => {
    if (!automatico || arrastrando || pausado) return;
    const pista = pistaRef.current;
    if (!pista) return;

    let anterior = performance.now();
    let frame = 0;

    const animar = (tiempo: number) => {
      const delta = Math.min(tiempo - anterior, 100);
      anterior = tiempo;
      if (!document.hidden && mitadRef.current > 0) {
        pista.scrollLeft = normalizar(pista.scrollLeft + (velocidad * delta) / 1000);
      }
      frame = requestAnimationFrame(animar);
    };

    frame = requestAnimationFrame(animar);
    return () => cancelAnimationFrame(frame);
  }, [automatico, arrastrando, pausado, velocidad, normalizar]);

  // Arrastre con mouse. En táctil se pausa el autoplay y se deja el swipe nativo.
  useEffect(() => {
    if (!arrastrando) return;

    const moverRaton = (evento: PointerEvent) => {
      if (tipoPuntero.current !== 'mouse') return;
      const pista = pistaRef.current;
      if (!pista) return;
      const desplazamiento = evento.clientX - arrastre.current.x;
      if (Math.abs(desplazamiento) > 4) arrastre.current.movido = true;
      pista.scrollLeft = normalizar(arrastre.current.left - desplazamiento);
    };

    const soltar = () => {
      setArrastrando(false);
      // Se libera después del click para poder descartar el clic del arrastre.
      window.setTimeout(() => {
        arrastre.current.movido = false;
      }, 0);
    };

    window.addEventListener('pointermove', moverRaton);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    return () => {
      window.removeEventListener('pointermove', moverRaton);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
  }, [arrastrando, normalizar]);

  const mover = (direccion: 1 | -1) => {
    const pista = pistaRef.current;
    const primero = grupoRef.current?.firstElementChild as HTMLElement | null;
    if (!pista) return;
    const paso = primero
      ? primero.getBoundingClientRect().width + 20
      : pista.clientWidth * 0.8;
    const destino = normalizar(pista.scrollLeft + direccion * paso);
    pista.scrollTo({
      left: destino,
      behavior: automatico ? 'auto' : 'smooth',
    });
  };

  return (
    <div className={`relative ${className}`}>
      <div
        ref={pistaRef}
        role="region"
        aria-roledescription="carrusel"
        aria-label={etiqueta}
        onPointerDown={(evento) => {
          tipoPuntero.current = evento.pointerType === 'mouse' ? 'mouse' : 'otro';
          const pista = pistaRef.current;
          if (pista) {
            arrastre.current = {
              x: evento.clientX,
              left: pista.scrollLeft,
              movido: false,
            };
          }
          setArrastrando(true);
        }}
        onClickCapture={(evento) => {
          if (!arrastre.current.movido) return;
          evento.preventDefault();
          evento.stopPropagation();
          arrastre.current.movido = false;
        }}
        onFocusCapture={(evento) => {
          if (pistaRef.current?.contains(evento.target as Node)) setPausado(true);
        }}
        onBlurCapture={(evento) => {
          const destino = evento.relatedTarget as Node | null;
          if (!destino || !pistaRef.current?.contains(destino)) setPausado(false);
        }}
        onDragStart={(evento) => evento.preventDefault()}
        className={`scrollbar-hide flex select-none overflow-x-auto overscroll-x-contain [container-type:inline-size] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          arrastrando ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div ref={grupoRef} className="flex shrink-0 gap-5 pr-5">
          {children}
        </div>
        <div className="flex shrink-0 gap-5 pr-5" aria-hidden="true" inert>
          {children}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => mover(-1)}
          aria-label="Anterior"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-prolimal-ink-900/15 bg-white/80 text-prolimal-ink-800 shadow-sm backdrop-blur transition-colors hover:border-prolimal-teal-500/50 hover:bg-prolimal-teal-50 hover:text-prolimal-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prolimal-teal-500 dark:border-prolimal-sand-100/15 dark:bg-prolimal-ink-800/70 dark:text-prolimal-sand-50 dark:hover:border-prolimal-teal-400/40 dark:hover:bg-prolimal-teal-900/25 dark:hover:text-prolimal-teal-300"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => mover(1)}
          aria-label="Siguiente"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-prolimal-ink-900/15 bg-white/80 text-prolimal-ink-800 shadow-sm backdrop-blur transition-colors hover:border-prolimal-teal-500/50 hover:bg-prolimal-teal-50 hover:text-prolimal-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prolimal-teal-500 dark:border-prolimal-sand-100/15 dark:bg-prolimal-ink-800/70 dark:text-prolimal-sand-50 dark:hover:border-prolimal-teal-400/40 dark:hover:bg-prolimal-teal-900/25 dark:hover:text-prolimal-teal-300"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
        {autoplay && (
          <button
            type="button"
            onClick={() => setAutomatico((valor) => !valor)}
            aria-label={automatico ? 'Pausar movimiento automático' : 'Reanudar movimiento automático'}
            title={automatico ? 'Pausar' : 'Reanudar'}
            className="ml-1 flex h-10 w-10 items-center justify-center rounded-full text-prolimal-ink-500 transition-colors hover:bg-prolimal-sand-100 hover:text-prolimal-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prolimal-teal-500 dark:text-prolimal-ink-300 dark:hover:bg-prolimal-ink-800 dark:hover:text-prolimal-sand-50"
          >
            {automatico ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
