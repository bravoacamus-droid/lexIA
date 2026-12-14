/**
 * El expediente del requerimiento en blanco y los nombres de las fuentes.
 * Aparte de los esquemas (`tipos.ts`) para que la pantalla no cargue zod.
 */
import type { Expediente, ItemDeFichas } from './tipos';

export const FUENTES = ['FH', 'FT', 'DIC', 'CEAM'] as const;
export type Fuente = (typeof FUENTES)[number];

export const NOMBRE_DE_FUENTE: Record<Fuente, string> = {
  FH: 'Ficha de homologación',
  FT: 'Ficha técnica',
  DIC: 'Documento de información complementaria',
  CEAM: 'Ficha-producto de catálogo',
};

export const nuevoItem = (n = 1): ItemDeFichas => ({
  id: `i${n}`,
  nombre: '',
  cantidad: '',
  unidad: '',
  resultados: {},
  decisiones: {},
});

export const expedienteVacio = (via: Expediente['via'] = null): Expediente => ({
  via,
  objeto: null,
  tipo: null,
  que: '',
  paraQue: '',
  resultado: '',
  area: '',
  monto: '',
  lugar: '',
  plazo: '',
  detalle: '',
  respuesta: '',
  items: [nuevoItem()],
  historial: [],
});
