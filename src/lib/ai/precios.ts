/**
 * Lo que cobra Google por cada modelo, con la fecha desde la que rige.
 *
 * La tabla anterior decía US$ 0,075 y 0,30 por millón para Gemini 3.6 Flash:
 * diez veces menos que lo que se paga, y no contaba lo que el modelo
 * «piensa», que se cobra como salida. Por eso el panel decía centavos y
 * César veía en la cuenta de Google unos S/ 6 por evaluar un requerimiento
 * (reunión del 28/12/2026).
 *
 * Fuente: ai.google.dev/pricing, leída el 28/12/2026. **Agrega ahí cada
 * cambio** con su fecha: no borres el anterior, que lo ya gastado se cuenta
 * con el precio de su día. US$ por millón de tokens.
 */
export interface Precio {
  /** Desde qué día rige (hora de Lima). */
  desde: string;
  entrada: number;
  salida: number;
  /** Lo que ya estaba en la memoria del modelo. Sin dato, como entrada. */
  cache?: number;
}

export const PRECIOS: Record<string, Precio[]> = {
  'gemini-3.6-flash': [
    { desde: '2026-01-01', entrada: 0.75, salida: 3.75, cache: 0.075 },
    { desde: '2027-01-01', entrada: 1.5, salida: 7.5, cache: 0.15 },
  ],
  'gemini-3.5-flash-lite': [{ desde: '2026-01-01', entrada: 0.3, salida: 2.5, cache: 0.03 }],
  'gemini-2.5-flash-lite': [{ desde: '2026-01-01', entrada: 0.1, salida: 0.4 }],
  'gemini-embedding-001': [{ desde: '2026-01-01', entrada: 0.15, salida: 0 }],
};

/** La consulta por voz (Gemini Live), en US$ por minuto: lo que oye y lo que dice. */
export const VOZ_POR_MINUTO = { entrada: 0.005, salida: 0.018 };

export function precioDe(modelo: string, cuando = new Date()): Precio | null {
  const lista = PRECIOS[modelo];
  if (!lista) return null;
  const dia = cuando.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  return [...lista].reverse().find((p) => p.desde <= dia) ?? lista[0];
}

export interface Tokens {
  entrada: number;
  /** Con lo que el modelo pensó, que se cobra igual. */
  salida: number;
  /** De la entrada, cuánto ya estaba en la memoria del modelo. */
  cache?: number;
}

/** En millonésimas de dólar. `null` si el modelo no está en la tabla: no se inventa un cero. */
export function costoEnMicros(modelo: string, t: Tokens, cuando = new Date()): number | null {
  const p = precioDe(modelo, cuando);
  if (!p) return null;
  const cache = Math.min(t.cache ?? 0, t.entrada);
  return Math.round((t.entrada - cache) * p.entrada + cache * (p.cache ?? p.entrada) + t.salida * p.salida);
}
