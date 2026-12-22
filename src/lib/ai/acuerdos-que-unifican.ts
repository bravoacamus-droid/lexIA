/**
 * El acuerdo de Sala Plena que ya resolvió la pregunta, delante de todo.
 *
 * POR QUÉ (César, doc 30, 22/12/2026)
 *
 * Con un acuerdo de Sala Plena «ya no habría necesidad de advertir las
 * posiciones diferentes». Se le agregó esa excepción al prompt y, medido ese
 * día con el ISO 37001:2016, no cambió nada: cinco de cinco respuestas
 * seguían diciendo que el Tribunal está dividido. Dos causas:
 *   · el Acuerdo N° 005-2026/TCP está en la biblioteca, pero en la búsqueda
 *     quedaba por debajo del corte y no llegaba al modelo;
 *   · nuestro propio criterio validado, escrito antes del acuerdo, dice que
 *     las salas se contradicen y recomienda exponer las dos posiciones.
 *
 * Cuando la pregunta trata de un punto unificado (`criterios-resueltos.ts`),
 * el acuerdo se trae por su número y va primero, y sale el criterio validado
 * que quedó atrás. Lo usan el chat, la voz y el banco de preguntas.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { criteriosDe, type CriterioResuelto } from '@/lib/normativa/criterios-resueltos';

export interface FragmentoDelAcuerdo {
  id: string;
  document_id: string;
  title: string;
  number: string | null;
  content: string;
}

export const puntosUnificados = (pregunta: string): CriterioResuelto[] => criteriosDe(pregunta).filter((c) => c.unificado);

/** «Acuerdo de Sala Plena N° 005-2026/TCP» → «005-2026/TCP». */
const numeroDe = (c: CriterioResuelto) => /\d{1,3}-\d{4}\/TC[PE]/.exec(c.unificado ?? '')?.[0];

/** El criterio validado que todavía presenta el punto como dividido. */
export function quedoAtras(tipo: string | null | undefined, texto: string | null | undefined, puntos: CriterioResuelto[]): boolean {
  if (tipo !== 'criterio_validado' || !texto) return false;
  const t = texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
  return puntos.some((c) => c.si.test(t)) && /sentidos? opuestos|esta dividido|dos posiciones|posicion b\b/.test(t);
}

/** La parte donde el acuerdo razona y decide; el resto son antecedentes y votos. */
export function dondeDecide<T extends { content: string }>(fragmentos: T[]): T[] {
  const suyos = fragmentos.filter((f) => /interpretaci[óo]n m[áa]s compatible|constituye precedente de observancia obligatoria|III\.\s*ACUERDO/i.test(f.content));
  return (suyos.length ? suyos : fragmentos).slice(0, 3);
}

/** Los fragmentos del acuerdo. Si la base no responde, ninguno: se contesta como antes. */
export async function acuerdosQueUnifican(db: SupabaseClient, puntos: CriterioResuelto[]): Promise<FragmentoDelAcuerdo[]> {
  const listas = await Promise.all(
    puntos.map(async (p) => {
      const numero = numeroDe(p);
      if (!numero) return [];
      const { data: docs, error } = await db
        .from('normative_documents')
        .select('id, title, number')
        .eq('type', 'acuerdo_sala_plena')
        .eq('oculto', false)
        .ilike('number', `%${numero}%`)
        .limit(1);
      const doc = (docs as Array<{ id: string; title: string; number: string | null }> | null)?.[0];
      if (error || !doc) {
        console.error('[acuerdos] no se encontró el acuerdo', numero, error?.message);
        return [];
      }
      const { data } = await db.from('normative_chunks').select('id, content').eq('document_id', doc.id).order('chunk_index').limit(40);
      return dondeDecide((data ?? []) as Array<{ id: string; content: string }>).map((f) => ({ ...f, document_id: doc.id, title: doc.title, number: doc.number }));
    }),
  );
  return listas.flat();
}

/** Lo que se le dice al modelo, con el lugar que ocupa el acuerdo entre las fuentes. */
export function avisoDelAcuerdo(puntos: CriterioResuelto[], posiciones: number[]): string {
  if (!puntos.length || !posiciones.length) return '';
  return `\n\nESTE PUNTO YA ESTÁ UNIFICADO. ${puntos.map((p) => `${p.punto}: lo resolvió el ${p.unificado}, precedente de observancia obligatoria. ${p.regla}`).join(' ')} Está en ${posiciones.map((n) => `[${n}]`).join(', ')}. Responde con ese acuerdo desde la primera oración y cítalo por su número. No digas que el Tribunal está dividido ni que falta un criterio uniforme: si nombras las resoluciones contrarias, di que son anteriores al acuerdo.`;
}
