export interface CentroDistrito {
  lat: number;
  lng: number;
}

/** Punto de referencia por defecto: Mercado La Pampa (Cochabamba). */
export const CENTRO_DEFECTO: CentroDistrito = { lat: -17.42196, lng: -66.15462 };

/**
 * Centros aproximados por distrito/zona de Cochabamba y municipios cercanos.
 * La clave se compara normalizada (sin acentos, minúsculas) por coincidencia.
 */
const CENTROS: Array<[string, CentroDistrito]> = [
  // Municipios del área metropolitana
  ['colcapirhua', { lat: -17.3917, lng: -66.2319 }],
  ['quillacollo', { lat: -17.3923, lng: -66.2784 }],
  ['sacaba', { lat: -17.3975, lng: -66.0382 }],

  // Comunas / distritos (referencia aproximada)
  ['distrito 1', { lat: -17.356, lng: -66.136 }],
  ['distrito 2', { lat: -17.344, lng: -66.16 }],
  ['distrito 3', { lat: -17.365, lng: -66.175 }],
  ['distrito 4', { lat: -17.376, lng: -66.184 }],
  ['distrito 5', { lat: -17.418, lng: -66.122 }],
  ['distrito 6', { lat: -17.431, lng: -66.154 }],
  ['distrito 7', { lat: -17.451, lng: -66.132 }],
  ['distrito 8', { lat: -17.444, lng: -66.111 }],
  ['distrito 9', { lat: -17.465, lng: -66.16 }],
  ['distrito 10', { lat: -17.3935, lng: -66.157 }],
  ['distrito 11', { lat: -17.386, lng: -66.171 }],
  ['distrito 12', { lat: -17.379, lng: -66.152 }],
  ['distrito 13', { lat: -17.333, lng: -66.11 }],
  ['distrito 14', { lat: -17.453, lng: -66.17 }],
  ['distrito 15', { lat: -17.478, lng: -66.142 }],

  // Zonas / barrios conocidos
  ['mercado la pampa', { lat: -17.42196, lng: -66.15462 }],
  ['la pampa', { lat: -17.42196, lng: -66.15462 }],
  ['mercado la pampa', { lat: -17.402672, lng: -66.152155 }],
  ['la pampa', { lat: -17.402672, lng: -66.152155 }],
  ['casco viejo', { lat: -17.3935, lng: -66.157 }],
  ['centro', { lat: -17.3935, lng: -66.157 }],
  ['noroeste', { lat: -17.384, lng: -66.17 }],
  ['muyurina', { lat: -17.386, lng: -66.147 }],
  ['las cuadras', { lat: -17.398, lng: -66.168 }],
  ['sarco', { lat: -17.398, lng: -66.179 }],
  ['cala cala', { lat: -17.374, lng: -66.162 }],
  ['queru queru', { lat: -17.366, lng: -66.149 }],
  ['alto queru queru', { lat: -17.354, lng: -66.142 }],
  ['tupuraya', { lat: -17.381, lng: -66.14 }],
  ['hipodromo', { lat: -17.399, lng: -66.141 }],

  ['alto aranjuez', { lat: -17.353, lng: -66.128 }],
  ['mesadilla', { lat: -17.36, lng: -66.132 }],
  ['mayorazgo', { lat: -17.365, lng: -66.124 }],
  ['condebamba', { lat: -17.372, lng: -66.131 }],
  ['temporal pampa', { lat: -17.348, lng: -66.145 }],
  ['tunari', { lat: -17.332, lng: -66.135 }],

  ['sarcobamba', { lat: -17.365, lng: -66.178 }],
  ['chiquicollo', { lat: -17.358, lng: -66.19 }],
  ['la chimba', { lat: -17.374, lng: -66.195 }],
  ['villa busch', { lat: -17.382, lng: -66.187 }],
  ['cona cona', { lat: -17.389, lng: -66.196 }],
  ['coña coña', { lat: -17.389, lng: -66.196 }],

  ['la maica', { lat: -17.413, lng: -66.128 }],
  ['jaihuayco', { lat: -17.422, lng: -66.136 }],
  ['lacma', { lat: -17.43, lng: -66.122 }],
  ['ticti sud', { lat: -17.44, lng: -66.117 }],
  ['ushpa ushp', { lat: -17.445, lng: -66.108 }],
  ['valle hermoso oeste', { lat: -17.446, lng: -66.166 }],
  ['valle hermoso norte', { lat: -17.432, lng: -66.145 }],
  ['valle hermoso central', { lat: -17.439, lng: -66.145 }],
  ['valle hermoso', { lat: -17.437, lng: -66.146 }],

  ['alalay norte', { lat: -17.43, lng: -66.147 }],
  ['alalay sur', { lat: -17.446, lng: -66.15 }],
  ['villa sebastian pagador', { lat: -17.451, lng: -66.137 }],
  ['sebastian pagador', { lat: -17.451, lng: -66.137 }],

  ['tamborada', { lat: -17.458, lng: -66.154 }],
  ['pucarita', { lat: -17.463, lng: -66.165 }],
  ['1 de mayo', { lat: -17.468, lng: -66.152 }],
  ['1º de mayo', { lat: -17.468, lng: -66.152 }],
  ['1.º de mayo', { lat: -17.468, lng: -66.152 }],
  ['pucara grande', { lat: -17.474, lng: -66.158 }],
  ["k'ara k'ara", { lat: -17.472, lng: -66.136 }],
  ['kara kara', { lat: -17.472, lng: -66.136 }],
  ['arrumani', { lat: -17.482, lng: -66.148 }],
];

