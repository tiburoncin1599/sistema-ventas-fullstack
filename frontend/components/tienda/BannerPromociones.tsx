'use client';

import Link from 'next/link';
import { ArrowRight, BadgePercent, Clock } from 'lucide-react';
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
  if (promociones.length === 0) return null;

  const promo = promociones[0];
  const destino =
    promo.alcance === 'PRODUCTO' && promo.producto_id
      ? `/productos/${promo.producto_id}`
      : promo.categoria_id
        ? `/productos?categoria=${promo.categoria_id}`
        : '/productos';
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
  const bannerUrl = promo.banner_url?.trim()
    ? /^https?:\/\//i.test(promo.banner_url)
      ? promo.banner_url
      : `${API_URL}${promo.banner_url}`
    : '';

  return (
    <section className="border-b border-prolimal-ink-900/10 bg-prolimal-coral-500/10 px-4 py-5 dark:border-prolimal-sand-100/10 dark:bg-prolimal-coral-900/15 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 overflow-hidden rounded-[1.75rem] border border-prolimal-coral-500/25 bg-card shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-coral-400/20 dark:bg-card-dark sm:flex-row sm:items-center">
        {bannerUrl && (
          <img
            src={bannerUrl}
            alt={texto}
            className="h-32 w-full object-cover sm:h-28 sm:w-48 sm:shrink-0"
          />
        )}
        <div className="flex flex-1 flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-prolimal-coral-700 dark:text-prolimal-coral-300">
              <BadgePercent className="h-3.5 w-3.5" />
              Promoción vigente
            </p>
            <p className="mt-1 text-lg font-extrabold tracking-[-0.03em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
              {texto}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-prolimal-ink-500 dark:text-prolimal-ink-200">
              <Clock className="h-3 w-3" />
              {promo.nombre} · hasta el {fechaCorta(promo.fecha_fin)}
            </p>
          </div>
          <Link
            href={destino}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-prolimal-ink-900 px-5 py-3 text-xs font-extrabold text-prolimal-sand-50 transition-colors hover:bg-prolimal-teal-700 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900 dark:hover:bg-prolimal-teal-300"
          >
            Aprovechar
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
