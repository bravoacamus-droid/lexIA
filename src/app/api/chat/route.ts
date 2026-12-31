import { NextResponse } from 'next/server';
import { idsOcultos } from '@/lib/normativa/ocultos';
import { streamText, generateText } from 'ai';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import {
  detectarGeneracionEnBloque,
  temasDeLaPeticion,
} from '@/lib/ai/generacion-en-bloque';
import { embedOne } from '@/lib/ai/embeddings';
import { chatModel, fastModel, CHAT_MODEL_ID, FAST_MODEL_ID } from '@/lib/ai/gemini';
import { avisoPorContenido, pedidoPorContenido, pronunciamientosPorContenido } from '@/lib/ai/pronunciamientos-por-contenido';
import { avisoDelRequisito, requisitoDeLaPregunta, requisitoEnLasBases } from '@/lib/ai/factores-y-requisitos';
import { avisoDelVoto, avisoDeResolutivas, conMotivosTextuales, fragmentosDeVoto, pideLosVotos, resolutivasDe, soloLoDeLaSala } from '@/lib/ai/lo-que-resolvio';
import { avisoDeObras, listadoDeEspecialidades, obrasDeLaPregunta } from '@/lib/ai/especialidad-de-obras';
import { aniosDeLaPregunta, avisoDeMontos, normasDeMontos, temaDeMontos } from '@/lib/ai/montos-vigentes';
import { acuerdosQueUnifican, avisoDelAcuerdo, puntosUnificados, quedoAtras } from '@/lib/ai/acuerdos-que-unifican';
import { avisoDeLasPosiciones, pasajesDeLasPosiciones, puntosDivididos } from '@/lib/ai/posiciones-del-tribunal';
import { buildChatSystemPrompt, TITLE_SYSTEM_PROMPT } from '@/lib/ai/prompts';
import type { ChatSource, NormativeDocType } from '@/lib/supabase/types';
import type { ProfileRole } from '@/lib/auth/session';
import { respuestaDeRechazo, usarHerramienta, type UsoAutorizado } from '@/lib/billing/creditos';
import { recordAiUsage } from '@/lib/ai/usage-log';
import { expandLegalQuery, tipoDeFoco } from '@/lib/ai/query-expansion';
import {
  detectarReferencias,
  seleccionarFragmentos,
} from '@/lib/ai/referencia-documento';
import { detectarEnumeracion } from '@/lib/ai/enumeracion';
import { marcarParteDeNorma } from '@/lib/ai/parte-de-norma';
import {
  analizarConsultaDeCriterio,
  bloqueDeCriterio,
  elegirFragmentosDeCriterio,
  type DocumentoDeCriterio,
} from '@/lib/ai/consulta-de-criterio';
import { rewriteToLegalQueries } from '@/lib/ai/query-rewrite';
import {
  temaDeLaPregunta,
  buscarFuentesDelTema,
  casosParaElModelo,
  completarLoResuelto,
  motivosDelTema,
  avisoDeFigura,
  figuraDeLaPregunta,
  tipoDeCasosPedido,
  elegirParaElModelo,
  fragmentosParaElModelo,
  siNombraElRequisito,
  soloLasQueDeciden,
  comoFuentesRelacionadas,
  bloqueDelTema,
  type FuentesDelTema,
} from '@/lib/ai/fuentes-del-tema';
import {
  pareceConsultaDeConsecuencia,
  analizarConsultaDeConsecuencia,
  buscarFuentesDeLaConsecuencia,
  fragmentosDeLaConsecuencia,
  bloqueDeConsecuencia,
} from '@/lib/ai/consulta-de-consecuencia';
import { fetchNeighborChunks, mergeNeighbors } from '@/lib/ai/neighbor-chunks';
import {
  isPanoramicQuery,
  extractCentralTopic,
  buildPanoramicFacets,
} from '@/lib/ai/panoramic-query';

export const runtime = 'nodejs';
export const maxDuration = 60;

const requestSchema = z.object({
  conversationId: z.string().uuid(),
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    }),
  ),
});

interface HybridSearchRow {
  chunk_id: string;
  document_id: string;
  content: string;
  doc_title: string;
  doc_type: NormativeDocType;
  doc_number: string | null;
  similarity: number;
}

/**
 * Aumentado de 8 a 15 el 29/06/2026 tras diagnosticar bug de recall
 * pobre en preguntas específicas. Ej. "plazo de difusión del
 * requerimiento en LP para bienes" — el chunk correcto de la
 * Directiva 007-2025-OECE-CD tenía similitud ~0.70 pero quedaba
 * fuera del top-8 porque otros chunks tangenciales tenían ~0.72.
 * Con 15 el chunk correcto tiene chance de entrar al contexto.
 */
const MAX_CHUNKS = 15;
const MAX_HISTORY = 8;

// Query expansion vive en `@/lib/ai/query-expansion` — compartido con la
// búsqueda de voz para que ambos flujos mantengan los mismos patrones
// legales (ej: "contrato menor" → Art. 226).

/**
 * Rerank + dedupe de chunks tras hybrid_search.
 * Espejo del rerankAndDedupe en voice-search.ts. Ambos endpoints (chat y
 * voz) usan la MISMA lógica de recuperación para mantener consistencia.
 *
 * - Boostea chunks tipo 'ley' o 'reglamento' cuando la query pide una
 *   regla base (prevalece, artículo, plazo, establece, etc.). Sin este
 *   boost, pronunciamientos ganaban la similaridad por repetir vocabulario
 *   y ocultaban la fuente primaria.
 * - Dedupe por firma (primeros 200 chars) para evitar 3 copias del mismo
 *   pronunciamiento cuando la BD tiene documentos duplicados.
 */
function rerankChunks(
  rows: HybridSearchRow[],
  query: string,
  keepCount: number,
): HybridSearchRow[] {
  const wantsBaseRule =
    /(?:prevalece|prevalecen|artículo|numeral|inciso|plazo|obliga|est[aá]blece|determina|dispone|regula|requisitos?|condiciones|supuestos?|causales?)/i.test(
      query,
    );
  // Preguntas de TRÁMITE: quién lo regula no es la Ley sino la directiva,
  // el TUPA o la guía del procedimiento. Sin esto la casuística ganaba
  // por volumen —15 399 resoluciones frente a 34 fragmentos de la
  // Directiva del RNP— y la norma aplicable no llegaba al modelo.
  const wantsProcedure =
    /(?:tr[áa]mite|inscripci[óo]n|reinscripci[óo]n|renovaci[óo]n|actualizaci[óo]n|procedimiento administrativo|registro nacional|rnp|tupa|formulario|tasa|derecho de tramitaci[óo]n)/i.test(
      query,
    );
  const seen = new Set<string>();
  const scored = rows
    .map((r) => {
      let score = r.similarity;
      if (wantsBaseRule && (r.doc_type === 'ley' || r.doc_type === 'reglamento')) {
        score += 0.08;
      }
      if (
        wantsProcedure &&
        (r.doc_type === 'directiva' || r.doc_type === 'tupa' || r.doc_type === 'guia' ||
          r.doc_type === 'lineamiento')
      ) {
        score += 0.12;
      }
      return { row: r, score };
    })
    .sort((a, b) => b.score - a.score);

  const out: HybridSearchRow[] = [];
  for (const { row } of scored) {
    const sig = row.content.slice(0, 200).replace(/\s+/g, ' ').trim();
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(row);
    if (out.length >= keepCount) break;
  }
  return out;
}

/**
 * Capa 1 trae ocho por tipo; aquí se quedan los que tienen que ver.
 *
 * La colección de criterios validados tiene quince entradas, así que
 * pedir ocho devolvía SIEMPRE más de la mitad, viniera o no al caso.
 * César lo vio el 13/09/2026: preguntó si es subsanable omitir un
 * literal del Anexo N° 3 y la respuesta arrastró como fuente el criterio
 * sobre certificados ISO 37001 y el de quién absuelve las consultas
 * cuando conduce un jurado. Su pregunta fue exactamente esa: «¿de dónde
 * lo extrae?».
 *
 * No se usa un umbral absoluto —la similitud de una pregunta a otra no
 * es comparable— sino la distancia al mejor de su tipo. En esa pregunta
 * los dos que servían puntuaban 0.757 y el primero que no, 0.664: el
 * salto se ve solo. Con 0.05 de margen entran los dos y se quedan fuera
 * los seis.
 *
 * La Ley no se filtra: sus fragmentos son la regla aplicable y el
 * trabajo del ancla normativa depende de que lleguen.
 */
const MARGEN_CAPA_1 = 0.05;

/** Cuánto puede quedar un acuerdo de Sala Plena por debajo del mejor
 *  resultado general para entrar (ver la búsqueda de acuerdos). */
const MARGEN_SALA_PLENA = 0.05;

function descartarLosQueNoVienenAlCaso(
  filas: HybridSearchRow[],
  tipo: string,
): HybridSearchRow[] {
  if (tipo === 'ley' || filas.length === 0) return filas;
  const mejor = Math.max(...filas.map((f) => f.similarity));
  const sobreviven = filas.filter((f) => f.similarity >= mejor - MARGEN_CAPA_1);
  if (sobreviven.length < filas.length) {
    console.log('[chat] capa_1_filtrada', {
      tipo,
      de: filas.length,
      a: sobreviven.length,
      mejor: Number(mejor.toFixed(3)),
    });
  }
  return sobreviven;
}

