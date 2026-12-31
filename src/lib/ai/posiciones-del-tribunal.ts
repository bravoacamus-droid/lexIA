/**
 * Las dos posiciones del Tribunal en un punto que César ya revisó, en el chat
 * y en la voz.
 *
 * POR QUÉ (César, 30/12/2026)
 *
 * Sobre la copia ilegible hay resoluciones en los dos sentidos y pidió
 * «considerar las dos posiciones en todas las funcionalidades». La búsqueda por
 * parecido puede traer solo las de un lado, y entonces la respuesta sale
 * categórica. Si la pregunta trata de un punto con `enPregunta`
 * (`criterios-resueltos.ts`), se trae de cada resolución el pasaje en que la
 * Sala decide (`decide`) y va delante de las demás fuentes.
 *
 * Es el reverso de `acuerdos-que-unifican.ts`: si hay acuerdo de Sala Plena, el
 * punto no entra aquí. Lo usan el chat, la voz y el banco de preguntas.
 * Prueba sin red: `scripts/pruebas/copia-ilegible.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { CRITERIOS, type CriterioResuelto } from '@/lib/normativa/criterios-resueltos';

export interface PasajeDeLaPosicion {
  id: string;
  document_id: string;
  title: string;
  number: string | null;
  content: string;
  /** 1 o 2: la posición que sostiene. */
  posicion: number;
}

const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Lo que se pregunta es de una oferta, y no de un archivo que no abre o de otra cosa ilegible. */
const DE_UNA_OFERTA = /ofert|postor|subsan|certificad|constancia|conformidad|comprobante|factura|experiencia|estado de cuenta|descalific|comite|evaluador/;

export function puntosDivididos(pregunta: string): CriterioResuelto[] {
  const t = plano(pregunta);
  return CRITERIOS.filter((c) => !c.unificado && c.posiciones.length > 1 && !!c.enPregunta?.test(t) && DE_UNA_OFERTA.test(t));
}

/** De los fragmentos de una resolución, el que decide el punto. */
export function dondeDecideElPunto<T extends { content: string }>(fragmentos: T[], decide: RegExp | undefined): T | undefined {
  return decide ? fragmentos.find((f) => decide.test(f.content.replace(/\s+/g, ' '))) : undefined;
}

/** Un pasaje por resolución, primero los de la posición 1. Si la base no responde, ninguno. */
export async function pasajesDeLasPosiciones(db: SupabaseClient, puntos: CriterioResuelto[]): Promise<PasajeDeLaPosicion[]> {
  const pedidos = puntos.flatMap((p) => p.posiciones.flatMap((x, i) => x.fuentes.map((numero) => ({ numero, decide: x.decide, posicion: i + 1 }))));
  if (!pedidos.length) return [];
  const { data: docs, error } = await db.from('normative_documents').select('id, title, number').eq('oculto', false).in('number', pedidos.map((p) => p.numero));
  const lista = (docs ?? []) as Array<{ id: string; title: string; number: string | null }>;
  if (error || !lista.length) {
    console.error('[posiciones] no se encontraron las resoluciones', error?.message);
    return [];
  }
  const salida = await Promise.all(
    pedidos.map(async (p) => {
      const doc = lista.find((d) => d.number === p.numero);
      if (!doc) return null;
      const { data } = await db.from('normative_chunks').select('id, content').eq('document_id', doc.id).order('chunk_index').limit(80);
      const f = dondeDecideElPunto((data ?? []) as Array<{ id: string; content: string }>, p.decide);
      return f ? { ...f, document_id: doc.id, title: doc.title, number: doc.number, posicion: p.posicion } : null;
    }),
  );
  const pasajes = salida.filter((x): x is PasajeDeLaPosicion => x !== null);
  // Con una sola posición a la vista, el aviso diría lo que no se puede leer.
  return new Set(pasajes.map((x) => x.posicion)).size > 1 ? pasajes : [];
}

/** Lo que se le dice al modelo. `lugar` da el [N] que quedó para cada pasaje; 0 si no está. */
export function avisoDeLasPosiciones(puntos: CriterioResuelto[], pasajes: Array<Pick<PasajeDeLaPosicion, 'id' | 'posicion' | 'number'>>, lugar: (id: string) => number): string {
  if (!puntos.length || !pasajes.length) return '';
  const de = (n: number) => pasajes.flatMap((p) => (p.posicion === n && lugar(p.id) > 0 ? [`${p.number} [${lugar(p.id)}]`] : [])).join('; ');
  return `\n\nEN ESTE PUNTO EL TRIBUNAL TIENE DOS POSICIONES, y ningún acuerdo de Sala Plena lo ha unificado. ${puntos
    .map((p) => `${p.punto}. ${p.posiciones.map((x, i) => `POSICIÓN ${i + 1} (${de(i + 1)}): ${x.sostiene}`).join(' ')} ${p.regla}`)
    .join(' ')} Dilo desde la primera oración y expón las dos, cada una con sus resoluciones y su [N]; no elijas una ni digas que la regla es una sola.`;
}
