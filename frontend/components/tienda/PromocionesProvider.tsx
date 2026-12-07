'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '@/lib/api';
import type { Promocion } from '@/lib/promociones';

interface PromocionesContexto {
  promociones: Promocion[];
  cargando: boolean;
  recargar: () => void;
}

const Contexto = createContext<PromocionesContexto>({
  promociones: [],
  cargando: true,
  recargar: () => {},
});

export function PromocionesProvider({ children }: { children: ReactNode }) {
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    api
      .get<Promocion[]>('/promociones/activas')
      .then((res) => {
        if (activo) setPromociones(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (activo) setPromociones([]);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [version]);

  const valor = useMemo<PromocionesContexto>(
    () => ({
      promociones,
      cargando,
      recargar: () => setVersion((v) => v + 1),
    }),
    [promociones, cargando],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function usePromociones() {
  return useContext(Contexto);
}