export async function POST(req: Request) {
  // Verificación temprana de env vars críticas — devolvemos error claro si faltan
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    console.error('[chat] GOOGLE_GENERATIVE_AI_API_KEY no configurado en runtime');
    return NextResponse.json(
      {
        error: 'missing_env',
        message:
          'Falta GOOGLE_GENERATIVE_AI_API_KEY en las variables de entorno del despliegue.',
      },
      { status: 500 },
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issues: parsed.error.issues }, { status: 400 });
  }

  const { conversationId, messages } = parsed.data;

  // Verificar ownership de la conversación + cargar rol del usuario
  // (en paralelo para no agregar latencia)
  const [convoRes, profileRes] = await Promise.all([
    supabase
      .from('chat_conversations')
      .select('id, user_id, title, law_filter')
      .eq('id', conversationId)
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('profile_role')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  const convo = convoRes.data as
    | { id: string; user_id: string; title: string; law_filter: string[] | null }
    | null;
  const userRole = (profileRes.data?.profile_role as ProfileRole | null) || null;

  if (!convo || convo.user_id !== user.id) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  // Filtro de ley a nivel de conversación (persistente por sesión, no
  // a nivel de perfil). Null o array vacío = no filtra (busca en ambas).
  const lawFilter =
    convo.law_filter && convo.law_filter.length > 0 ? convo.law_filter : null;

  // Créditos: se comprueba aquí y se descuenta al guardar la pregunta
  // nueva (abajo), para no cobrar las repeticiones del mismo mensaje. Si
  // el cobro de abajo no pasa (otra pregunta gastó el último crédito
  // mientras tanto), no se responde.
  const guard = await usarHerramienta(user.id, 'consulta_texto', { soloComprobar: true });
  if (!guard.ok) return respuestaDeRechazo(guard);

  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  if (!lastUser) {
    return NextResponse.json({ error: 'no_user_message' }, { status: 400 });
  }

  // Título PROVISIONAL inmediato (observación César 27/07/2026: lista
  // llena de "Nueva conversación"). Si el usuario abandona antes de que
  // termine el stream, la conversación igual queda identificable. El
  // título definitivo generado por el LLM en onFinish lo sobreescribe.
  if (!convo.title) {
    const provisional = String(lastUser.content || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
    if (provisional) {
      void supabase
        .from('chat_conversations')
        .update({ title: provisional } as never)
        .eq('id', conversationId)
        .then(() => {});
    }
  }

  // 1. Embed user query + variantes expandidas
  //
  // Query expansion (01/07/2026): la pregunta natural del usuario a veces
  // usa vocabulario común mientras que el chunk correcto de la Ley usa
  // vocabulario numérico específico. Ejemplo real reportado por César:
  //   Query: "¿qué derecho tiene el contratista si la Entidad resuelve el contrato?"
  //   Chunk Art. 123.5: "50% de la utilidad prevista, calculada sobre saldo..."
  //   → sim baja porque no comparten palabras clave.
  //
  // Fix: detectamos patrones legales comunes y agregamos términos técnicos
  // adjuntos a la query original antes de embedear. La query original se
  // conserva para el FTS que usa hybrid_search internamente.
  let queryEmbedding: number[] | null = null;
  let expandedEmbedding: number[] | null = null;
  const { expanded: expandedQuery, focalQueries } = expandLegalQuery(lastUser.content);

  // Detección de preguntas PANORÁMICAS (feedback César 13/07/2026).
  // Cuando el usuario pide un resumen/panorámica de un tema, hacemos
  // sub-búsquedas por facetas (tipos, definición, requisitos,
  // procedimiento, excepciones, alcance) para no perder cobertura
  // temática. Ver src/lib/ai/panoramic-query.ts.
  const panoramic = isPanoramicQuery(lastUser.content);
  const panoramicTopic = panoramic ? extractCentralTopic(lastUser.content) : '';
  const panoramicFacets = panoramic ? buildPanoramicFacets(panoramicTopic) : [];

  // ── Documento citado por su nombre ──────────────────────────────────
  // Cuando el usuario pide "resúmeme la Resolución N° 8902-2025-S2" no
  // hay que buscar por parecido: hay que ir a buscar ESE documento. Un
  // número no significa nada para un embedding —"8902" y "8903" son casi
  // el mismo vector— y la búsqueda por palabras exige que case la frase
  // entera. Por eso el chat devolvía resoluciones de numeración parecida
  // y afirmaba que la pedida no estaba, teniéndola cargada con 22
  // fragmentos. Reportado por César el 17/08/2026.
  // Si se pregunta si se puede exigir algo, se sabe con una llamada corta
  // al modelo rápido. Se lanza ya, en paralelo con lo demás, y se espera
  // más abajo (ver lib/ai/consulta-de-criterio.ts).
  const criterioPromesa = analizarConsultaDeCriterio(lastUser.content);

  const referencias = detectarReferencias(lastUser.content);

  // Las fuentes de la biblioteca que tratan el tema: los documentos que
  // contienen a la vez las expresiones del problema, como en la búsqueda
  // avanzada (César, documento 14, 16/10/2026: la respuesta se apoyaba en
  // dos documentos y en la biblioteca había 74). Se lanza ya —la llamada
  // al modelo rápido y las consultas tardan de 2 a 8 s— y se espera donde
  // hace falta, en paralelo con la búsqueda por parecido. Si la pregunta
  // nombra un documento por su número, lo que quiere es ese documento.
  // Ver lib/ai/fuentes-del-tema.ts.
  //
  // Si la pregunta es por la consecuencia de un defecto de la oferta
  // («¿no admitir o no otorgar el puntaje?»), las fuentes del tema son las
  // resoluciones que analizan ese defecto, buscadas por pares de
  // expresiones (César, documento 15, 17/10/2026; ver
  // lib/ai/consulta-de-consecuencia.ts). La búsqueda del tema se lanza
  // igual, en paralelo, por si el modelo dice que no lo es.
  const leyDelTema = lawFilter?.length === 1 ? lawFilter[0] : null;
  const consecuenciaPromesa =
    // Si pidió resoluciones sobre un documento que se reconoce por su nombre, se buscan esas.
    referencias.length === 0 && !(tipoDeCasosPedido(lastUser.content) && figuraDeLaPregunta(lastUser.content)) && pareceConsultaDeConsecuencia(lastUser.content)
      ? analizarConsultaDeConsecuencia(lastUser.content)
      : Promise.resolve(null);
  const temaPromesa = referencias.length === 0 ? temaDeLaPregunta(lastUser.content) : Promise.resolve(null);
  const fuentesDelTemaPromesa: Promise<FuentesDelTema | null> =
    referencias.length > 0
      ? Promise.resolve(null)
      : consecuenciaPromesa
          .then(async (consecuencia) => {
            if (consecuencia) {
              const f = await buscarFuentesDeLaConsecuencia(supabase, consecuencia, { ley: leyDelTema, tope: 6 }).catch(
                (e: Error) => {
                  console.error('[chat] fuentes de la consecuencia no se pudieron buscar:', e.message);
                  return null;
                },
              );
              if (f) return f;
            }
            const tema = await temaPromesa;
            return tema ? buscarFuentesDelTema(supabase, tema, { ley: leyDelTema }) : null;
          })
          .catch((e: Error) => {
            // No poder buscarlas no es que no existan: queda en el registro.
            console.error('[chat] fuentes del tema no se pudieron buscar:', e.message);
            return null;
          });
  // El factor o requisito que nombra la pregunta, con el texto de las bases
  // estándar (`factores-y-requisitos.ts`, 28/12/2026).
  const requisito = referencias.length === 0 ? requisitoDeLaPregunta(lastUser.content) : null;
  const requisitoPromesa = requisito
    ? requisitoEnLasBases(supabase, requisito, lastUser.content).catch((e: Error) => {
        console.error('[chat] texto del factor no leído:', e.message);
        return null;
      })
    : Promise.resolve(null);
  const chunksCitados: HybridSearchRow[] = [];
  if (referencias.length > 0) {
    // Se limita a dos documentos por turno: pedir tres o más resúmenes a
    // la vez desborda el contexto y ninguno sale bien.
    for (const ref of referencias.slice(0, 2)) {
      // Por el correlativo numérico, no por la cadena: "01727-2026-TCP-S2"
      // y "Resolución N° 1727-2026-S2" son el mismo documento, y
      // compararlos como texto fallaba por un cero de relleno.
      let q = supabase
        .from('normative_documents')
        .select('id, type, number, title, date')
        .eq('correlativo_num', ref.correlativo)
        .limit(30);
      if (ref.tipo) q = q.eq('type', ref.tipo);
      const { data: candidatos } = await q;

      // El correlativo se repite cada año, así que el año decide.
      let docs = (candidatos ?? []).filter((d) => {
        const numero = String((d as { number: string }).number ?? '');
        const fecha = String((d as { date: string | null }).date ?? '');
        return numero.includes(ref.anio) || fecha.startsWith(ref.anio);
      });

      // Respaldo para los pocos documentos sin correlativo cargado.
      if (docs.length === 0) {
        let alterna = supabase
          .from('normative_documents')
          .select('id, type, number, title, date')
          .ilike('number', ref.patron)
          .limit(4);
        if (ref.tipo) alterna = alterna.eq('type', ref.tipo);
        docs = (await alterna).data ?? [];
      }
      if (docs.length === 0) continue;

      // Con sufijo se puede desambiguar entre salas: "8902-2025-S2" no es
      // "8902-2025-S5".
      const doc =
        (ref.sufijo &&
          docs.find((d) =>
            String((d as { number: string }).number)
              .toLowerCase()
              .includes(ref.sufijo!.toLowerCase()),
          )) ||
        docs[0];
      const meta = doc as { id: string; type: string; number: string; title: string };

      const { data: frags } = await supabase
        .from('normative_chunks')
        .select('id, content, chunk_index')
        .eq('document_id', meta.id)
        .order('chunk_index', { ascending: true });
      if (!frags || frags.length === 0) continue;

      for (const f of seleccionarFragmentos(
        frags as Array<{ id: string; content: string; chunk_index: number }>,
      )) {
        chunksCitados.push({
          chunk_id: f.id,
          document_id: meta.id,
          content: f.content,
          doc_title: meta.title,
          doc_type: meta.type as NormativeDocType,
          doc_number: meta.number,
          // Se marca al máximo para que ningún reordenamiento posterior
          // lo desplace: es el documento que el usuario pidió por su
          // nombre, no un candidato más.
          similarity: 1,
        });
      }
      console.log('[chat] documento_citado', {
        pedido: ref.textoOriginal,
        encontrado: meta.number,
        fragmentos: chunksCitados.length,
      });
    }
  }

  /**
   * Preguntas que piden enumerar casos sobre un tema con nombre propio.
   *
   * "Dame diez casos sobre la 'Integridad en la contratación pública'"
   * no se responde con quince fragmentos parecidos: se responde con diez
   * DOCUMENTOS distintos que traten esa figura. Se buscan por la frase
   * literal y se traen los más recientes; el modelo recibe además el
   * aviso de que hay más, para que no dé a entender que son todos.
   */
  const enumeracion = detectarEnumeracion(lastUser.content);
  let avisoEnumeracion = '';
  if (enumeracion) {
    for (const frase of enumeracion.frases) {
      const { data, error } = await supabase.rpc('buscar_frase', {
        frase,
        // Si nombró al órgano, se le devuelve lo de ese órgano: pidió
        // casos del Tribunal y se le colaban pronunciamientos de la
        // DSAT, que tratan el tema pero no son lo que pidió.
        filtro_tipo: enumeracion.tipo ?? null,
        tope: enumeracion.cantidad,
        fragmentos_por_documento: 2,
      });
      if (error) {
        console.error('[chat] buscar_frase falló:', error.message);
        continue;
      }
      const filas = (data ?? []) as Array<{
        chunk_id: string;
        document_id: string;
        content: string;
        doc_title: string;
        doc_type: NormativeDocType;
        doc_number: string | null;
        hay_mas: boolean;
      }>;
      for (const f of filas) {
        chunksCitados.push({
          chunk_id: f.chunk_id,
          document_id: f.document_id,
          content: f.content,
          doc_title: f.doc_title,
          doc_type: f.doc_type,
          doc_number: f.doc_number,
          // Como el documento pedido por su número: se buscó a
          // propósito, no es un candidato más del parecido.
          similarity: 1,
        });
      }
      const documentos = new Set(filas.map((f) => f.document_id)).size;
      if (documentos > 0) {
        avisoEnumeracion +=
          `

SOBRE "${frase}": se han recuperado ${documentos} documentos que contienen esa expresión literal, ` +
          `de los más recientes hacia atrás${filas[0]?.hay_mas ? ', y hay más en la biblioteca' : ' (no hay más en la biblioteca)'}. ` +
          'Enuméralos como casos distintos, uno por documento, citando su número. ' +
          (filas[0]?.hay_mas
            ? 'Advierte que existen más y que estos son los más recientes, no todos.'
            : '');
      }
      console.log('[chat] enumeracion', { frase, documentos, hay_mas: filas[0]?.hay_mas });
    }
  }

  /**
   * Preguntas por una exigencia («¿se puede pedir ser partner?»): el OECE
   * y el Tribunal la han resuelto en sentidos distintos, y la respuesta
   * tiene que poner delante TODOS los documentos que la tratan, no los
   * dos que más se parezcan a la pregunta (César, 01/10/2026). Se traen
   * por frase literal, como la búsqueda avanzada de la biblioteca.
   */
  let avisoCriterio = '';
  const criterio = enumeracion ? null : await criterioPromesa;
  if (criterio) {
    const CASUISTICA = [
      'pronunciamiento',
      'opinion',
      'resolucion_tce',
      'acuerdo_sala_plena',
      'informe_vicio_nulidad',
      'dictamen',
    ];
    const TOPE_DOCUMENTOS = 14;
    type Tratado = {
      document_id: string;
      doc_type: NormativeDocType;
      doc_number: string | null;
      doc_title: string;
      doc_date: string | null;
      menciones: number;
      fragmentos: Array<{ id: string; indice: number; contenido: string }> | null;
    };
    // Los que TRATAN la exigencia —ordenados por cuántos fragmentos la
    // nombran—, no los más recientes que la mencionan de paso. El término
    // principal primero; los sinónimos solo completan si faltan: «distribuidor
    // autorizado» aparece en cualquier resolución sobre catálogos y, puesto a
    // la par, llenaba los cupos con casos que no venían al caso.
    const porDocumento = new Map<string, Tratado & { termino: string }>();
    for (const [i, termino] of criterio.terminos.entries()) {
      if (i > 0 && porDocumento.size >= 6) break;
      const { data, error } = await supabase.rpc('documentos_que_tratan', {
        frase: termino,
        tipos: CASUISTICA,
        tope: TOPE_DOCUMENTOS,
      });
      if (error) console.error('[chat] documentos_que_tratan falló:', error.message);
      for (const f of (data ?? []) as Tratado[]) {
        if (porDocumento.size >= TOPE_DOCUMENTOS) break;
        if (!porDocumento.has(f.document_id)) porDocumento.set(f.document_id, { ...f, termino });
      }
    }
    // Al modelo, del más reciente al más antiguo: así ve primero el criterio vigente.
    const elegidos = [...porDocumento.values()].sort((a, b) => (b.doc_date ?? '').localeCompare(a.doc_date ?? ''));
    for (const f of elegidos) {
      const piezas = elegirFragmentosDeCriterio(f.fragmentos ?? [], f.termino);
      for (const pieza of piezas) {
        if (chunksCitados.some((c) => c.chunk_id === pieza.id)) continue;
        chunksCitados.push({
          chunk_id: pieza.id,
          document_id: f.document_id,
          content: pieza.contenido,
          doc_title: f.doc_title,
          doc_type: f.doc_type,
          doc_number: f.doc_number,
          similarity: 1,
        });
      }
    }
    const documentos: DocumentoDeCriterio[] = elegidos.map((f) => ({
      tipo: f.doc_type,
      numero: f.doc_number,
      titulo: f.doc_title,
      fecha: f.doc_date,
      termino: f.termino,
    }));
    avisoCriterio = bloqueDeCriterio(criterio, documentos);
    console.log('[chat] criterio', {
      exigencia: criterio.exigencia,
      terminos: criterio.terminos,
      documentos: documentos.length,
    });
  }

  // La consecuencia de un defecto de la oferta: sus documentos llegan con
  // las fuentes del tema; aquí, la estructura de la respuesta. Si la
  // pregunta es además por una exigencia, manda la de criterio.
  const consecuencia = enumeracion || criterio ? null : await consecuenciaPromesa;
  if (consecuencia) console.log('[chat] consecuencia', consecuencia);
  // Por documento, las frases en que el Tribunal dice qué consecuencia
  // aplicó; se llenan al leer sus fragmentos, más abajo.
  let decisionesDeConsecuencia = new Map<string, string[]>();
  const yaResueltas = new Set<string>();
  let avisoConsecuencia = '';

  let sources: ChatSource[] = [];

  // Optimización 08/07/2026: los 2-5 embeds (query + expanded + N focales)
  // NO tienen dependencia entre sí — antes se hacían secuencialmente y
  // sumaban 1.5-3s de latencia antes del primer token. Ahora se lanzan
  // TODOS en paralelo con Promise.all. Cada embed sigue individualmente
  // resiliente a fallo (se retorna null y el pipeline sigue).
  //
  // `embedOne` puede throw; envolvemos en un allSettled-style para que
  // un fallo aislado no aborte todo el retrieval.
  const safeEmbed = (text: string) =>
    embedOne(text, 'RETRIEVAL_QUERY').catch((err: Error) => {
      console.error('[chat] embed_failed', {
        text_preview: text.slice(0, 60),
        err: err.message,
      });
      return null as number[] | null;
    });

  const embedPromises: Promise<number[] | null>[] = [safeEmbed(lastUser.content)];
  const doExpanded = !!expandedQuery && expandedQuery !== lastUser.content;
  if (doExpanded) embedPromises.push(safeEmbed(expandedQuery));
  const focalStartIdx = embedPromises.length;
  for (const focal of focalQueries) embedPromises.push(safeEmbed(focal));
  const panoramicStartIdx = embedPromises.length;
  for (const facet of panoramicFacets) embedPromises.push(safeEmbed(facet));

  const allEmbeds = await Promise.all(embedPromises);
  queryEmbedding = allEmbeds[0];
  expandedEmbedding = doExpanded ? allEmbeds[1] : null;
  const focalEmbeddings = allEmbeds.slice(focalStartIdx, panoramicStartIdx);
  const panoramicEmbeddings = allEmbeds.slice(panoramicStartIdx);

  // 2. Hybrid search + rerank.
  //    Sobre-recuperamos 2x para que el rerank tenga margen. Sin esto,
  //    el chunk correcto de Ley/Reglamento puede quedar fuera del top
  //    cuando pronunciamientos aplicando el mismo concepto ganan la
  //    similaridad por repetir vocabulario (bug reportado 01/07/2026:
  //    Art. 66.6 sobre prevalencia NO aparecía en top-6 mientras el
  //    Pronunciamiento 298 y Directiva 003 dominaban).
  //
  //    Fallback FTS-only: si el embedding falló arriba, usamos vector
  //    de zeros para que hybrid_search igual devuelva resultados por
  //    text search. Es peor calidad pero MEJOR que 0 fuentes.
  const searchEmbedding = queryEmbedding ?? new Array(1024).fill(0);
  {
    // Oversample capado a 15 (era 30). Feedback César 01/07/2026 tras
    // audit de 4 preguntas fallidas: match_count > 15 causa timeout en
    // hybrid_search sobre el corpus de 12k chunks (statement_timeout
    // Postgres). Cuando timeout, devuelve 0 filas → "no encontré info".
    // Con 15 el rerank sigue teniendo margen y el chat ya trae los
    // chunks correctos.
    const oversample = Math.min(MAX_CHUNKS + 3, 15);
    const { data: chunks, error: searchError } = await supabase.rpc('hybrid_search', {
      query_text: lastUser.content,
      query_embedding: searchEmbedding,
      match_count: oversample,
      filter_type: null,
      filter_law: lawFilter,
    });

    if (searchError) {
      console.error('[chat] hybrid_search_failed', {
        error: searchError.message,
        code: searchError.code,
        fts_only: !queryEmbedding,
      });
    } else if (chunks) {
      let combined = chunks as HybridSearchRow[];

      // 2b. Segunda búsqueda con la query expandida — mergea chunks
      //     técnicos que la query natural no traía.
      if (expandedEmbedding) {
        const seenIds = new Set(combined.map((c) => c.chunk_id));
        const { data: extraChunks } = await supabase.rpc('hybrid_search', {
          query_text: expandedQuery,
          query_embedding: expandedEmbedding,
          match_count: 10,
          filter_type: null,
          filter_law: lawFilter,
        });
        if (extraChunks) {
          for (const c of extraChunks as HybridSearchRow[]) {
            if (!seenIds.has(c.chunk_id)) {
              combined.push(c);
              seenIds.add(c.chunk_id);
            }
          }
        }

      }

      // 2c. Búsquedas FOCALIZADAS por artículo — una por patrón que la
      //     expansión detectó. Cada focal es concentrada ("artículo 226
      //     contrato menor 8 UIT") y se ejecuta con filter_type='ley'
      //     para garantizar que el chunk base de la Ley 32069 entre al
      //     pool aunque quede por debajo en similarity global. Ver
      //     voice-search.ts para el diagnóstico completo.
      if (queryEmbedding && focalQueries.length > 0) {
        const seenIds = new Set(combined.map((c) => c.chunk_id));
        // Los N focal RPCs son independientes — Promise.all para
        // paralelizarlos (antes se iban en secuencia sumando 200-400ms
        // por focal). Los embeds YA se calcularon en paralelo arriba;
        // aquí solo hacemos hybrid_search.
        const focalResults = await Promise.all(
          focalQueries.map(async (focal, i) => {
            const focalEmb = focalEmbeddings[i];
            if (!focalEmb) return null;
            const { data } = await supabase.rpc('hybrid_search', {
              query_text: focal,
              query_embedding: focalEmb,
              // Cada focal busca dentro del tipo de norma al que apunta.
              // Estaba fijado a 'ley', lo que anulaba toda focal dirigida
              // a una directiva o al TUPA. Ver tipoDeFoco().
              filter_type: tipoDeFoco(focal),
              match_count: tipoDeFoco(focal) === 'ley' ? 3 : 6,
              filter_law: lawFilter,
            });
            return data as HybridSearchRow[] | null;
          }),
        );
        for (const rows of focalResults) {
          if (!rows) continue;
          for (const c of rows) {
            if (!seenIds.has(c.chunk_id)) {
              combined.push(c);
              seenIds.add(c.chunk_id);
            }
          }
        }
      }

      // 2c-ter. RESCATE DE FUENTE PRIMARIA — CONDICIONAL.
      //     Regla general: si tras las búsquedas anteriores el pool ya
      //     trae suficientes chunks de Ley/Reglamento, no se toca nada.
      //     Solo cuando la norma base está ausente (o casi) se activan
      //     dos rescates:
      //       a) reescribir la consulta a lenguaje jurídico y buscar con
      //          eso (resuelve el desajuste coloquial↔normativo);
      //       b) repetir la consulta original filtrada a Ley/Reglamento.
      //     Es deliberadamente un FALLBACK y no un paso permanente:
      //     inyectar normas en toda consulta desplaza a los fragmentos
      //     que sí responden (medido: la voz cayó de 100% a 10% en
      //     "modalidades de contratación" cuando se hacía siempre).
      const esPrimariaTipo = (t: string) => t === 'ley' || t === 'reglamento';
      const RESERVA_PRIMARIA = 3;
      const primariasEnPool = combined.filter((c) =>
        esPrimariaTipo(c.doc_type),
      ).length;
      const necesitaRescate = primariasEnPool < RESERVA_PRIMARIA;

      // La reescritura jurídica se calcula UNA vez y la usan dos cosas:
      // el rescate condicional de abajo y el ancla normativa. Antes solo
      // se pedía cuando faltaban normas en el pool, y esa condición es
      // justo la que fallaba (ver el ancla).
      const rewrites = queryEmbedding ? await rewriteToLegalQueries(lastUser.content) : [];

      if (necesitaRescate && queryEmbedding) {
        if (rewrites.length > 0) {
          const seenIds = new Set(combined.map((c) => c.chunk_id));
          const rewriteEmbs = await Promise.all(rewrites.map(safeEmbed));
          const resultados = await Promise.all(
            rewrites.flatMap((frase, i) => {
              const emb = rewriteEmbs[i];
              if (!emb) return [];
              return (['ley', 'reglamento'] as const).map(async (tipo) => {
                const { data } = await supabase.rpc('hybrid_search', {
                  query_text: frase,
                  query_embedding: emb,
                  match_count: 3,
                  filter_type: tipo,
                  filter_law: lawFilter,
                });
                return data as HybridSearchRow[] | null;
              });
            }),
          );
          for (const rows of resultados) {
            if (!rows) continue;
            for (const c of rows) {
              if (!seenIds.has(c.chunk_id)) {
                combined.push(c);
                seenIds.add(c.chunk_id);
              }
            }
          }
        }
      }

      // 2c-quater. Segundo rescate (solo si sigue faltando norma base):
      //     repetir la consulta ORIGINAL filtrada a Ley y Reglamento.
      //     Origen (01/08/2026): César preguntó "si la entidad no tiene
      //     listo el contrato dentro de los tres días hábiles..." y los
      //     18 chunks recuperados fueron pronunciamientos sobre plazos de
      //     consultas; el Art. 91 del Reglamento (que responde exacto:
      //     requerir con 5 días hábiles y quedar liberado) nunca entró al
      //     contexto y el chat respondió "no aparece regulado".
      if (necesitaRescate && queryEmbedding) {
        const seenIds = new Set(combined.map((c) => c.chunk_id));
        const primarias = await Promise.all(
          (['ley', 'reglamento'] as const).map(async (tipo) => {
            const { data } = await supabase.rpc('hybrid_search', {
              query_text: lastUser.content,
              query_embedding: queryEmbedding,
              match_count: 4,
              filter_type: tipo,
              filter_law: lawFilter,
            });
            return data as HybridSearchRow[] | null;
          }),
        );
        for (const rows of primarias) {
          if (!rows) continue;
          for (const c of rows) {
            if (!seenIds.has(c.chunk_id)) {
              combined.push(c);
              seenIds.add(c.chunk_id);
            }
          }
        }
      }


      // 2c-quinquies. ANCLA NORMATIVA — siempre, y con cupo propio.
      //
      //     Los dos rescates de arriba se activan cuando el pool trae
      //     MENOS DE TRES fragmentos de Ley o Reglamento. Medido el
      //     07/09/2026 con las nueve preguntas de examen que mandó
      //     César: en todas había OCHO fragmentos de norma, así que la
      //     condición nunca se cumplía —y en tres de ellas el artículo
      //     que resolvía la pregunta no estaba entre esos ocho—. El
      //     artículo 295.1 (la contratación por MDA no lleva interacción
      //     con el mercado), el 54.3 (la necesidad debe estar en el CMN
      //     antes de aprobar el expediente) y el 14.2 nunca llegaban.
      //     Contar normas no dice si son LAS normas.
      //
      //     Lo mismo pasaba con la pregunta de la firma que falta en un
      //     anexo: el artículo 78 quedaba en el puesto 31 de la
      //     búsqueda filtrada a «ley», y el rescate coge ocho.
      //
      //     La causa es siempre la misma: la pregunta habla del caso
      //     —firma, anexo, mobiliario, vigilancia— y el artículo habla
      //     de la institución jurídica. Por eso se busca con la
      //     reescritura, que traduce una a la otra, y por eso basta con
      //     UNA pieza por frase reescrita: no se trata de inundar el
      //     contexto de norma, sino de que la norma que resuelve esté.
      //
      //     El cupo es deliberadamente pequeño. Ya se midió que añadir
      //     ocho fragmentos extra, aunque contengan el concepto exacto,
      //     reparte la atención del modelo y empeora la respuesta (ver
      //     la nota de las facetas, más abajo).
      const ANCLAS_POR_FRASE = 3;
      // Cuántas se GARANTIZAN. Las demás entran al pool y compiten.
      //
      // Medido el 07/09/2026: garantizando las seis, la pregunta por
      // el plazo de ampliación en obras pasó de acertar siempre a
      // contestar «en los fragmentos disponibles no aparece el
      // plazo» en cuatro de doce vueltas. El artículo 200 estaba en
      // el pool y lo echaba fuera el propio rescate: seis plazas de
      // quince son el cuarenta por ciento del contexto.
      const TOPE_ANCLAS_GARANTIZADAS = 4;
      const anclasNorma: HybridSearchRow[] = [];
      if (rewrites.length > 0) {
        const seenIds = new Set(combined.map((c) => c.chunk_id));
        const embs = await Promise.all(rewrites.map(safeEmbed));
        for (let i = 0; i < rewrites.length; i++) {
          const emb = embs[i];
          if (!emb) continue;
          const porTipo = await Promise.all(
            (['ley', 'reglamento'] as const).map(async (tipo) => {
              const { data } = await supabase.rpc('hybrid_search', {
                query_text: rewrites[i],
                query_embedding: emb,
                match_count: ANCLAS_POR_FRASE * 2,
                filter_type: tipo,
                filter_law: lawFilter,
              });
              return (data as HybridSearchRow[] | null) ?? [];
            }),
          );
          // Varias por frase, no una. Medido el 07/09/2026: con la
          // reescritura «inclusión obligatoria de la contratación en el
          // plan anual antes de convocar», el artículo 54.3 —el que
          // resuelve la pregunta— aparece en el PUESTO 4 de su propia
          // búsqueda. Quedarse con el primero no lo alcanzaba.
          const ordenadas = porTipo
            .flat()
            .sort((a, b) => b.similarity - a.similarity);
          // Si lo mejor que encuentra la traducción jurídica ya está en
          // el pool, la recuperación normal acertó: anclar solo añadiría
          // ruido, y eso está medido —la pregunta por el plazo de
          // ampliación en obras empeoraba al anclarla—.
          if (ordenadas.length === 0 || seenIds.has(ordenadas[0].chunk_id)) continue;
          const candidatas = ordenadas
            .filter((c) => !anclasNorma.some((x) => x.chunk_id === c.chunk_id))
            .slice(0, ANCLAS_POR_FRASE);
          for (const c of candidatas) {
            anclasNorma.push(c);
            if (!seenIds.has(c.chunk_id)) {
              combined.push(c);
              seenIds.add(c.chunk_id);
            }
          }
        }
      }

      // 2d. Búsquedas PANORÁMICAS por facetas — cuando el usuario pide
      //     un resumen/panorámica de un tema ("resúmeme todo sobre X"),
      //     ejecutamos 4-6 sub-búsquedas por facetas típicas (tipos,
      //     definición, requisitos, procedimiento, excepciones, alcance)
      //     para no perder cobertura temática. Feedback César 13/07/2026:
      //     A-LexIA se iba por otro lado en preguntas transversales.
      // Guardamos el TOP-1 de cada faceta para garantizar cobertura tras
      // el rerank final — sin esto, el corte a 25 por similarity global
      // eliminaba facetas enteras (test 24/07/2026: "contratos menores"
      // y "CPI" desaparecían de la síntesis de modalidades).
      const facetTopChunks: HybridSearchRow[] = [];
      if (panoramicFacets.length > 0 && panoramicEmbeddings.length > 0) {
        const seenIds = new Set(combined.map((c) => c.chunk_id));
        const panoramicResults = await Promise.all(
          panoramicFacets.map(async (facet, i) => {
            const emb = panoramicEmbeddings[i];
            if (!emb) return null;
            const { data } = await supabase.rpc('hybrid_search', {
              query_text: facet,
              query_embedding: emb,
              match_count: 5,
              filter_type: null,
              filter_law: lawFilter,
            });
            return data as HybridSearchRow[] | null;
          }),
        );
        // NO se rescatan las facetas que solo ven casuística. Se probó
        // y se midió que empeora, así que queda anotado para que nadie
        // lo reintente creyendo que es una mejora evidente.
        //
        // La idea (09/08/2026): tras ingerir 2,400 pronunciamientos,
        // cuatro de las seis facetas de la pregunta sobre contrataciones
        // de emergencia devolvían 12 de 12 pronunciamientos y cero
        // norma. Repetir esas facetas excluyendo casuística —resolución,
        // pronunciamiento y opinión— traía la Ley y las bases estándar.
        //
        // La RECUPERACIÓN mejoró de verdad: de 6 a 9 de 9 conceptos
        // clave presentes en el contexto. Y la RESPUESTA empeoró:
        //
        //     con rescate     Q6 46%  ·  Q8 58%  ·  promedio 85%
        //     sin rescate     Q6 69%  ·  Q8 92%  ·  promedio 93%
        //
        // Ocho fragmentos extra, aunque contengan el concepto exacto,
        // reparten la atención del modelo y le hacen dejar de enunciar
        // puntos que antes acertaba. Es la misma lección que dejaron las
        // reglas de prompt revertidas en prompts.ts: más contexto no es
        // más respuesta.
        //
        // Lo que SÍ se conserva de ese trabajo es la infraestructura que
        // destapó: hybrid_search acepta exclude_types y amplía ef_search
        // cuando hay filtro (migraciones 0045 y 0047). Sin eso, TODA
        // búsqueda filtrada venía recortada en silencio por el
        // post-filtrado del índice HNSW —incluido el rescate de fuente
        // primaria— y nadie lo había notado.

        for (const rows of panoramicResults) {
          if (!rows) continue;
          // Top-2 por faceta (antes top-1). Tras el re-troceado del
          // 01/08/2026 los fragmentos son más granulares —cada uno cubre
          // menos terreno—, así que una faceta necesita 2 para quedar
          // representada. Medido: con top-1 la cobertura panorámica cayó.
          if (rows.length > 0) facetTopChunks.push(rows[0]);
          if (rows.length > 1) facetTopChunks.push(rows[1]);
          for (const c of rows) {
            if (!seenIds.has(c.chunk_id)) {
              combined.push(c);
              seenIds.add(c.chunk_id);
            }
          }
        }
      }

      // Cuando es panorámica, mantenemos MÁS chunks en el pool final
      // (25 vs 15) para que el LLM tenga cobertura completa del tema
      // al sintetizar. El system prompt condicional le indica que
      // agrupe en secciones enumeradas.
      // Presupuesto panorámico ampliado a 32 (antes 25): el re-troceado
      // del 01/08/2026 hizo los fragmentos más granulares, así que cubrir
      // un tema completo requiere más piezas.
      // Si el usuario nombró un documento, su contenido va PRIMERO y no
      // compite por el cupo: es lo que pidió. El resto del pool queda
      // como contexto complementario.
      // Lo derogado, vencido o retirado de la biblioteca tampoco se cita
      // (documento 11 de César, 30/09/2026; ver lib/normativa/ocultos).
      {
        const ocultos = await idsOcultos(supabase);
        for (let i = combined.length - 1; i >= 0; i--) {
          if (ocultos.has(combined[i].document_id)) combined.splice(i, 1);
        }
      }
      const presupuesto = panoramic ? Math.min(MAX_CHUNKS + 17, 32) : MAX_CHUNKS;
      const finalMaxChunks = Math.max(presupuesto - chunksCitados.length, 6);
      let reranked = rerankChunks(combined, lastUser.content, finalMaxChunks);
      if (chunksCitados.length > 0) {
        const yaEsta = new Set(chunksCitados.map((c) => c.chunk_id));
        reranked = [...chunksCitados, ...reranked.filter((c) => !yaEsta.has(c.chunk_id))];
      }

      // COBERTURA POR FACETA: garantizar que el top-1 de cada faceta
      // sobreviva el corte. Si el rerank lo dejó fuera, lo re-inyectamos
      // (reemplazando los últimos del ranking para no exceder el límite).
      // El ancla normativa sobrevive igual que el top-1 de cada faceta:
      // de nada sirve traer el artículo si el rerank —que puntúa contra
      // la pregunta del usuario, no contra su traducción jurídica— lo
      // deja fuera. Es justo el desajuste que motivó el ancla.
      if (anclasNorma.length > 0) {
        const inFinal = new Set(reranked.map((c) => c.chunk_id));
        const faltan = anclasNorma
          .filter((c) => !inFinal.has(c.chunk_id))
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, TOPE_ANCLAS_GARANTIZADAS);
        // Se AÑADEN, no sustituyen: lo que había en el pool llegó ahí por
        // su similitud con la pregunta, y sacarlo para meter el artículo
        // es cambiar un acierto por otro.
        if (faltan.length > 0) reranked = [...reranked, ...faltan];
      }

      if (facetTopChunks.length > 0) {
        const inFinal = new Set(reranked.map((c) => c.chunk_id));
        const missing = facetTopChunks.filter((c) => !inFinal.has(c.chunk_id));
        // Dedup dentro de missing (2 facetas pueden compartir top-1)
        const uniqueMissing = [...new Map(missing.map((c) => [c.chunk_id, c])).values()];
        if (uniqueMissing.length > 0) {
          const keep = Math.max(reranked.length - uniqueMissing.length, 0);
          reranked = [...reranked.slice(0, keep), ...uniqueMissing];
        }
      }

      // CUPO GARANTIZADO DE FUENTE PRIMARIA — regla general, no atada a
      // ningún tema. Si el pool trajo chunks de la Ley o el Reglamento,
      // al menos los 3 mejores sobreviven el corte final, aunque su
      // similitud quede por debajo de fuentes secundarias más verbosas
      // (pronunciamientos y resoluciones citan largamente el caso y
      // ganan similitud superficial). Sin este cupo, una pregunta
      // narrativa puede llegar al modelo sin una sola norma base — que
      // es exactamente lo que produce el "no aparece regulado".
      // También es el blindaje necesario antes de ingerir las ~37 mil
      // resoluciones del Tribunal: sin él inundarían todas las consultas.
      {
        const yaPrimarias = reranked.filter((c) => esPrimariaTipo(c.doc_type)).length;
        if (yaPrimarias < RESERVA_PRIMARIA) {
          const inFinal = new Set(reranked.map((c) => c.chunk_id));
          const candidatas = combined
            .filter((c) => esPrimariaTipo(c.doc_type) && !inFinal.has(c.chunk_id))
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, RESERVA_PRIMARIA - yaPrimarias);
          if (candidatas.length > 0) {
            const keep = Math.max(reranked.length - candidatas.length, 0);
            reranked = [...reranked.slice(0, keep), ...candidatas];
          }
        }
      }
      // FUENTES DEL TEMA — los documentos que contienen las
      //     expresiones del problema, no los que más se parecen a la
      //     pregunta. Con la de César del 16/10/2026 (experiencia en un
      //     servicio acreditada con contratos de obra), la búsqueda por
      //     parecido trajo 17 documentos —una directiva de homologación
      //     entre ellos— y la respuesta citó dos; con «servicios
      //     similares» + «obras similares» hay 74 que tratan el punto.
      //     Se AÑADEN unos pocos, con el fragmento donde se decide, sin
      //     quitar plaza a nada: con la consulta de criterio activa, que
      //     ya trae los suyos, menos. Van aquí, después de los cupos de
      //     facetas y de norma, porque esos sustituyen a los ÚLTIMOS del
      //     ranking y se los llevarían.
      {
        const fuentesDelTema = await fuentesDelTemaPromesa;
        if (fuentesDelTema) {
          // Los que ya llegan al modelo (lo que el rerank dejó, más lo pedido
          // por su número) no se repiten: la plaza es para documentos nuevos.
          const presentes = new Set(reranked.map((c) => c.document_id));
          // En la consulta por la consecuencia de un defecto los documentos
          // ya vienen elegidos, y se leen aunque el parecido haya traído
          // algún fragmento suyo: hace falta el análisis y la parte
          // resolutiva, no el fragmento que más se parece a la pregunta.
          const lectura = fuentesDelTema.lectura;
          const casosPedidos = !lectura && fuentesDelTema.tipoPedido ? await casosParaElModelo(supabase, fuentesDelTema, 8).catch(() => []) : [];
          const elegidos = lectura
            ? lectura.ids
                .map((id) => fuentesDelTema.documentos.find((d) => d.document_id === id))
                .filter((d): d is NonNullable<typeof d> => !!d)
            : casosPedidos.length > 0
              ? [...new Set(casosPedidos.map((p) => p.doc))]
              : elegirParaElModelo(fuentesDelTema.documentos, criterio ? 4 : 8, presentes);
          try {
            let piezas: Array<{ id: string; document_id: string; content: string; doc: (typeof elegidos)[number] }>;
            if (lectura) {
              const leido = await fragmentosDeLaConsecuencia(supabase, elegidos, lectura);
              piezas = leido.piezas;
              decisionesDeConsecuencia = leido.decisiones;
            } else if (casosPedidos.length > 0) {
              piezas = casosPedidos;
            } else {
              piezas = soloLasQueDeciden(fuentesDelTema, await fragmentosParaElModelo(supabase, elegidos, [...fuentesDelTema.terminos, ...fuentesDelTema.objeto], 2, siNombraElRequisito(fuentesDelTema), fuentesDelTema.requisito ? (fuentesDelTema.filas ??= new Map()) : undefined));
            }
            const yaEsta = new Set(reranked.map((c) => c.chunk_id));
            for (const p of piezas) {
              if (yaEsta.has(p.id)) continue;
              reranked.push({
                chunk_id: p.id,
                document_id: p.document_id,
                content: p.content,
                doc_title: p.doc.titulo,
                doc_type: p.doc.tipo,
                doc_number: p.doc.numero,
                similarity: 1,
              });
            }
            console.log('[chat] fuentes_del_tema', {
              terminos: fuentesDelTema.terminos,
              total: fuentesDelTema.total,
              listados: fuentesDelTema.documentos.length,
              al_modelo: elegidos.length,
              fragmentos: piezas.length,
            });
          } catch (e) {
            console.error('[chat] fragmentos del tema no se pudieron leer:', (e as Error).message);
          }
        }
      }

      // COSIDO DE FRAGMENTOS VECINOS — regla general (ver
      // neighbor-chunks.ts). El troceado parte los documentos por
      // tamaño, no por unidad normativa, así que artículos, tablas y
      // enumeraciones quedan cortados a la mitad. Traemos el fragmento
      // contiguo de los más relevantes para que el detalle (cifras,
      // plazos, tablas) llegue completo. Se AGREGAN sin desplazar a los
      // ya seleccionados, así ninguna respuesta que hoy funciona pierde
      // información.
      {
        const vecinos = await fetchNeighborChunks(supabase, reranked, {
          // En panorámicas se cose MÁS: el tema abarca artículos
          // consecutivos (ej. emergencias: arts. 280-290) y con los
          // fragmentos ya granulares hay que recuperar el tramo contiguo.
          topN: panoramic ? 8 : 5,
          maxAdd: panoramic ? 8 : 5,
        });
        if (vecinos.length > 0) {
          reranked = mergeNeighbors(reranked, vecinos as HybridSearchRow[]);
        }
      }

      // Orden de PRELACIÓN NORMATIVA (observación César 27/07/2026):
      // "primero la ley, el reglamento y luego los demás documentos".
      // Sort estable: dentro de cada nivel se mantiene el orden por
      // relevancia del rerank. Esto define la numeración [N] del prompt
      // y el orden en que el usuario ve las fuentes.
      const PRELACION: Record<string, number> = {
        ley: 0,
        reglamento: 1,
        directiva: 2,
        // El acuerdo de Sala Plena fija el criterio que aplican todas las
        // salas: va delante de las resoluciones que lo aplican.
        acuerdo_sala_plena: 3,
        opinion: 3,
        pronunciamiento: 4,
        informe_vicio_nulidad: 4,
        dictamen: 4,
        resolucion: 5,
        resolucion_tce: 5,
        guia: 6,
        bases_estandar: 7,
        manual_seace: 8,
        tupa: 9,
      };
      reranked = [...reranked].sort(
        (a, b) => (PRELACION[a.doc_type] ?? 10) - (PRELACION[b.doc_type] ?? 10),
      );
      sources = reranked.map((c) => ({
        chunk_id: c.chunk_id,
        doc_id: c.document_id,
        doc_title: c.doc_title,
        doc_type: c.doc_type,
        doc_number: c.doc_number,
        snippet: c.content,
      }));
    }
    /**
     * La norma tiene que estar, aunque el parecido no la traiga.
     *
     * Medido con la pregunta de César sobre la ampliación de plazo: de
     * quince fragmentos recuperados, CATORCE eran opiniones de entre
     * 2021 y 2024 —todas de la norma anterior— y uno solo era norma
     * vigente. Cinco decían "siete (7) días" y dos "diez (10) días". Con
     * esa mayoría el modelo respondió siete; el numeral 142.3 del
     * Reglamento dice diez.
     *
     * Por eso se pide expresamente lo que manda: unos fragmentos de la
     * Ley y del Reglamento para la misma consulta. No sustituyen a nada
     * —se añaden— y el orden por jerarquía los pone delante.
     *
     * Eran tres por tipo hasta el 01/09/2026. César preguntó cómo se
     * llama, en los contratos menores, la actuación con la que la DEC
     * determina el precio; el artículo 228.2 del Reglamento lo dice
     * —«solicita y recibe cotizaciones»— y salía en la posición siete
     * de su tipo, así que no entraba y la respuesta se construía sobre
     * fuentes de menor rango. Ocho es lo medido: con tres fallaba, con
     * ocho entra y el resto de la batería no se mueve.
     */
    if (queryEmbedding) {
      /**
       * No se pide `reglamento`, y no es un olvido.
       *
       * El articulado del Reglamento de la Ley N° 32069 vive dentro del
       * documento consolidado que Editora Perú publica junto con la
       * Ley, y ese documento está guardado como `ley`. Los únicos
       * documentos de tipo `reglamento` son dos decretos supremos de
       * alcance estrecho —la reactivación de obras paralizadas y las
       * equivalencias por la entrada en vigencia de la Ley—, así que
       * pedir «tráeme el Reglamento» devolvía ocho fragmentos sobre
       * obras paralizadas para cualquier pregunta, y llegaban
       * etiquetados como norma que obliga. Medido el 01/09/2026 sobre
       * ocho preguntas: los 64 puestos, los 64, eran de esas dos
       * normas. Los dos siguen alcanzables por la búsqueda general
       * cuando la pregunta va de lo suyo.
       */
      const deCapa1 = await Promise.all(
        (['ley', 'directiva', 'criterio_validado'] as const).map(async (tipo) => {
          const { data, error } = await supabase.rpc('hybrid_search', {
            query_text: lastUser.content.slice(0, 400),
            query_embedding: queryEmbedding as unknown as number[],
            match_count: 8,
            filter_type: tipo,
          });
          if (error) {
            console.error('[chat] búsqueda de capa 1 falló:', tipo, error.message);
            return [];
          }
          const filas = (data ?? []) as HybridSearchRow[];
          return descartarLosQueNoVienenAlCaso(filas, tipo);
        }),
      );

      const yaEstan = new Set(sources.map((s) => s.chunk_id));
      const norma = deCapa1
        .flat()
        .filter((c) => !yaEstan.has(c.chunk_id))
        .map((c) => ({
          chunk_id: c.chunk_id,
          doc_id: c.document_id,
          doc_title: c.doc_title,
          doc_type: c.doc_type,
          doc_number: c.doc_number,
          snippet: c.content,
        }));
      if (norma.length > 0) {
        sources = [...norma, ...sources];
        console.log('[chat] capa_1_anadida', { fragmentos: norma.length });
      }

      /**
       * Los acuerdos de Sala Plena se buscan aparte, y entran solo si
       * vienen al caso.
       *
       * Son cuarenta frente a treinta y siete mil resoluciones, y cada
       * resolución que aplica un acuerdo lo cita: en la búsqueda general
       * el acuerdo queda sepultado bajo las resoluciones que lo repiten.
       * Preguntando por la firma escaneada en la apelación, el Acuerdo
       * N° 003-2025/TCP —que es exactamente eso— no salía entre los
       * veinte primeros.
       *
       * No se hace como con la capa 1, que filtra contra el mejor de su
       * propio tipo: eso siempre deja pasar uno, venga o no a cuento. Se
       * compara con el mejor resultado de la búsqueda general. Medido el
       * 23/09/2026 sobre diez preguntas: cuando el acuerdo es el que
       * responde queda a 0,036 o menos del mejor resultado; cuando no
       * tiene que ver, a 0,139 o más.
       */
      const mejorGeneral = Math.max(0, ...(chunks as HybridSearchRow[]).map((c) => c.similarity));
      const { data: deSalaPlena, error: errSalaPlena } = await supabase.rpc('hybrid_search', {
        query_text: lastUser.content,
        query_embedding: searchEmbedding,
        match_count: 2,
        filter_type: 'acuerdo_sala_plena',
        filter_law: lawFilter,
      });
      if (errSalaPlena) {
        console.error('[chat] búsqueda de acuerdos de Sala Plena falló:', errSalaPlena.message);
      } else {
        const presentes = new Set(sources.map((s) => s.chunk_id));
        const acuerdos = ((deSalaPlena ?? []) as HybridSearchRow[])
          .filter((c) => c.similarity >= mejorGeneral - MARGEN_SALA_PLENA && !presentes.has(c.chunk_id))
          .map((c) => ({
            chunk_id: c.chunk_id,
            doc_id: c.document_id,
            doc_title: c.doc_title,
            doc_type: c.doc_type,
            doc_number: c.doc_number,
            snippet: c.content,
          }));
        if (acuerdos.length > 0) {
          // Detrás de la norma y delante de las resoluciones que lo aplican.
          sources = [...sources.slice(0, norma.length), ...acuerdos, ...sources.slice(norma.length)];
          console.log('[chat] sala_plena_anadida', { fragmentos: acuerdos.length });
        }
      }

      /**
       * Si piden quince preguntas, hay que buscar quince veces.
       *
       * Una sola búsqueda con «genérame quince preguntas sobre la fase
       * de selección» trae fragmentos sobre generalidades, y el modelo
       * tiene que escribir quince respuestas concretas: rellena con lo
       * que recuerda. Es de donde salió la cifra inventada que reportó
       * César el 31/08/2026.
       */
      const enBloque = detectarGeneracionEnBloque(lastUser.content);
      if (enBloque) {
        try {
          const temas = await temasDeLaPeticion(lastUser.content, enBloque.cuantas ?? 8);
          const porTema = await Promise.all(
            temas.map(async (tema) => {
              const emb = await embedOne(tema, 'RETRIEVAL_QUERY');
              const { data } = await supabase.rpc('hybrid_search', {
                query_text: tema,
                query_embedding: emb as unknown as number[],
                match_count: 4,
                filter_type: null,
              });
              return (data ?? []) as HybridSearchRow[];
            }),
          );
          const vistos = new Set(sources.map((s) => s.chunk_id));
          const extra = porTema
            .flat()
            .filter((c) => !vistos.has(c.chunk_id) && (vistos.add(c.chunk_id), true))
            .map((c) => ({
              chunk_id: c.chunk_id,
              doc_id: c.document_id,
              doc_title: c.doc_title,
              doc_type: c.doc_type,
              doc_number: c.doc_number,
              snippet: c.content,
            }));
          sources = [...sources, ...extra];
          console.log('[chat] generacion_en_bloque', {
            temas: temas.length,
            fragmentos: extra.length,
          });
        } catch (e) {
          // Si falla, se responde con lo que ya se tiene: es una mejora
          // de la recuperación, no un requisito para contestar.
          console.error('[chat] generacion_en_bloque falló', e);
        }
      }
    }

    // Log diagnóstico: registra el resultado del retrieval por request.
    // Útil cuando el usuario reporta "no vienen fuentes" — permite
    // distinguir 0 chunks (retrieval vacío) vs. chunks OK pero header
    // truncado por Vercel edge.
    console.log('[chat] retrieval', {
      fts_only: !queryEmbedding,
      chunks_returned: (chunks as HybridSearchRow[] | null)?.length ?? 0,
      sources_final: sources.length,
    });
  }

  // 2b. Búsqueda de Q&A del balotario OECE (entrenamiento adicional).
  //     Se llama SIEMPRE que hay embedding — la función SQL filtra por
  //     min_similarity 0.75 así que solo devuelve Q&A muy relacionados.
  //     Si la consulta del usuario NO es tipo examen, retorna vacío y
  //     no afecta al contexto. Si SÍ matchea, esas Q&A curadas se
  //     inyectan como "material de referencia adicional" en el prompt.
  let trainingQA: Array<{
    section: string | null;
    question: string;
    options: Record<'a' | 'b' | 'c' | 'd', string | null>;
    correctLetter: 'a' | 'b' | 'c' | 'd';
    correctText: string | null;
    similarity: number;
  }> = [];
  if (queryEmbedding) {
    const { data: qaData, error: qaError } = await supabase.rpc('search_training_qa', {
      query_embedding: queryEmbedding,
      match_count: 3,
      min_similarity: 0.75,
    });
    if (qaError) {
      // Si la tabla no existe (migración 0030 aún no aplicada), degradamos silenciosamente.
      if (
        !(qaError.message || '').toLowerCase().includes('does not exist') &&
        !(qaError.message || '').toLowerCase().includes('not found')
      ) {
        console.error('[chat] training_qa search error:', qaError.message);
      }
    } else if (qaData) {
      trainingQA = ((qaData as unknown[]) || []).map((r) => {
        const row = r as {
          section: string | null;
          question: string;
          option_a: string | null;
          option_b: string | null;
          option_c: string | null;
          option_d: string | null;
          correct_letter: 'a' | 'b' | 'c' | 'd';
          correct_text: string | null;
          similarity: number;
        };
        return {
          section: row.section,
          question: row.question,
          options: {
            a: row.option_a,
            b: row.option_b,
            c: row.option_c,
            d: row.option_d,
          },
          correctLetter: row.correct_letter,
          correctText: row.correct_text,
          similarity: row.similarity,
        };
      });
    }
  }

  // Antes de numerar: los votos y las resoluciones que no tratan el factor
  // preguntado no llegan al modelo (`soloLoDeLaSala`, 28/12/2026).
  if (!pideLosVotos(lastUser.content)) {
    sources = await soloLoDeLaSala(supabase, sources, (s) => ({ document_id: s.doc_id, chunk_id: s.chunk_id, tipo: s.doc_type }), requisito && !requisito.comun ? requisito.termino : null, (s, x) => ({ ...s, chunk_id: x.id, snippet: x.content }));
  }

  // El acuerdo de Sala Plena que ya unificó el punto va primero, y antes de
  // numerar las fuentes (`acuerdos-que-unifican.ts`; César, 22/12/2026).
  let avisoUnificado = '';
  const unificados = puntosUnificados(lastUser.content);
  if (unificados.length > 0) {
    const delAcuerdo = await acuerdosQueUnifican(supabase, unificados);
    if (delAcuerdo.length > 0) {
      const suyos = new Set(delAcuerdo.map((f) => f.id));
      sources = [
        ...delAcuerdo.map((f) => ({ chunk_id: f.id, doc_id: f.document_id, doc_title: f.title, doc_type: 'acuerdo_sala_plena' as ChatSource['doc_type'], doc_number: f.number, snippet: f.content })),
        ...sources.filter((s) => !suyos.has(s.chunk_id) && !quedoAtras(s.doc_type, s.snippet, unificados)),
      ];
      avisoUnificado = avisoDelAcuerdo(unificados, delAcuerdo.map((_, i) => i + 1));
    }
  }

  // Un punto en que el Tribunal tiene dos posiciones y César pidió mostrarlas
  // (`posiciones-del-tribunal.ts`, 30/12/2026). El [N] se busca al armar el
  // prompt: lo que se ponga delante después no lo descuadra.
  const divididos = unificados.length ? [] : puntosDivididos(lastUser.content);
  const deLasPosiciones = divididos.length ? await pasajesDeLasPosiciones(supabase, divididos) : [];
  if (deLasPosiciones.length > 0) {
    const suyos = new Set(deLasPosiciones.map((f) => f.id));
    sources = [
      ...deLasPosiciones.map((f) => ({ chunk_id: f.id, doc_id: f.document_id, doc_title: f.title, doc_type: 'resolucion_tce' as ChatSource['doc_type'], doc_number: f.number, snippet: f.content })),
      ...sources.filter((s) => !suyos.has(s.chunk_id)),
    ];
  }

  // Los topes de los procedimientos y la UIT, con la norma del año y la fecha
  // de hoy (`montos-vigentes.ts`, 24/12/2026).
  let avisoMontos = '';
  const temaMontos = temaDeMontos(lastUser.content);
  if (temaMontos) {
    const anios = aniosDeLaPregunta(lastUser.content);
    const normas = await normasDeMontos(supabase, temaMontos, anios);
    if (normas.length > 0) {
      const suyas = new Set(normas.map((f) => f.id));
      // Detrás del acuerdo de Sala Plena, si lo hubo: su aviso ya dijo su [N].
      const delante = avisoUnificado ? sources.findIndex((s) => (s.doc_type as string) !== 'acuerdo_sala_plena') : 0;
      const corte = delante < 0 ? sources.length : delante;
      sources = [
        ...sources.slice(0, corte),
        ...normas.map((f) => ({ chunk_id: f.id, doc_id: f.document_id, doc_title: f.title, doc_type: f.type as ChatSource['doc_type'], doc_number: f.number, snippet: f.content })),
        ...sources.slice(corte).filter((s) => !suyas.has(s.chunk_id)),
      ];
      avisoMontos = avisoDeMontos(anios, normas.map((_, i) => corte + i + 1));
    }
  }

  // «El pronunciamiento con más observaciones de cada objeto»: se contaron, y
  // van delante (`pronunciamientos-por-contenido.ts`, 25/12/2026).
  let avisoContenido = '';
  const pedido = temaMontos ? null : pedidoPorContenido(lastUser.content);
  if (pedido) {
    const docs = await pronunciamientosPorContenido(supabase, pedido);
    if (docs.length > 0) {
      const suyos = new Set(docs.map((d) => d.id));
      const delante = avisoUnificado ? sources.findIndex((s) => (s.doc_type as string) !== 'acuerdo_sala_plena') : 0;
      const corte = delante < 0 ? sources.length : delante;
      sources = [
        ...sources.slice(0, corte),
        ...docs.map((d) => ({ chunk_id: d.id, doc_id: d.document_id, doc_title: d.title, doc_type: d.type as ChatSource['doc_type'], doc_number: d.number, snippet: d.content })),
        ...sources.slice(corte).filter((s) => !suyos.has(s.chunk_id)),
      ];
      avisoContenido = avisoPorContenido(docs, corte + 1);
    }
  }

  // «¿Estas obras son de la subespecialidad…?»: clasificadas por código con el
  // listado de la RD N° 0016-2025-EF/54.01 (`especialidad-de-obras.ts`, 27/12/2026).
  let avisoObras = '';
  const obras = obrasDeLaPregunta(lastUser.content);
  if (obras) {
    const listado = await listadoDeEspecialidades(supabase);
    const suyos = new Set(listado.map((f) => f.id));
    const delante = avisoUnificado ? sources.findIndex((s) => (s.doc_type as string) !== 'acuerdo_sala_plena') : 0;
    const corte = delante < 0 ? sources.length : delante;
    sources = [
      ...sources.slice(0, corte),
      ...listado.map((f) => ({ chunk_id: f.id, doc_id: f.document_id, doc_title: f.title, doc_type: f.type as ChatSource['doc_type'], doc_number: f.number, snippet: f.content })),
      ...sources.slice(corte).filter((s) => !suyos.has(s.chunk_id)),
    ];
    avisoObras = avisoDeObras(obras, listado.map((_, i) => corte + i + 1));
  }

  // El texto del factor en las bases. Va al final para no mover los [N] que ya
  // llevan los avisos de los montos, las obras y los acuerdos.
  let avisoRequisito = '';
  const enLasBases = await requisitoPromesa;
  if (enLasBases) {
    const yaEstan = new Set(sources.map((s) => s.chunk_id));
    sources = [
      ...sources,
      ...enLasBases.textos.filter((t) => !yaEstan.has(t.id)).map((t) => ({ chunk_id: t.id, doc_id: t.document_id, doc_title: t.titulo, doc_type: 'bases_estandar' as ChatSource['doc_type'], doc_number: null, snippet: t.content })),
    ];
    avisoRequisito = avisoDelRequisito(enLasBases, (_doc, id) => sources.flatMap((s, i) => (s.chunk_id === id ? [i + 1] : [])));
  }

  // La lista «Otras fuentes de la biblioteca sobre este tema»: los
  // documentos del tema que no están ya entre las fuentes. No van al
  // prompt —el modelo solo recibe el aviso de que existen— y se guardan
  // con el mensaje DETRÁS de las demás, para no mover la numeración [N].
  let fuentesRelacionadas: ChatSource[] = [];
  let avisoTema = '';
  /** Por resolución, la frase en que la Sala dice por qué. */
  let motivos = new Map<string, string>();
  {
    const fuentesDelTema = await fuentesDelTemaPromesa;
    if (fuentesDelTema) {
      const presentes = new Set(sources.map((s) => s.doc_id));
      fuentesRelacionadas = comoFuentesRelacionadas(fuentesDelTema, presentes);
      const leidos = fuentesDelTema.documentos.filter((d) => presentes.has(d.document_id));
      // Dónde está cada uno entre las fuentes: el [N] que debe escribir.
      const posiciones = new Map<string, number[]>();
      sources.forEach((s, i) => posiciones.set(s.doc_id, [...(posiciones.get(s.doc_id) ?? []), i + 1]));
      // Por jerarquía la Ley va primero en la lista, pero no es «lo que han
      // resuelto el Tribunal y el OECE»: a esa sección van los casos.
      const casos = leidos.filter((d) => !['ley', 'reglamento', 'bases_estandar', 'directiva', 'lineamiento'].includes(d.tipo));
      if (consecuencia && fuentesDelTema.lectura) {
        // La consulta por la consecuencia lleva su propia lista —con las
        // frases de la decisión— y no la del tema, que diría lo mismo.
        avisoConsecuencia = bloqueDeConsecuencia(
          consecuencia,
          fuentesDelTema.lectura.ids.flatMap((id) => {
            const d = fuentesDelTema.documentos.find((x) => x.document_id === id);
            if (!d) return [];
            return [
              {
                nombre: d.numero && /\d/.test(d.numero) ? d.numero : d.titulo,
                fecha: d.fecha,
                fuentes: posiciones.get(id) ?? [],
                decisiones: decisionesDeConsecuencia.get(id) ?? [],
              },
            ];
          }),
        );
      } else if (leidos.length > 0) {
        await completarLoResuelto(supabase, fuentesDelTema, leidos).catch(() => {});
        motivos = motivosDelTema(fuentesDelTema);
        for (const d of leidos) if (fuentesDelTema.resuelto?.has(d.document_id)) yaResueltas.add(d.document_id);
        avisoTema = bloqueDelTema(fuentesDelTema, leidos, posiciones, !criterio && !consecuencia && casos.length >= 2);
      }
    }
  }
  if (consecuencia && !avisoConsecuencia) avisoConsecuencia = bloqueDeConsecuencia(consecuencia);

  // Qué resolvió cada resolución que quedó entre las fuentes, salvo las que ya
  // llevan sus frases de decisión (`lo-que-resolvio.ts`, 27/12/2026).
  const porResolver = sources.filter(
    (s) => s.doc_type === 'resolucion_tce' && !yaResueltas.has(s.doc_id) && !(decisionesDeConsecuencia.get(s.doc_id)?.length),
  );
  const [resolutivas, votos] = await Promise.all([
    resolutivasDe(supabase, porResolver.map((s) => s.doc_id)).catch((e: Error) => {
      console.error('[chat] parte resolutiva no leída:', e.message);
      return new Map<string, string>();
    }),
    fragmentosDeVoto(supabase, sources.filter((s) => s.doc_type === 'resolucion_tce').map((s) => ({ document_id: s.doc_id, chunk_id: s.chunk_id }))).catch((e: Error) => {
      console.error('[chat] votos no leídos:', e.message);
      return new Map<string, string>();
    }),
  ]);
  const avisoResolutivas = avisoDeResolutivas(
    [...resolutivas].map(([id, resolutiva]) => ({
      numero: sources.find((s) => s.doc_id === id)?.doc_number ?? 'Resolución',
      fuentes: sources.flatMap((s, i) => (s.doc_id === id ? [i + 1] : [])),
      resolutiva,
    })),
  );

  // 3. Persistir el mensaje de usuario (idempotent: only if último mensaje no es el mismo)
  const { data: existingUserMsg } = await supabase
    .from('chat_messages')
    .select('id, role, content')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const last = existingUserMsg as { role: string; content: string } | null;
  let cobro: UsoAutorizado | null = null;
  if (!last || last.role !== 'user' || last.content !== lastUser.content) {
    // Solo se cobra una pregunta genuinamente nueva (no un reintento).
    const uso = await usarHerramienta(user.id, 'consulta_texto', { detalle: lastUser.content.slice(0, 120) });
    if (!uso.ok) return respuestaDeRechazo(uso);
    cobro = uso;
    await supabase.from('chat_messages').insert({
      conversation_id: conversationId,
      role: 'user',
      content: lastUser.content,
    } as never);
  }

  // Ley o Reglamento: en el texto íntegro de El Peruano son un solo
  // documento, y el modelo atribuía a la Ley artículos del Reglamento.
  await marcarParteDeNorma(supabase, sources);

  // 4. Build prompt — el perfil del usuario ajusta el tono y los énfasis.
  //    Las Q&A del balotario (si hay) se pasan como material adicional
  //    para que el modelo produzca respuestas alineadas con el criterio
  //    OECE de Certificación.
  const systemPrompt =
    buildChatSystemPrompt(
      sources,
      userRole,
      trainingQA,
      panoramic ? { topic: panoramicTopic, facets: panoramicFacets } : null,
    ) +
    // Cuando la pregunta pedía enumerar casos, el modelo tiene que saber
    // cuántos documentos se le han traído y que hay más: si no, contesta
    // como si esos fueran todos los que existen.
    avisoEnumeracion +
    avisoCriterio +
    avisoConsecuencia +
    avisoTema +
    avisoRequisito +
    avisoResolutivas +
    avisoDelVoto(sources.flatMap((s, i) => (votos.has(s.chunk_id) ? [{ n: i + 1, voto: votos.get(s.chunk_id)! }] : []))) +
    avisoUnificado +
    avisoDeLasPosiciones(divididos, deLasPosiciones, (id) => sources.findIndex((s) => s.chunk_id === id) + 1) +
    avisoMontos +
    avisoContenido +
    avisoObras +
    avisoDeFigura(lastUser.content);
  const trimmedHistory = messages.slice(-MAX_HISTORY);

  // 5. Stream
  const chatStartedAt = Date.now();
  const result = streamText({
    model: chatModel,
    system: systemPrompt,
    messages: trimmedHistory,
    temperature: 0.3,
    // La frase textual de la Sala la escribe el código; lo que se guarda la lleva igual.
    ...(motivos.size
      ? {
          experimental_transform: () => {
            const poner = conMotivosTextuales(motivos);
            return new TransformStream({
              transform(pieza, salida) {
                if (pieza.type === 'text-delta') {
                  salida.enqueue({ ...pieza, textDelta: poner.trozo(pieza.textDelta) });
                  return;
                }
                if (pieza.type === 'step-finish' || pieza.type === 'finish') {
                  const resto = poner.fin();
                  if (resto) salida.enqueue({ type: 'text-delta', textDelta: resto });
                }
                salida.enqueue(pieza);
              },
            });
          },
        }
      : {}),
    onError({ error }) {
      console.error('[chat] streamText runtime error:', error);
      // Sin respuesta no hay consulta: se devuelve el crédito.
      void cobro?.reembolsar('la respuesta del chat falló');
    },
    onFinish: async ({ text, usage }) => {
      // Bitácora de tokens del chat
      void recordAiUsage({
        userId: user.id,
        feature: 'chat',
        model: CHAT_MODEL_ID,
        inputTokens: usage?.promptTokens ?? 0,
        outputTokens: usage?.completionTokens ?? 0,
        latencyMs: Date.now() - chatStartedAt,
        metadata: { conversation_id: conversationId },
      });

      // Persistir respuesta del asistente
      await supabase.from('chat_messages').insert({
        conversation_id: conversationId,
        role: 'assistant',
        content: text,
        sources: [...sources, ...fuentesRelacionadas] as never,
      } as never);

      // Auto-generar título si la conversación aún no tiene
      const convoData = convo as { id: string; title: string | null };
      if (!convoData.title) {
        try {
          const titleStartedAt = Date.now();
          const titleResult = await generateText({
            model: fastModel,
            system: TITLE_SYSTEM_PROMPT,
            prompt: `Pregunta del usuario:\n${lastUser.content}\n\nRespuesta:\n${text.slice(0, 400)}`,
            temperature: 0.2,
            maxTokens: 30,
          });
          const rawTitle = titleResult.text;
          void recordAiUsage({
            userId: user.id,
            feature: 'chat_title',
            model: FAST_MODEL_ID,
            inputTokens: titleResult.usage?.promptTokens ?? 0,
            outputTokens: titleResult.usage?.completionTokens ?? 0,
            latencyMs: Date.now() - titleStartedAt,
            metadata: { conversation_id: conversationId },
          });
          const cleanTitle = rawTitle
            .replace(/^["']|["']$/g, '')
            .replace(/\.$/, '')
            .trim()
            .slice(0, 80);
          if (cleanTitle.length > 2) {
            await supabase
              .from('chat_conversations')
              .update({ title: cleanTitle } as never)
              .eq('id', conversationId);
          }
        } catch (err) {
          console.error('Title gen error:', err);
        }
      }
    },
  });

  // Devolver el stream con headers que el cliente del Vercel AI SDK entiende.
  // Exponemos el mensaje de error real (en lugar del genérico "An error occurred")
  // para diagnóstico rápido en producción.
  const response = result.toDataStreamResponse({
    getErrorMessage(error) {
      const msg =
        error instanceof Error
          ? `${error.name}: ${error.message}`
          : typeof error === 'string'
            ? error
            : 'unknown_error';
      console.error('[chat] error returned to client:', msg);
      return msg.slice(0, 500);
    },
  });
  // LA CABECERA VA COMPACTA, Y NO ES UN CAPRICHO.
  //
  // Aquí viajaban las fuentes ENTERAS, con el texto completo de cada
  // fragmento. Medido el 07/09/2026 con una consulta corriente:
  // cuarenta y dos fuentes, 116 KB de JSON, 163 KB una vez codificadas.
  // El límite de Vercel es de 16 KB —y el de `fetch` de Node también—,
  // así que la cabecera no llegaba NUNCA: el cliente caía siempre al
  // respaldo que lee las fuentes de la base, con sus tres reintentos y
  // su carrera contra el guardado. Se mandaban 163 KB inútiles por
  // respuesta.
  //
  // Ni siquiera los metadatos cabían sueltos: 15,6 KB. El ahorro está
  // en que cuarenta y dos fragmentos vienen de veintiún documentos, así
  // que el título se repite el doble de veces de lo necesario. Enviando
  // los documentos una vez y los fragmentos apuntando a ellos, son 8 KB.
  //
  // El texto no viaja. Lo pide el cliente a la base, que es lo que ya
  // hacía; la diferencia es que ahora la lista de fuentes se pinta al
  // instante y el texto llega después, en vez de no haber nada hasta
  // que el respaldo responda.
  const documentos: Array<{ i: string; t: string; y: string; n: string | null }> = [];
  const posicionDeDoc = new Map<string, number>();
  const fragmentos = sources.map((s) => {
    let pos = posicionDeDoc.get(s.doc_id);
    if (pos === undefined) {
      pos = documentos.length;
      posicionDeDoc.set(s.doc_id, pos);
      documentos.push({ i: s.doc_id, t: s.doc_title, y: s.doc_type, n: s.doc_number });
    }
    return { k: s.chunk_id, d: pos };
  });
  const cabecera = encodeURIComponent(
    JSON.stringify({ v: 1, d: documentos, c: fragmentos }),
  );
  // Si aun así no cupiera, mejor no mandarla: el respaldo la trae entera.
  if (cabecera.length <= 15000) {
    response.headers.set('x-lexia-sources', cabecera);
  } else {
    console.warn('[chat] cabecera de fuentes omitida por tamaño', {
      bytes: cabecera.length,
      fuentes: sources.length,
    });
  }
  return response;
}
