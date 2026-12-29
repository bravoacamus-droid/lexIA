/**
 * Cuánto cuesta cada operación completa: evaluar un requerimiento son
 * decenas de llamadas y solo se registraba una parte. Aquí se cuentan todas
 * las que salen por `gemini.ts` mientras dura la operación, con los tokens
 * que informa Google —también los que el modelo piensa y los que ya tenía en
 * memoria—, y queda una sola fila en `ai_usage_log` con el total.
 *
 * César, reunión del 28/12/2026: los créditos deben salir del gasto real.
 *
 * Dentro de una operación medida, `recordAiUsage` no apunta sus llamadas:
 * ya están en el total y se contarían dos veces.
 */
import { costoEnMicros, type Tokens } from './precios';

export interface UsoDeUnModelo extends Required<Tokens> {
  llamadas: number;
}

export interface Gasto {
  operacion: string;
  usuario: string | null;
  /** La evaluación, el expediente o el requerimiento. */
  ref: string | null;
  modelos: Record<string, UsoDeUnModelo>;
}

/**
 * Dónde se guarda la operación en curso lo pone `medir-en.ts`, que solo corre
 * en el servidor: este archivo lo arrastran varias pantallas a través de
 * `gemini.ts`, y el navegador no tiene `node:async_hooks`.
 */
const CLAVE = Symbol.for('a-lexia.gasto-en-curso');
type Guardado = { [CLAVE]?: { getStore: () => Gasto | undefined } };
export function guardarEn(almacen: { getStore: () => Gasto | undefined }): void {
  (globalThis as Guardado)[CLAVE] = almacen;
}

export const gastoEnCurso = (): Gasto | undefined => (globalThis as Guardado)[CLAVE]?.getStore();

export function nuevoGasto(operacion: string, ref: string | null = null, usuario: string | null = null): Gasto {
  return { operacion, ref, usuario, modelos: {} };
}

export function apuntar(g: Gasto, modelo: string, t: Tokens): void {
  const m = (g.modelos[modelo] ??= { llamadas: 0, entrada: 0, salida: 0, cache: 0 });
  m.llamadas++;
  m.entrada += t.entrada;
  m.salida += t.salida;
  m.cache += t.cache ?? 0;
}

/** El total, en millonésimas de dólar, y los modelos que no tienen precio en la tabla. */
export function totalDe(g: Gasto, cuando = new Date()): { micros: number; llamadas: number; entrada: number; salida: number; sinPrecio: string[] } {
  const r = { micros: 0, llamadas: 0, entrada: 0, salida: 0, sinPrecio: [] as string[] };
  for (const [id, m] of Object.entries(g.modelos)) {
    const c = costoEnMicros(id, m, cuando);
    if (c === null) r.sinPrecio.push(id);
    else r.micros += c;
    r.llamadas += m.llamadas;
    r.entrada += m.entrada;
    r.salida += m.salida;
  }
  return r;
}

interface UsoDeGoogle {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  cachedContentTokenCount?: number;
}

export const tokensDe = (u: UsoDeGoogle): Tokens => ({
  entrada: u.promptTokenCount ?? 0,
  salida: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
  cache: u.cachedContentTokenCount ?? 0,
});

/**
 * El `fetch` del proveedor de Google: apunta lo que gastó cada respuesta en
 * la operación en curso. Fuera de una operación medida no hace nada, y si no
 * puede leer el consumo, la respuesta sigue igual.
 */
export const fetchMedido: typeof fetch = async (entrada, init) => {
  const res = await fetch(entrada, init);
  const g = gastoEnCurso();
  if (!g || !res.ok) return res;
  const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
  const modelo = /\/models\/([^:/?]+):generateContent/.exec(url)?.[1];
  if (!modelo) return res;
  try {
    const { usageMetadata } = (await res.clone().json()) as { usageMetadata?: UsoDeGoogle };
    if (usageMetadata) apuntar(g, modelo, tokensDe(usageMetadata));
  } catch {
    // Sin consumo informado no se inventa.
  }
  return res;
};