export function normalizarDistrito(valor: string): string {
  return valor
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Devuelve una coordenada aproximada para un distrito/zona de Cochabamba.
 * Si no hay coincidencia conocida, la distribuye de forma determinista
 * alrededor del centro de la ciudad para evitar superposición.
 */
export function centroDistrito(nombre: string, indice = 0): CentroDistrito {
  const clave = normalizarDistrito(nombre);

  for (const [claveCentro, coords] of CENTROS) {
    if (clave.includes(normalizarDistrito(claveCentro))) return coords;
  }

  const angulo = indice * 2.399963;
  const radio = 0.015 + (indice % 6) * 0.006;
  return {
    lat: CENTRO_DEFECTO.lat + Math.sin(angulo) * radio,
    lng: CENTRO_DEFECTO.lng + Math.cos(angulo) * radio,
  };
}

/**
 * Sugerencias para formularios (Cochabamba). Se usa en datalist: el usuario
 * puede elegir una opción o escribir otra zona libremente.
 */
export const DISTRITOS_SUGERIDOS = [
  // Municipios
  'Cochabamba - Casco Viejo (Centro)',
  'Colcapirhua',
  'Quillacollo',
  'Sacaba',
  // Adela Zamudio (D10, D11, D12)
  'Mercado La Pampa',
  'Cala Cala',
  'Queru Queru',
  'Tupuraya',
  'Hipódromo',
  'Sarco',
  'Muyurina',
  'Noroeste',
  'Las Cuadras',
  // Molle (D3, D4)
  'Sarcobamba',
  'La Chimba',
  'Villa Busch',
  'Coña Coña',
  'Chiquicollo',
  // Tunari (D1, D2, D13)
  'Mayorazgo',
  'Alto Queru Queru',
  'Condebamba',
  'Temporal Pampa',
  'Alto Aranjuez',
  'Mesadilla',
  // Alejo Calatayud (D5, D8)
  'La Maica',
  'Jaihuayco',
  'Lacma',
  'Ticti Sud',
  'Valle Hermoso',
  'Ushpa Ushpa',
  // Valle Hermoso (D6, D7, D14)
  'Alalay Norte',
  'Alalay Sur',
  'Villa Sebastián Pagador',
  'Valle Hermoso Norte',
  'Valle Hermoso Central',
  // Itocta (D9, D15)
  'Tamborada',
  'Pucarita',
  '1.º de Mayo',
  'Pucara Grande Norte',
  'Pucara Grande Sur',
  'Pucara Grande Oeste',
  'Valle Hermoso Oeste',
  "K'ara K'ara",
  'Arrumani',
  // Distritos (referencia)
  'Distrito 1',
  'Distrito 2',
  'Distrito 3',
  'Distrito 4',
  'Distrito 5',
  'Distrito 6',
  'Distrito 7',
  'Distrito 8',
  'Distrito 9',
  'Distrito 10',
  'Distrito 11',
  'Distrito 12',
  'Distrito 13',
  'Distrito 14',
  'Distrito 15',
];
