/**
 * «¿Desde cuánto es licitación pública?», «¿cuánto son 8 UIT?»: la norma del
 * año delante, y la fecha de hoy.
 *
 * POR QUÉ
 *
 * Los topes los fija cada año la Ley de Presupuesto y la UIT un decreto
 * supremo. Ninguno estaba en la biblioteca: el chat los sacaba de opiniones de
 * 2025 y 2026 que mencionan S/ 485 000 al paso. Desde el 1 de enero de 2027 el
 * tope es S/ 468 000, y además el modelo no sabía en qué fecha está.
 *
 * Solo en las preguntas que tratan de esos montos: más contexto no mejora las
 * demás. Si las normas del año no están en la biblioteca, se responde como
 * antes. Lo usan el chat, la voz y el banco de preguntas.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { MONTOS, anioEnLima, lineaDelAnio } from '@/lib/normativa/montos-del-anio';

export interface FragmentoDeMontos {
  id: string;
  document_id: string;
  title: string;
  number: string | null;
  type: string;
  content: string;
}

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

const PROCEDIMIENTO = '(?:licitacion(?:es)?|concursos? publicos?|abreviad[ao]s?|procedimientos? de seleccion|supervision de (?:la )?obra|contrat(?:o|os|acion|aciones) menor(?:es)?)';
/** El monto que separa un procedimiento de otro. */
const DEL_TOPE = [
  new RegExp(`\\b(?:montos?|cuantias?|topes?|umbral(?:es)?|limites?|margen(?:es)?|rangos?)\\b (?:\\S+ ){0,6}?${PROCEDIMIENTO}`),
  new RegExp(`\\b(?:desde|hasta|a partir de|por debajo de) (?:que |cual |cuanto|cuantos)\\b.{0,60}${PROCEDIMIENTO}`),
  new RegExp(`${PROCEDIMIENTO}.{0,60}\\b(?:desde|hasta|a partir de) (?:que |cual |cuanto|cuantos)\\b`),
  new RegExp(`\\b(?:que|cual) (?:tipo de |es el )?(?:procedimiento|proceso)\\b.{0,120}(?:s/|soles|\\d{3}[ ,.]?\\d{3})`),
  new RegExp(`(?:s/|soles|\\d{3}[ ,.]?\\d{3}).{0,120}\\b(?:que|cual) (?:tipo de |es el )?(?:procedimiento|proceso)\\b`),
];
const DE_LA_UIT = /\b(?:cuanto|valor|monto|vigente|soles|equivale\w*)\b.{0,60}\b(?:uits?|unidad(?:es)? impositivas?)\b|\b(?:uits?|unidad(?:es)? impositivas?)\b.{0,60}\b(?:cuanto|valor|monto|vigente|soles|equivale\w*|20\d\d)\b/;
/** Montos de otra cosa dentro de una licitación: la garantía, la penalidad, el adelanto… */
const DE_OTRA_COSA = /\b(?:garantias?|penalidad(?:es)?|adelantos?|adicional(?:es)?|reducci\w+|experiencia|facturad\w+|puntajes?|factor(?:es)?|apela\w*|multas?|reajustes?|bonificaci\w+)\b/;

export type TemaDeMontos = 'topes' | 'uit';

export function temaDeMontos(pregunta: string): TemaDeMontos | null {
  const t = plano(pregunta);
  if (!DE_OTRA_COSA.test(t) && DEL_TOPE.some((r) => r.test(t))) return 'topes';
  return DE_LA_UIT.test(t) ? 'uit' : null;
}

/** Los años que interesan: los que nombra la pregunta o el actual, y en diciembre también el que viene. */
export function aniosDeLaPregunta(pregunta: string, ahora = new Date()): number[] {
  // Si preguntan por la UIT y la de ese año no salió, también la última que
  // hay: se dice cuál es y que la nueva falta.
  const conLaUltimaUIT = (anios: number[]) => {
    if (temaDeMontos(pregunta) !== 'uit' || anios.some((a) => MONTOS[a]?.uit)) return anios;
    const ultima = Object.keys(MONTOS).map(Number).filter((a) => MONTOS[a].uit && a < Math.min(...anios)).pop();
    return ultima ? [ultima, ...anios] : anios;
  };
  const nombrados = [...new Set([...pregunta.matchAll(/\b(20[2-4]\d)\b/g)].map((m) => Number(m[1])))].filter((a) => MONTOS[a]);
  if (nombrados.length) return conLaUltimaUIT(nombrados.sort((a, b) => a - b));
  const este = anioEnLima(ahora);
  const mes = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', month: 'numeric' }).format(ahora));
  return conLaUltimaUIT([este, ...(mes === 12 ? [este + 1] : [])].filter((a) => MONTOS[a]));
}

/** Las normas de esos años que están en la biblioteca. */
export async function normasDeMontos(db: SupabaseClient, tema: TemaDeMontos, anios: number[]): Promise<FragmentoDeMontos[]> {
  const numeros = anios
    .flatMap((a) => [tema === 'topes' ? MONTOS[a]?.topes?.norma?.numero : undefined, MONTOS[a]?.uit?.norma?.numero])
    .filter((n): n is string => !!n);
  if (!numeros.length) return [];
  const { data: docs, error } = await db.from('normative_documents').select('id, title, number, type').eq('oculto', false).in('number', numeros);
  const lista = (docs ?? []) as Array<{ id: string; title: string; number: string; type: string }>;
  if (error || !lista.length) return [];
  const { data } = await db.from('normative_chunks').select('id, document_id, content').in('document_id', lista.map((d) => d.id)).order('chunk_index').limit(12);
  const trozos = (data ?? []) as Array<{ id: string; document_id: string; content: string }>;
  return numeros.flatMap((n) => {
    const d = lista.find((x) => x.number === n);
    return d ? trozos.filter((c) => c.document_id === d.id).map((c) => ({ ...c, title: d.title, number: d.number, type: d.type })) : [];
  });
}

/** Lo que se le dice al modelo. Vacío si las normas no están entre las fuentes. */
export function avisoDeMontos(anios: number[], posiciones: number[], ahora = new Date()): string {
  if (!anios.length || !posiciones.length) return '';
  const hoy = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'long' }).format(ahora);
  const este = anioEnLima(ahora);
  return `\n\nMONTOS POR AÑO. Hoy es ${hoy}. Los topes de los procedimientos los fija cada año la Ley de Presupuesto, y la UIT, un decreto supremo:\n${anios
    .map((a) => `- ${a}${a === este ? ' (año en curso)' : a > este ? ' (rige desde el 1 de enero)' : ''}: ${lineaDelAnio(a)}.`)
    .join('\n')}\nLas normas están en ${posiciones.map((n) => `[${n}]`).join(', ')}. Responde primero con el monto del año que corresponde y di siempre de qué año es y qué norma lo fija. Si otra fuente trae un monto distinto, es de otro año: no lo presentes como vigente. No calcules montos de un año cuya UIT no figure aquí.`;
}
