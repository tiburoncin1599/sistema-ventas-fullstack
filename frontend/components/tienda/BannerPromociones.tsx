'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BadgePercent, CalendarDays } from 'lucide-react';
import { API_URL } from '@/lib/api';
import { usePromociones } from '@/components/tienda/PromocionesProvider';

function fechaCorta(valor: string) {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '';
  return fecha.toLocaleDateString('es-BO', {
    day: '2-digit',
    month: 'short',
  });
}

export default function BannerPromociones() {
  const { promociones } = usePromociones();
  const [indicePromo, setIndicePromo] = useState(0);
  const [fallos, setFallos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setIndicePromo(0);
  }, [promociones.length]);

  useEffect(() => {
    if (promociones.length <= 1) return;
    const id = window.setInterval(() => {
      setIndicePromo((prev) => (prev + 1) % promociones.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [promociones.length]);

  if (promociones.length === 0) return null;

  const promo = promociones[indicePromo] ?? promociones[0];
  const objetivo =
    promo.alcance === 'PRODUCTO'
      ? promo.producto?.nombre
      : promo.categoria?.nombre;
  const descuento = Number(promo.descuento_porcentaje).toFixed(
    Number(promo.descuento_porcentaje) % 1 === 0 ? 0 : 2,
  );
  const texto =
    promo.banner_texto?.trim() ||
    `Hasta ${descuento}% de descuento${objetivo ? ` en ${objetivo}` : ''}`;
  const bannerGuardado = promo.banner_url?.trim().replace(/^["']+|["']+$/g, '') || '';
  const bannerUrls = bannerGuardado
    ? bannerGuardado
        .split(',')
        .map((u: string) => u.trim())
        .filter((u: string) => u)
    : [];
  const imagenSrc = bannerUrls[0]
    ? bannerUrls[0].startsWith('http')
      ? bannerUrls[0]
      : `${API_URL}${bannerUrls[0]}`
    : '';
  const fallo = fallos[imagenSrc];

  const destino =
    promo.alcance === 'PRODUCTO' && promo.producto_id
      ? `/productos/${promo.producto_id}`
      : promo.categoria_id
        ? `/productos?categoria=${promo.categoria_id}`
        : '/productos';

  const cambiarPromo = (direccion: 1 | -1) => {
    setIndicePromo((prev) => (prev + direccion + promociones.length) % promociones.length);
  };

  return (
    <section className="border-b border-prolimal-ink-900/10 bg-prolimal-coral-500/10 px-4 py-6 dark:border-prolimal-sand-100/10 dark:bg-prolimal-coral-900/15 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="group relative overflow-hidden rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-3 shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark sm:p-4">
          <div className="relative aspect-[5/3] overflow-hidden rounded-[1.55rem] bg-prolimal-sand-100 dark:bg-prolimal-ink-800 sm:aspect-[16/7]">
            <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-prolimal-teal-200/55 blur-2xl transition-transform duration-500 group-hover:scale-125 dark:bg-prolimal-teal-700/20" />
            <div className="absolute inset-x-6 bottom-5 h-10 rounded-full bg-prolimal-ink-900/10 blur-xl dark:bg-black/30" />

            {imagenSrc && !fallo ? (
              <div className="absolute inset-0 flex items-center justify-center p-3 sm:p-6">
                <img
                  src={imagenSrc}
                  alt={texto}
                  className="h-full w-full object-contain drop-shadow-[0_24px_30px_rgba(11,37,32,0.18)] transition-transform duration-500 group-hover:scale-[1.03]"
                  onError={() => setFallos((prev) => ({ ...prev, [imagenSrc]: true }))}
                />
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-prolimal-teal-100 to-prolimal-coral-100 dark:from-prolimal-teal-900/40 dark:to-prolimal-coral-900/30">
                <span className="prolimal-display text-center text-3xl italic text-prolimal-ink-900 dark:text-prolimal-sand-50 sm:text-5xl">
                  {texto}
                </span>
              </div>
            )}

            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-500 shadow-sm backdrop-blur dark:bg-prolimal-ink-900/80 dark:text-prolimal-sand-100 sm:left-5 sm:top-5">
              Promoción
            </span>
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-prolimal-coral-500 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.1em] text-white shadow-sm sm:right-5 sm:top-5">
              <BadgePercent className="h-3 w-3" />
              -{descuento}%
            </span>

            {promociones.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Promoción anterior"
                  onClick={() => cambiarPromo(-1)}
                  className="absolute left-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-prolimal-ink-800 shadow-sm backdrop-blur transition-colors hover:bg-white sm:left-4 sm:h-10 sm:w-10"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                    <path d="m15 18-6-6 6-6"></path>
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Promoción siguiente"
                  onClick={() => cambiarPromo(1)}
                  className="absolute right-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-prolimal-ink-800 shadow-sm backdrop-blur transition-colors hover:bg-white sm:right-4 sm:h-10 sm:w-10"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
                    <path d="m9 18 6-6-6-6"></path>
                  </svg>
                </button>
              </>
            )}
          </div>

          <div className="flex flex-col gap-4 px-2 pb-1 pt-5 sm:flex-row sm:items-end sm:justify-between sm:px-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                {promo.nombre}
              </p>
              <h2 className="prolimal-display mt-1 text-2xl leading-tight tracking-[-0.02em] text-prolimal-ink-900 dark:text-prolimal-sand-50 sm:text-3xl">
                {texto}
              </h2>
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
                <CalendarDays className="h-3.5 w-3.5" />
                Válida {fechaCorta(promo.fecha_inicio)} - {fechaCorta(promo.fecha_fin)}
              </p>
            </div>

            <Link
              href={destino}
              aria-label={`Ver promoción ${promo.nombre}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-prolimal-ink-900 text-prolimal-sand-50 transition-all duration-300 group-hover:bg-prolimal-teal-600 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900 dark:group-hover:bg-prolimal-teal-300 sm:h-12 sm:w-12"
            >
              <ArrowUpRight className="h-5 w-5 transition-transform group-hover:rotate-45" />
            </Link>
          </div>

          {promociones.length > 1 && (
            <div className="mt-4 flex justify-center gap-1.5">
              {promociones.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  aria-label={`Ver promoción ${idx + 1}`}
                  onClick={() => setIndicePromo(idx)}
                  className={`h-1.5 rounded-full transition-all ${idx === indicePromo ? 'w-8 bg-prolimal-teal-700 dark:bg-prolimal-teal-300' : 'w-2 bg-prolimal-ink-900/20 dark:bg-prolimal-sand-100/25'}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}