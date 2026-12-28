/**
 * Sustento normativo de la biblioteca para un apartado que se redacta.
 *
 * Vivía dentro de la ruta de redactar un bloque. Sale aquí porque la
 * redacción en lote necesita exactamente el mismo sustento: si cada una
 * lo buscara a su manera, el texto que sale del botón de un apartado y
 * el que sale de "redactar todo" dejarían de parecerse.
 */
import { createClient } from '@/lib/supabase/server';
import { embedOne } from '@/lib/ai/embeddings';
import { loQueDijoElOece, TEXTO_DE_LA_DECISION, type FragmentoDePronunciamiento } from '@/lib/normativa/lo-que-dijo-el-oece';
import { sinVotos } from '@/lib/ai/lo-que-resolvio';
import { conNotaDeParte, rotuladorDeParte } from '@/lib/normativa/ley-o-reglamento';

interface Fila {
  chunk_id: string;
  document_id: string;
  content: string;
  doc_title: string;
  doc_type: string;
  doc_number: string | null;
}

/**
 * Cada pronunciamiento, con lo que dijo el OECE y no con lo que alegó una
 * parte; el que no se puede leer así, fuera. Con `sinRechazados`, tampoco el
 * que no acogió el pedido: no respalda a quien pide lo mismo.
 */
async function conLoQueDijoElOece(supabase: ReturnType<typeof createClient>, filas: Fila[], sinRechazados: boolean): Promise<Fila[]> {
  const salida = await Promise.all(
    filas.map(async (f) => {
      if (f.doc_type !== 'pronunciamiento') return f;
      const { data } = await supabase.from('normative_chunks').select('id, chunk_index, content').eq('document_id', f.document_id).order('chunk_index').limit(400);
      const r = loQueDijoElOece((data ?? []) as FragmentoDePronunciamiento[], f.chunk_id);
      if (!r || (sinRechazados && r.decision === 'no_acoge')) return null;
      return { ...f, content: `EL OECE ${TEXTO_DE_LA_DECISION[r.decision]}. Lo que dijo el OECE:\n${r.texto}` };
    }),
  );
  // Dos fragmentos del mismo cuestionamiento dan el mismo análisis.
  const vistos = new Set<string>();
  return salida.filter((f): f is Fila => !!f && !vistos.has(f.content) && !!vistos.add(f.content));
}

export async function sustentoNormativo(consulta: string, { sinRechazados = false }: { sinRechazados?: boolean } = {}): Promise<string> {
  try {
    const embedding = await embedOne(consulta, 'RETRIEVAL_QUERY');
    const supabase = createClient();
    const buscar = async (tipo: string | null, cuantos: number) => {
      const { data } = await supabase.rpc('hybrid_search', {
        query_text: consulta,
        query_embedding: embedding as unknown as number[],
        match_count: cuantos,
        filter_type: tipo,
      });
      const halladas = await sinVotos(supabase, (data ?? []) as Fila[], (f) => ({ ...f, tipo: f.doc_type }));
      return conLoQueDijoElOece(supabase, halladas, sinRechazados);
    };
    // Dos de más: algún pronunciamiento se queda fuera al leer qué decidió.
    let filas = (await buscar(null, 7)).slice(0, 5);
    // Sobre la antigüedad de unas camionetas los cinco eran pronunciamientos
    // que no acogieron el pedido: sin esto, la observación iba sin norma.
    if (sinRechazados && !filas.some((f) => f.doc_type === 'ley')) filas = [...(await buscar('ley', 3)), ...filas].slice(0, 6);
    if (filas.length === 0) return '';
    // La Ley y el Reglamento viven en un mismo documento: sin decir de
    // cuál es cada fragmento, el modelo atribuye numerales del
    // Reglamento a la Ley. Ver `ley-o-reglamento.ts`.
    const parte = await rotuladorDeParte(supabase, filas);
    return conNotaDeParte(filas
      .map((f, i) => {
        const etiqueta = `${f.doc_type}${f.doc_number ? ' ' + f.doc_number : ''}`;
        return `[${i + 1}] ${etiqueta} — ${f.doc_title}${parte(f.chunk_id)}\n${f.content.slice(0, f.doc_type === 'pronunciamiento' ? 1450 : 1200)}`;
      })
      .join('\n\n---\n\n'));
  } catch (e) {
    // Sin sustento se redacta igual: el prompt ya prohíbe citar norma que
    // no venga respaldada, así que la salida sale sin citas en vez de con
    // citas inventadas.
    console.error('[sustento] falló la búsqueda:', (e as Error).message);
    return '';
  }
}
