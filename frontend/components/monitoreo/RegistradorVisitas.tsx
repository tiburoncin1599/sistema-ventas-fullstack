'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api';

/** Rutas de autenticación: no tiene sentido registrarlas como actividad. */
const RUTAS_IGNORADAS = ['/auth', '/ventas/login'];

/**
 * Registra en el backend la pantalla que abrió cada usuario autenticado.
 *
 * Es un componente invisible montado en el layout raíz. Si falla la petición
 * (red, sesión vencida, throttle) se ignora por completo: el monitoreo nunca
 * debe afectar la navegación ni mostrar errores al usuario.
 */
export default function RegistradorVisitas() {
  const pathname = usePathname();
  const ultimaEnviada = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname) return;
    if (RUTAS_IGNORADAS.some((ruta) => pathname.startsWith(ruta))) return;
    if (typeof window === 'undefined') return;
    if (!window.localStorage.getItem('token')) return;

    // `document.title` se actualiza después del render de la nueva ruta.
    const temporizador = window.setTimeout(() => {
      if (ultimaEnviada.current === pathname) return;
      ultimaEnviada.current = pathname;

      api
        .post('/monitoreo/visitas', {
          ruta: pathname,
          titulo: document.title || pathname,
        })
        .catch(() => {
          // Silencioso a propósito: es telemetría de uso, no una acción crítica.
        });
    }, 250);

    return () => window.clearTimeout(temporizador);
  }, [pathname]);

  return null;
}
