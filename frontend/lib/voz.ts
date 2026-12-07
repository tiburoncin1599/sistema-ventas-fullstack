/**
 * Voz del sistema para avisos internos (almacén y asistente).
 * Usa la Web Speech API del navegador; no requiere backend ni audio externo.
 */

export interface OpcionesVoz {
  /** Corta lo que se esté diciendo antes de empezar (por defecto sí). */
  interrumpir?: boolean;
  /** Velocidad de lectura: 1 es normal. */
  ritmo?: number;
  /** Tono de la voz: 1 es normal. */
  tono?: number;
  /** Volumen entre 0 y 1. */
  volumen?: number;
}

let vocesCache: SpeechSynthesisVoice[] = [];

export function soporteVoz(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  );
}

function cargarVoces(): SpeechSynthesisVoice[] {
  if (!soporteVoz()) return [];
  try {
    const voces = window.speechSynthesis.getVoices();
    if (voces.length > 0) vocesCache = voces;
  } catch {
    // Sin acceso a la lista se conserva la última conocida.
  }
  return vocesCache;
}

/** Prioriza español de Bolivia, luego latinoamericano, de España y cualquier `es`. */
export function elegirVozEspanol(): SpeechSynthesisVoice | null {
  const voces = cargarVoces();
  return (
    voces.find((v) => /^es[-_]BO$/i.test(v.lang)) ??
    voces.find((v) => /^es[-_]419$/i.test(v.lang)) ??
    voces.find((v) => /^es[-_]ES$/i.test(v.lang)) ??
    voces.find((v) => v.lang?.toLowerCase().startsWith('es')) ??
    null
  );
}

/** Precalienta la lista de voces (el navegador la carga de forma asíncrona). */
export function prepararVoces(): void {
  if (!soporteVoz()) return;
  cargarVoces();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', cargarVoces);
  } catch {
    // Navegadores antiguos: se reintenta al momento de hablar.
  }
}

/**
 * Lee un texto en voz alta. Devuelve `false` si el navegador no soporta voz o
 * si la llamada falla. No lanza excepciones: el aviso visual sigue funcionando.
 */
export function hablar(texto: string, opciones: OpcionesVoz = {}): boolean {
  const limpio = texto.trim();
  if (!limpio || !soporteVoz()) return false;

  try {
    const sintesis = window.speechSynthesis;
    if (opciones.interrumpir !== false) sintesis.cancel();
    if (sintesis.paused) sintesis.resume();

    const utterance = new SpeechSynthesisUtterance(limpio);
    const voz = elegirVozEspanol();
    if (voz) {
      utterance.voice = voz;
      utterance.lang = voz.lang;
    } else {
      utterance.lang = 'es-BO';
    }
    utterance.rate = opciones.ritmo ?? 1;
    utterance.pitch = opciones.tono ?? 1;
    utterance.volume = opciones.volumen ?? 1;

    sintesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function detenerVoz(): void {
  if (!soporteVoz()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Nada que hacer si el navegador no permite controlar la síntesis.
  }
}

/** Limpia viñetas, Markdown y símbolos para que la lectura suene natural. */
export function limpiarTextoParaVoz(texto: string): string {
  return texto
    .replace(/[*_`#>]/g, ' ')
    .replace(/[•·]/g, ', ')
    .replace(/[→➜]/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ProductoVoz {
  nombre: string;
  cantidad: number | string;
}

/** Mensaje breve y claro para el almacén cuando hay stock bajo. */
export function textoStockBajo(
  productos: ProductoVoz[],
  limite = 6,
): string {
  if (productos.length === 0) {
    return 'No hay productos con stock bajo. El inventario está en nivel normal.';
  }

  const total = productos.length;
  const nombres = productos.slice(0, limite).map((producto) => {
    const cantidad = Number(producto.cantidad ?? 0);
    return cantidad <= 0
      ? `${producto.nombre}, agotado`
      : `${producto.nombre}, quedan ${cantidad} unidades`;
  });
  const restantes = total - nombres.length;

  return (
    `Atención almacén. Hay ${total} producto${total === 1 ? '' : 's'} con stock bajo. ` +
    `Se requiere reabastecimiento. ${nombres.join('; ')}` +
    `${restantes > 0 ? `; y ${restantes} producto${restantes === 1 ? '' : 's'} más` : ''}.`
  );
}
