'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { centroDistrito } from '@/lib/distritos';
import { formatCurrency } from '@/lib/utils';

export interface ZonaMapa {
  distrito: string;
  total_pedidos: number;
  total_vendido: number;
  clientes: number;
}

interface Props {
  zonas: ZonaMapa[];
  seleccionado?: string | null;
  onSelect?: (distrito: string) => void;
  altura?: string;
}

function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (caracter) => {
    const mapa: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return mapa[caracter];
  });
}

export default function MapaDistritos({
  zonas,
  seleccionado,
  onSelect,
  altura = 'h-[420px]',
}: Props) {
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const capaRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const contenedor = contenedorRef.current;
    if (!contenedor || mapaRef.current) return;
    const mapa = L.map(contenedor, {
      center: [-17.402672, -66.152155], // Mercado La Pampa
      zoom: 13,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(mapa);
    capaRef.current = L.layerGroup().addTo(mapa);
    mapaRef.current = mapa;
    const timer = window.setTimeout(() => mapa.invalidateSize(), 80);
    return () => {
      window.clearTimeout(timer);
      capaRef.current = null;
      mapaRef.current = null;
      try {
        mapa.remove();
      } catch {
        /* noop */
      }
    };
  }, []);

  useEffect(() => {
    const mapa = mapaRef.current;
    const capa = capaRef.current;
    if (!mapa || !capa) return;
    capa.clearLayers();
    if (zonas.length === 0) return;

    const maximo = Math.max(
      ...zonas.map((zona) => Number(zona.total_vendido) || 0),
      1,
    );
    const puntos: L.LatLngExpression[] = [];

    zonas.forEach((zona, indice) => {
      const centro = centroDistrito(zona.distrito, indice);
      puntos.push([centro.lat, centro.lng]);
      const proporcion = Math.max(
        (Number(zona.total_vendido) || 0) / maximo,
        0,
      );
      const radio = 12 + Math.sqrt(proporcion) * 22;
      const activo = seleccionado === zona.distrito;
      const marcador = L.circleMarker([centro.lat, centro.lng], {
        radius: radio,
        color: activo ? '#0f766e' : '#1A3C6E',
        weight: activo ? 3 : 2,
        fillColor: activo ? '#14b8a6' : '#2563eb',
        fillOpacity: activo ? 0.55 : 0.35,
      }).addTo(capa);

      marcador.bindPopup(
        `<div style="min-width:170px;font-family:inherit">
          <strong style="font-size:13px">${escapar(zona.distrito)}</strong>
          <div style="margin-top:6px;font-size:12px;line-height:1.55">
            <div>Ventas: <strong>${escapar(formatCurrency(zona.total_vendido))}</strong></div>
            <div>Pedidos: <strong>${zona.total_pedidos}</strong></div>
            <div>Clientes: <strong>${zona.clientes}</strong></div>
          </div>
        </div>`,
      );
      marcador.on('click', () => onSelectRef.current?.(zona.distrito));
    });

    if (puntos.length === 1) {
      mapa.setView(puntos[0], 13);
    } else {
      mapa.fitBounds(L.latLngBounds(puntos).pad(0.2));
    }
  }, [zonas, seleccionado]);

  return (
    <div
      ref={contenedorRef}
      className={`${altura} w-full rounded-[1.6rem] border border-prolimal-ink-900/10 bg-prolimal-sand-100 dark:border-prolimal-sand-100/10 dark:bg-prolimal-ink-800`}
      role="img"
      aria-label="Mapa de zonas con ventas y clientes"
    />
  );
}
