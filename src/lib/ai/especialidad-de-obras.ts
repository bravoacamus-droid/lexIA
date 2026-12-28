/**
 * «Las siguientes obras, ¿están en la especialidad de represas y en la
 * subespecialidad de infraestructura para riego?»: una por una, por código.
 *
 * POR QUÉ
 *
 * El 24/12/2026 preguntaron por doce obras y el chat respondió que «no se
 * detalla la calificación individual de cada una»; repitieron la pregunta y
 * entonces sí las clasificó. El listado de la RD N° 0016-2025-EF/54.01 es
 * cerrado y la evaluación de ofertas ya lo aplica por código
 * (`evaluacion/especialidades-de-obra.ts`): aquí se le da hecho al modelo,
 * que explica cada caso y decide solo lo que las palabras no alcanzan.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { NOMBRE_ESPECIALIDAD, RD_ESPECIALIDADES, clasificarObra, exigidaPorLasBases, juzgarEspecialidad, type Exigida } from '@/lib/evaluacion/especialidades-de-obra';

export interface ObrasDeLaPregunta {
  obras: string[];
  /** Lo que piden las bases, si la pregunta lo dice. */
  exigida: Exigida | null;
}

const TOPE_DE_OBRAS = 40;
const ES_UNA_OBRA = /\b(?:obras?|construcci[oó]n|creaci[oó]n|mejoramiento|ampliaci[oó]n|rehabilitaci[oó]n|instalaci[oó]n|recuperaci[oó]n|reparaci[oó]n|renovaci[oó]n|mantenimiento|supervisi[oó]n|reconstrucci[oó]n|remodelaci[oó]n|elaboraci[oó]n del expediente)\b/i;

/** null si la pregunta no nombra obras para clasificar. */
export function obrasDeLaPregunta(pregunta: string): ObrasDeLaPregunta | null {
  if (!/sub\s*-?\s*especialidad|especialidad|obras? similar/i.test(pregunta)) return null;
  const texto = pregunta.replace(/\r/g, '');
  const conNumero = [...texto.matchAll(/(?:^|\n)\s*\d{1,2}\s*[.)\-]+\s*([^\n]{20,})/g)];
  const halladas = conNumero.length ? conNumero : [...texto.matchAll(/[“"«]([^”"»\n]{25,})[”"»]/g)];
  const obras = halladas.map((m) => m[1].replace(/\s+/g, ' ').trim()).filter((o) => ES_UNA_OBRA.test(o.slice(0, 60)) && !/^(?:cuando|si|en caso|para|qu[eé]|cu[aá]l(?:es)?|c[oó]mo)\b/i.test(o));
  if (!obras.length) return null;
  // Lo exigido se lee fuera de las obras: «Represa de la laguna…» es una obra, no lo que piden las bases.
  const sinObras = halladas.reduce((t, m) => t.replace(m[1], ' '), texto);
  const exigida = exigidaPorLasBases(sinObras);
  return { obras: obras.slice(0, TOPE_DE_OBRAS), exigida: exigida?.fuente === 'nombrada' ? exigida : null };
}

export interface FragmentoDelListado {
  id: string;
  document_id: string;
  title: string;
  number: string | null;
  type: string;
  content: string;
}

/** El listado de la RD, para que cada clasificación se pueda citar. */
export async function listadoDeEspecialidades(db: SupabaseClient): Promise<FragmentoDelListado[]> {
  const { data: docs } = await db.from('normative_documents').select('id, title, number, type').eq('number', RD_ESPECIALIDADES).eq('oculto', false).limit(1);
  const d = (docs ?? [])[0] as { id: string; title: string; number: string; type: string } | undefined;
  if (!d) return [];
  const { data } = await db.from('normative_chunks').select('id, content').eq('document_id', d.id).order('chunk_index').limit(12);
  return ((data ?? []) as { id: string; content: string }[])
    .filter((c) => /tipolog|afines\*/i.test(c.content) && /afines\*/i.test(c.content))
    .map((c) => ({ id: c.id, document_id: d.id, title: d.title, number: d.number, type: d.type, content: c.content }));
}

const nombre = (o: string) => (o.length > 170 ? `${o.slice(0, 170)}…` : o);

export function avisoDeObras(p: ObrasDeLaPregunta, posiciones: number[]): string {
  const pedida = p.exigida
    ? `${p.exigida.especialidades.map((e) => NOMBRE_ESPECIALIDAD[e]).join(', ')}${p.exigida.subespecialidades.length ? ` / ${p.exigida.subespecialidades.join(', ')}` : ''}`
    : null;
  const lineas = p.obras.map((o, i) => {
    const clases = clasificarObra(o);
    const donde = clases.map((c) => `${NOMBRE_ESPECIALIDAD[c.especialidad]} / ${c.subespecialidad} (por «${c.por}»)`).join('; ');
    if (!clases.length) return `${i + 1}. ${nombre(o)} → el nombre no trae palabras del listado: analízala tú con las tipologías y di qué habría que verificar en el expediente`;
    const j = p.exigida ? juzgarEspecialidad(o, p.exigida) : null;
    const si = j ? (j.estado === 'corresponde' ? 'SÍ corresponde. ' : j.estado === 'otra_subespecialidad' ? 'NO: es de otra subespecialidad. ' : 'NO: es de otra especialidad. ') : '';
    return `${i + 1}. ${nombre(o)} → ${si}${donde}`;
  });
  const citas = posiciones.map((n) => `[${n}]`).join(' ');
  return `\n\nOBRAS YA CLASIFICADAS PARA ESTA PREGUNTA. El usuario pregunta por ${p.obras.length} obra(s). Se compararon sus nombres con el listado oficial de la ${RD_ESPECIALIDADES}${citas ? ` (${citas})` : ''}${pedida ? `. Lo pedido: ${pedida}` : ''}:\n${lineas.join('\n')}\nResponde obra por obra, en ese orden y sin saltarte ninguna: sí, no o depende, con la tipología del listado que le toca y el motivo en una o dos oraciones. Esta comparación usa solo el nombre: si el nombre nombra también otros componentes, dilo. No digas que falta el detalle de cada obra ni mandes a verificar todas: solo señala las que de verdad son dudosas. Cierra con la lista de las que sí y las que no.`;
}
