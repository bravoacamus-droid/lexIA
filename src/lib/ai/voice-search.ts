/**
 * Implementación del tool search_normativa que el Abogado Virtual
 * llamará durante cada llamada de voz.
 *
 * Reutiliza el mismo hybrid_search (cosine + FTS español) que usa el
 * chat de A-LexIA, sobre la base de 371 documentos / 10,409 chunks.
 *
 * El modelo Gemini Live API decide cuándo llamarlo según el system
 * prompt. Esta función NO toca audio: solo recibe palabras clave,
 * consulta la BD y devuelve fragmentos textuales relevantes con su
 * cita normativa correspondiente.
 */
import type { NormativeDocType } from '@/lib/supabase/types';
import { requisitoDeLaPregunta, requisitoEnLasBases } from '@/lib/ai/factores-y-requisitos';
import { citarLoResuelto, NO_LEIDA, resolutivasDe, soloLoDeLaSala } from '@/lib/ai/lo-que-resolvio';
import { buscarFuentesDelTema, casosParaElModelo, completarTema, figuraDeLaPregunta, temaDeLaPregunta, tipoDeCasosPedido } from '@/lib/ai/fuentes-del-tema';
import { idsOcultos } from '@/lib/normativa/ocultos';
import { createAdminClient } from '@/lib/supabase/server';
import { avisoPorContenido, pedidoPorContenido, pronunciamientosPorContenido } from './pronunciamientos-por-contenido';
import { aniosDeLaPregunta, avisoDeMontos, normasDeMontos, temaDeMontos } from './montos-vigentes';
import { criterioEnTexto } from '@/lib/normativa/criterios-resueltos';
import { acuerdosQueUnifican, puntosUnificados, quedoAtras } from './acuerdos-que-unifican';
import { pasajesDeLasPosiciones, puntosDivididos } from './posiciones-del-tribunal';
import { embedOne } from '@/lib/ai/embeddings';
import { expandLegalQuery, tipoDeFoco } from '@/lib/ai/query-expansion';
import { rewriteToLegalQueries } from '@/lib/ai/query-rewrite';
import { fetchNeighborChunks, mergeNeighbors } from '@/lib/ai/neighbor-chunks';
import {
  pareceConsultaDeConsecuencia,
  analizarConsultaDeConsecuencia,
  documentosDeLaConsecuencia,
  fragmentosDeLaConsecuencia,
  conAfines,
  citarDecision,
} from '@/lib/ai/consulta-de-consecuencia';

export interface NormativaSearchResult {
  /** Tipo del documento (ley, reglamento, directiva, opinion, etc.). */
  type: string;
  /** Número/identificador del documento (ej. "Ley N° 32069 Art. 67.5"). */
  citation: string;
  /** Título completo del documento. */
  title: string;
  /** Fragmento de texto relevante. */
  snippet: string;
  /** Score de relevancia 0-1. */
  similarity: number;
  /** Para enlazar la fuente desde la llamada («Ver fuentes de la respuesta»). */
  documentId?: string;
  /**
   * Solo en la consulta por la consecuencia de un defecto de la oferta:
   * las frases en que el Tribunal dice qué consecuencia aplicó (ver
   * lib/ai/consulta-de-consecuencia.ts).
   */
  decisiones?: string[];
  /** Lo que resolvió el Tribunal en esa resolución, copiado de su texto. */
  loResuelto?: string;
}

export interface SearchOptions {
  query: string;
  /** Filtrar por tipo. Si no se pasa, busca en todos los tipos. */
  filter_type?: string | null;
  /**
   * Filtrar por ley aplicable. Valores válidos en cada elemento del
   * array: 'ley_32069' | 'ley_30225'. Si null/empty, no se filtra.
   * Configurado a nivel de llamada (voice_calls.law_filter).
   */
  filter_law?: string[] | null;
  /** Cuántos chunks devolver (default 5, max 10). */
  match_count?: number;
}

const VALID_TYPES = new Set([
  'ley',
  'reglamento',
  'directiva',
  'opinion',
  'pronunciamiento',
  'resolucion',
  'resolucion_tce',
  'acuerdo_sala_plena',
  'informe_vicio_nulidad',
  'dictamen',
  'lineamiento',
  'codigo_etica',
  'guia',
  'tupa',
  'bases_estandar',
  'manual_seace',
  'comunicado',
]);

/**
 * Ejecuta la búsqueda híbrida y normaliza los resultados a la forma
 * que el modelo Live API espera recibir.
 *
 * Si el filter_type no es válido (el modelo a veces lo inventa), se
 * ignora silenciosamente para no perder la consulta.
 */
export async function searchNormativa(
  opts: SearchOptions,
): Promise<NormativaSearchResult[]> {
  // Piso de 8 fragmentos (antes 5, sin piso). Tras el re-troceado del
  // 01/08/2026 cada fragmento es más granular —empieza en su numeral y
  // no arrastra el contenido vecino—, así que 5 cubren menos terreno que
  // antes. Medido: la voz cayó de 76-82% a 63-71% al mantener 5. El
  // límite de longitud de la respuesta lo fija el prompt, no el número
  // de fragmentos, así que más contexto no alarga lo que se escucha.
  const matchCount = Math.min(Math.max(opts.match_count ?? 8, 8), 12);
  // «ley» y «reglamento» no filtran: la Ley 32069 y su Reglamento
  // (DS 009-2025-EF) están en la biblioteca como UN solo documento de
  // tipo «ley». Filtrar por «reglamento» dejaba fuera justo ese texto y
  // traía solo decretos de equivalencias: la voz respondía «no aparece
  // el dato» sobre el plazo de consultas y observaciones (27/09/2026,
  // con gemini-3.8-live, que usa este filtro mucho más que el modelo
  // anterior). Sin filtro, el rescate de norma base de más abajo ya
  // asegura que la Ley y el Reglamento entren.
  const filterType =
    opts.filter_type &&
    VALID_TYPES.has(opts.filter_type) &&
    opts.filter_type !== 'ley' &&
    opts.filter_type !== 'reglamento'
      ? opts.filter_type
      : null;

  // La consecuencia de un defecto de la oferta («¿no admitir o no otorgar
  // el puntaje?»): las resoluciones que lo analizan se buscan por pares de
  // expresiones, en paralelo con todo lo demás (César, documento 15; ver
  // lib/ai/consulta-de-consecuencia.ts). Solo si la búsqueda no viene
  // filtrada por tipo: con filtro, el modelo pidió otra cosa.
  const leyDeLaLlamada = opts.filter_law && opts.filter_law.length === 1 ? opts.filter_law[0] : null;
  const consecuenciaPromesa =
    !filterType && pareceConsultaDeConsecuencia(opts.query)
      ? resolucionesDeLaConsecuencia(opts.query, leyDeLaLlamada)
      : Promise.resolve([] as NormativaSearchResult[]);

  // «¿En qué resoluciones se analizó…?», como en el chat: las que deciden el
  // punto. Solo si lo pide así, porque suma unos segundos.
  const tipoPedido = tipoDeCasosPedido(opts.query) ?? (filterType === 'resolucion_tce' && figuraDeLaPregunta(opts.query) ? 'resolucion_tce' : null);
  const casosPromesa = tipoPedido ? casosDeLaVoz(opts.query, tipoPedido, leyDeLaLlamada) : Promise.resolve([] as NormativaSearchResult[]);

  // Un factor de evaluación por su nombre: el texto de las bases, por código.
  const requisito = !filterType || (filterType as string) === 'bases_estandar' ? requisitoDeLaPregunta(opts.query) : null;
  const requisitoPromesa = requisito ? requisitoEnLasBases(createAdminClient(), requisito, opts.query).catch(() => null) : Promise.resolve(null);

  // Query expansion — feedback César 08/07/2026: cuando el usuario
  // preguntó por "gestión de riesgos en contrato menor", el embedding
  // pesó más "gestión de riesgos" y no trajo el Art. 226. La expansion
  // agrega términos técnicos y focalQueries cortas (una por patrón
  // detectado) que se usan para búsquedas dedicadas con filter_type='ley'.
  const { expanded: expandedQuery, focalQueries } = expandLegalQuery(opts.query);

  // Todos los embeds (query + expanded + N focales) son independientes.
  // Se lanzan en paralelo con Promise.all para reducir la latencia de
  // 3-4 embeds secuenciales (1.5-3s) a un solo round-trip (~500ms).
  const safeEmbed = (text: string) =>
    embedOne(text, 'RETRIEVAL_QUERY').catch((err: Error) => {
      console.error('[voice-search] embed_failed', {
        text_preview: text.slice(0, 60),
        err: err.message,
      });
      return null as number[] | null;
    });

  const embedPromises: Promise<number[] | null>[] = [safeEmbed(opts.query)];
  const doExpanded = !!expandedQuery && expandedQuery !== opts.query;
  if (doExpanded) embedPromises.push(safeEmbed(expandedQuery));
  const focalStartIdx = embedPromises.length;
  for (const focal of focalQueries) embedPromises.push(safeEmbed(focal));

  // La reescritura a lenguaje jurídico solo se usa si el rescate hace
  // falta (más abajo), pero tarda hasta 1,8 s: se lanza ya, en paralelo
  // con los embeddings, y si no se necesita se descarta.
  const reescrituraAnticipada = !filterType
    ? rewriteToLegalQueries(opts.query, 1800).catch(() => [] as string[])
    : null;

  const allEmbeds = await Promise.all(embedPromises);
  const embedding = allEmbeds[0];
  if (!embedding) return []; // sin embedding principal no hay retrieval
  const expandedEmbedding = doExpanded ? allEmbeds[1] : null;
  const focalEmbeddings = allEmbeds.slice(focalStartIdx);

  const admin = createAdminClient();
  const filterLaw =
    opts.filter_law && opts.filter_law.length > 0 ? opts.filter_law : null;
  // Sobre-recuperamos (2x) para tener margen al rerankear. Antes traíamos
  // exactamente matchCount y perdíamos chunks importantes cuando quedaban
  // en posiciones 6-10 (ej: Ley 32069 Art. 66.6 sobre prevalencia).
  const oversample = Math.min(matchCount * 2, 15);
  // La búsqueda principal y la expandida no dependen una de otra: van en
  // paralelo (César, 27/09/2026, pidió respuestas de voz más rápidas).
  // El orden de fusión es el mismo que cuando iban una tras otra.
  const [{ data, error }, extra] = await Promise.all([
    admin.rpc('hybrid_search', {
      query_text: opts.query,
      query_embedding: embedding,
      match_count: oversample,
      filter_type: filterType,
      filter_law: filterLaw,
    }),
    expandedEmbedding
      ? admin.rpc('hybrid_search', {
          query_text: expandedQuery,
          query_embedding: expandedEmbedding,
          match_count: 8,
          filter_type: filterType,
          filter_law: filterLaw,
        })
      : Promise.resolve({ data: null }),
  ]);
  if (error) {
    console.error('[voice-search] hybrid_search error:', error.message);
    return [];
  }

  let combined = (data || []) as HybridRow[];

  // Segunda búsqueda con la query expandida — merge por document_id +
  // primeros 100 chars del content (misma firma que rerankAndDedupe).
  if (expandedEmbedding) {
    const seen = new Set(
      combined.map((c) => `${c.document_id}:${c.content.slice(0, 60)}`),
    );

    const extraData = extra.data;
    if (extraData) {
      for (const r of extraData as HybridRow[]) {
        const k = `${r.document_id}:${r.content.slice(0, 60)}`;
        if (!seen.has(k)) {
          combined.push(r);
          seen.add(k);
        }
      }
    }

  }

  // Búsquedas FOCALIZADAS por artículo, una por focalQuery detectada.
  // La focal es corta y concentrada ("artículo 226 contrato menor 8 UIT"),
  // así el embedding no se diluye como con la expansión grande. Se
  // filtra por filter_type='ley' para garantizar que el texto base de
  // la Ley 32069 entre al pool aunque quede debajo en similarity global.
  //
  // Feedback César 08/07/2026: "gestión de riesgos en contrato menor"
  // traía pronunciamientos genéricos pero NO el Art. 226 de la Ley
  // que sí trata contratos menores. La focal query lo rescata.
  if (!filterType && focalQueries.length > 0) {
    const seen = new Set(
      combined.map((c) => `${c.document_id}:${c.content.slice(0, 60)}`),
    );
    // Paralelizamos las N focal RPCs — antes iban en secuencia sumando
    // 200-400ms cada una. Los embeds ya están precomputados arriba.
    const focalResults = await Promise.all(
      focalQueries.map(async (focal, i) => {
        const focalEmb = focalEmbeddings[i];
        if (!focalEmb) return null;
        const { data } = await admin.rpc('hybrid_search', {
          query_text: focal,
          query_embedding: focalEmb,
          // Mismo criterio que el chat: la focal busca dentro del tipo
          // de norma al que apunta, no siempre en la Ley.
          filter_type: tipoDeFoco(focal),
          match_count: tipoDeFoco(focal) === 'ley' ? 3 : 6,
          filter_law: filterLaw,
        });
        return data as HybridRow[] | null;
      }),
    );
    for (const rows of focalResults) {
      if (!rows) continue;
      for (const r of rows) {
        const k = `${r.document_id}:${r.content.slice(0, 60)}`;
        if (!seen.has(k)) {
          combined.push(r);
          seen.add(k);
        }
      }
    }
  }

  // BÚSQUEDA CON LA CONSULTA REESCRITA A LENGUAJE JURÍDICO (espejo de
  // /api/chat). Generaliza las focales manuales: el modelo traduce
  // cualquier consulta coloquial al vocabulario del articulado. Timeout
  // corto (1.8s) porque en la llamada la latencia se nota; si no llega a
  // tiempo, el retrieval continúa sin ella.
  // RESCATE CONDICIONAL: solo si el pool NO trae norma base. Inyectar
  // Ley/Reglamento en toda consulta desplaza a los fragmentos que sí
  // responden — medido: "modalidades de contratación" cayó de 100% a
  // 10% cuando esto se ejecutaba siempre (la voz solo devuelve 5).
  const esPrimariaTipo = (t: string) => t === 'ley' || t === 'reglamento';
  const necesitaRescate =
    !filterType && !combined.some((c) => esPrimariaTipo(c.doc_type));

  if (necesitaRescate) {
    const rewrites = reescrituraAnticipada ? await reescrituraAnticipada : [];
    if (rewrites.length > 0) {
      const seen = new Set(
        combined.map((c) => `${c.document_id}:${c.content.slice(0, 60)}`),
      );
      const rewriteEmbs = await Promise.all(rewrites.map(safeEmbed));
      const resultados = await Promise.all(
        rewrites.flatMap((frase, i) => {
          const emb = rewriteEmbs[i];
          if (!emb) return [];
          return (['ley', 'reglamento'] as const).map(async (tipo) => {
            const { data } = await admin.rpc('hybrid_search', {
              query_text: frase,
              query_embedding: emb,
              match_count: 3,
              filter_type: tipo,
              filter_law: filterLaw,
            });
            return data as HybridRow[] | null;
          });
        }),
      );
      for (const rowsR of resultados) {
        if (!rowsR) continue;
        for (const r of rowsR) {
          const k = `${r.document_id}:${r.content.slice(0, 60)}`;
          if (!seen.has(k)) {
            combined.push(r);
            seen.add(k);
          }
        }
      }
    }
  }

  // RED DE SEGURIDAD DE FUENTE PRIMARIA — se ejecuta SIEMPRE (misma
  // regla general que en /api/chat). Repite la pregunta original
  // restringida a la Ley y al Reglamento para que la norma base tenga
  // un lugar en el pool aunque la búsqueda global la desplace.
  // Origen (01/08/2026): preguntas narrativas de caso ("si la entidad
  // no tiene listo el contrato dentro de los tres días hábiles...")
  // recuperaban 100% pronunciamientos y la norma que respondía exacto
  // (Art. 91 del Reglamento) no entraba al contexto. Reusa el embedding
  // ya calculado, así que no agrega costo de embeddings.
  if (necesitaRescate) {
    const seen = new Set(
      combined.map((c) => `${c.document_id}:${c.content.slice(0, 60)}`),
    );
    const primarias = await Promise.all(
      (['ley', 'reglamento'] as const).map(async (tipo) => {
        const { data } = await admin.rpc('hybrid_search', {
          query_text: opts.query,
          query_embedding: embedding,
          match_count: 3,
          filter_type: tipo,
          filter_law: filterLaw,
        });
        return data as HybridRow[] | null;
      }),
    );
    for (const rowsP of primarias) {
      if (!rowsP) continue;
      for (const r of rowsP) {
        const k = `${r.document_id}:${r.content.slice(0, 60)}`;
        if (!seen.has(k)) {
          combined.push(r);
          seen.add(k);
        }
      }
    }
  }

  // La penalización de "ley vieja" (30225) solo aplica si el usuario NO
  // filtró explícitamente por la Ley 30225. Si eligió la 30225 en el
  // LawSelector, esos chunks son EXACTAMENTE lo que quiere.
  const userWantsOldLaw = (filterLaw || []).includes('ley_30225');
  let rows = rerankAndDedupe(combined, opts.query, matchCount, {
    penalizeOldLaw: !userWantsOldLaw,
  });

  // CUPO GARANTIZADO DE FUENTE PRIMARIA — se evalúa SIEMPRE (espejo de
  // /api/chat), no solo cuando se activó el rescate.
  //
  // Bug detectado el 02/08/2026 mientras ingresaban las resoluciones del
  // Tribunal: esta guarda estaba anidada dentro de `if (necesitaRescate)`,
  // y el rescate solo se activa cuando el pool NO trae ninguna norma
  // base. Con el corpus creciendo, el pool casi siempre trae alguna, así
  // que el rescate no corría... pero esa norma quedaba desplazada por las
  // resoluciones en el rerank y la reserva nunca llegaba a rescatarla.
  // Resultado medido: la cobertura de norma base en la voz cayó de 6/6 a
  // 4/6 al pasar de 11 mil a 14.6 mil fragmentos. Es el modo de falla que
  // se agrava con cada resolución que entra.
  if (!filterType && !rows.some((r) => esPrimariaTipo(r.doc_type))) {
    const mejorPrimaria = combined
      .filter((c) => esPrimariaTipo(c.doc_type))
      .sort((a, b) => b.similarity - a.similarity)[0];
    if (mejorPrimaria) {
      rows = [...rows.slice(0, Math.max(rows.length - 1, 0)), mejorPrimaria];
    }
  }
  // COSIDO DE VECINOS (ver neighbor-chunks.ts): el troceado corta
  // artículos y tablas a la mitad. Se traen los contiguos de los 2 más
  // relevantes — tope bajo porque la voz solo entrega 5 fragmentos y el
  // audio penaliza el contexto largo.
  const vecinos = await fetchNeighborChunks(admin, rows as never, {
    topN: 2,
    maxAdd: 2,
  });
  if (vecinos.length > 0) {
    rows = mergeNeighbors(rows as never, vecinos as never) as typeof rows;
  }

  // Lo derogado, vencido o retirado de la biblioteca no se cita en voz
  // (documento 11 de César, 30/09/2026; ver lib/normativa/ocultos).
  const ocultos = await idsOcultos(admin);
  rows = rows.filter((r) => !ocultos.has(r.document_id));

  // Las resoluciones de la consecuencia van delante: son las que deciden
  // la respuesta. Lo que ya trajo la búsqueda general no se repite.
  const deLaConsecuencia = await consecuenciaPromesa;
  const yaVienen = new Set(deLaConsecuencia.map((r) => r.snippet.slice(0, 120)));
  rows = rows.filter((r) => !yaVienen.has(r.content.slice(0, 120)));

  // Un punto que la Sala Plena ya unificó: el acuerdo delante, como en el chat.
  const unificados = filterType && filterType !== 'acuerdo_sala_plena' ? [] : puntosUnificados(opts.query);
  const delAcuerdo = unificados.length ? await acuerdosQueUnifican(admin, unificados) : [];
  if (delAcuerdo.length > 0) {
    const suyos = new Set(delAcuerdo.map((f) => f.content));
    rows = rows.filter((r) => !suyos.has(r.content) && !quedoAtras(r.doc_type, r.content, unificados));
  }
  const comoResultado = delAcuerdo.map((f): NormativaSearchResult => ({
    type: 'acuerdo_sala_plena',
    documentId: f.document_id,
    citation: f.number ?? f.title,
    title: `${f.title} (unificó el criterio: es vinculante y prevalece sobre las resoluciones contrarias)`,
    snippet: f.content,
    similarity: 1,
  }));

  // Un punto con dos posiciones del Tribunal: las dos, como en el chat. En la
  // voz van dos resoluciones por posición: más no se alcanza a decir.
  const divididos = unificados.length || (filterType && filterType !== 'resolucion_tce') ? [] : puntosDivididos(opts.query);
  const deLasPosiciones = divididos.length ? await pasajesDeLasPosiciones(admin, divididos) : [];
  if (deLasPosiciones.length > 0) {
    const suyos = new Set(deLasPosiciones.map((f) => f.content));
    rows = rows.filter((r) => !suyos.has(r.content));
    const lasDos = [1, 2].flatMap((n) => deLasPosiciones.filter((f) => f.posicion === n).slice(0, 2));
    comoResultado.push(
      ...lasDos.map((f, i): NormativaSearchResult => ({
        type: 'resolucion_tce',
        documentId: f.document_id,
        citation: f.number ?? f.title,
        title: `${f.title} (posición ${f.posicion} de 2: el Tribunal no es uniforme en este punto)`,
        snippet: i === 0 ? `${divididos.map((c) => `${criterioEnTexto(c)} ${c.regla}`).join(' ')}\nDi las dos posiciones; no elijas una.\n\n${f.content}` : f.content,
        similarity: 1,
      })),
    );
  }

  // La norma del año para los topes y la UIT, con la fecha de hoy.
  const temaMontos = filterType ? null : temaDeMontos(opts.query);
  const aniosMontos = temaMontos ? aniosDeLaPregunta(opts.query) : [];
  const deMontos = temaMontos ? await normasDeMontos(admin, temaMontos, aniosMontos) : [];
  if (deMontos.length > 0) {
    const suyos = new Set(deMontos.map((f) => f.content));
    rows = rows.filter((r) => !suyos.has(r.content));
    const aviso = avisoDeMontos(aniosMontos, [1]).split('\nLas normas están en')[0].trim();
    comoResultado.push(
      ...deMontos.map((f, i): NormativaSearchResult => ({
        type: f.type as NormativaSearchResult['type'],
        documentId: f.document_id,
        citation: f.number ?? f.title,
        title: f.title,
        snippet: i === 0 ? `${aviso}\nDi siempre de qué año es el monto.\n\n${f.content}` : f.content,
        similarity: 1,
      })),
    );
  }

  // «El pronunciamiento con más observaciones»: contado, uno por objeto.
  const pedido = temaMontos || (filterType && filterType !== 'pronunciamiento' && filterType !== 'informe_vicio_nulidad') ? null : pedidoPorContenido(opts.query);
  const porContenido = pedido ? await pronunciamientosPorContenido(admin, { ...pedido, porObjeto: pedido.objetos.length > 1 ? 1 : 3 }) : [];
  if (porContenido.length > 0) {
    const aviso = avisoPorContenido(porContenido, 1).trim();
    comoResultado.push(
      ...porContenido.map((d, i): NormativaSearchResult => ({
        type: d.type as NormativaSearchResult['type'],
        documentId: d.document_id,
        citation: d.number ?? d.title,
        title: d.title,
        snippet: i === 0 ? aviso : d.content,
        similarity: 1,
      })),
    );
  }

  const enLasBases = await requisitoPromesa;
  if (enLasBases) {
    comoResultado.push(
      ...enLasBases.textos.slice(0, 2).map((t): NormativaSearchResult => ({
        type: 'bases_estandar' as NormativaSearchResult['type'],
        documentId: t.document_id,
        citation: t.titulo,
        title: t.titulo,
        snippet: `Las bases estándar regulan «${enLasBases.requisito}» en: ${enLasBases.bases.join('; ')}. Lo que va entre corchetes lo completa cada entidad. Texto en ${t.bases.join('; ')}:\n${t.seccion.slice(0, 1800)}`,
        similarity: 1,
      })),
    );
  }

  const deLosCasos = await casosPromesa;
  const yaEnCasos = new Set(deLosCasos.map((r) => r.snippet));
  const deLaSala = await soloLoDeLaSala(createAdminClient(), rows, (r) => ({ document_id: (r as { document_id?: string }).document_id, chunk_id: (r as { chunk_id?: string }).chunk_id, tipo: r.doc_type }), requisito && !requisito.comun ? requisito.termino : null, (r, x) => ({ ...r, chunk_id: x.id, content: x.content }));
  return conLoResuelto([...comoResultado, ...deLaConsecuencia, ...deLosCasos, ...deLaSala.filter((r) => !yaEnCasos.has(r.content)).map((r) => {
    const numberPart = r.doc_number ? ` ${r.doc_number}` : '';
    const typeLabel = formatTypeLabel(r.doc_type);
    return {
      type: r.doc_type,
      documentId: (r as { document_id?: string }).document_id,
      citation: `${typeLabel}${numberPart}`.trim(),
      title: r.doc_title,
      /**
       * IMPORTANTE 30/06/2026 — bug definitivo detectado:
       * Antes cortábamos con .slice(0, 1200). Los chunks del corpus
       * tienen avg 2750 chars. Truncar a 1200 causaba que la voz NO
       * viera plazos, sub-numerales o contenido después del primer
       * numeral. Ejemplo real: chunk 113 de Ley 32069 tiene los
       * plazos del Art 51.2/51.3/51.4 (5/6/3 días hábiles) entre el
       * carácter 1500 y 2500. La voz decía "no encuentro plazos"
       * porque nunca los veía.
       * El chat NO truncaba (usa c.content completo en route.ts).
       * Por eso el chat respondía bien y la voz no.
       * Fix: enviamos el chunk completo (max ~3000 chars, tokens
       * manejables para Gemini Live).
       */
      snippet: r.content,
      similarity: r.similarity,
    };
  })]);
}

/** El factor que nombra la pregunta, si no es de los de uso común. */
const factorPropio = (query: string) => {
  const r = requisitoDeLaPregunta(query);
  return r && !r.comun ? r.termino : null;
};

/** Hasta cuatro casos del tipo pedido, con lo que decidió cada uno. */
async function casosDeLaVoz(query: string, tipo: NormativeDocType, ley: string | null): Promise<NormativaSearchResult[]> {
  const trabajo = (async () => {
    // La figura conocida no necesita al modelo rápido.
    const tema = figuraDeLaPregunta(query) || factorPropio(query) ? completarTema(null, query) : await temaDeLaPregunta(query, 2500);
    if (!tema) return [];
    const admin = createAdminClient();
    const f = await buscarFuentesDelTema(admin, { ...tema, tipo }, { ley });
    if (!f?.tipoPedido) return [];
    const piezas = await casosParaElModelo(admin, f, 4);
    const vistos = new Set<string>();
    return piezas.map((p): NormativaSearchResult => {
      const primera = !vistos.has(p.document_id);
      vistos.add(p.document_id);
      const r = primera ? f.resuelto?.get(p.document_id) : undefined;
      return {
        type: p.doc.tipo,
        documentId: p.document_id,
        citation: `${formatTypeLabel(p.doc.tipo)}${p.doc.numero ? ` ${p.doc.numero}` : ''}`.trim(),
        title: p.doc.titulo,
        snippet: p.content,
        similarity: 1,
        ...(r ? { loResuelto: citarLoResuelto(r).trim() } : {}),
      };
    });
  })().catch((e: Error) => {
    console.error('[voice-search] casos no buscados:', e.message);
    return [] as NormativaSearchResult[];
  });
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<NormativaSearchResult[]>((resolver) => {
    reloj = setTimeout(() => resolver([]), TOPE_CONSECUENCIA_MS);
  });
  try {
    return await Promise.race([trabajo, tope]);
  } finally {
    clearTimeout(reloj);
  }
}

/** A cada resolución que quedó, su parte resolutiva: como en el chat, para no contar el fallo al revés. */
async function conLoResuelto(lista: NormativaSearchResult[]): Promise<NormativaSearchResult[]> {
  const listas = new Set(lista.filter((r) => r.loResuelto || r.decisiones?.length).map((r) => r.documentId));
  const ids = lista.filter((r) => r.type === 'resolucion_tce' && r.documentId && !listas.has(r.documentId)).map((r) => r.documentId!);
  const resolutivas = await resolutivasDe(createAdminClient(), ids).catch(() => new Map<string, string>());
  return lista.map((r) => {
    const suya = r.documentId ? resolutivas.get(r.documentId) : undefined;
    if (!suya) return r;
    resolutivas.delete(r.documentId!);
    return { ...r, loResuelto: suya === NO_LEIDA ? suya : `Parte resolutiva: «${suya}»` };
  });
}

/**
 * Tope de la búsqueda de la consecuencia en la voz: la llamada al modelo
 * rápido, los pares y la lectura tardan de 4 a 8 s. Si no llega, la voz
 * responde con la búsqueda general, como antes.
 */
const TOPE_CONSECUENCIA_MS = 8000;

async function resolucionesDeLaConsecuencia(query: string, ley: string | null): Promise<NormativaSearchResult[]> {
  const trabajo = (async () => {
    const c = await analizarConsultaDeConsecuencia(query, 2500);
    if (!c) return [];
    const admin = createAdminClient();
    // Hasta cuatro resoluciones con su análisis y su parte resolutiva: la
    // voz da una respuesta corta, y cada fragmento llega entero. Se leen
    // seis y quedan las que dicen qué consecuencia aplicaron: una que
    // nombra las expresiones pero no decide nada sobre la oferta ocupaba
    // el cuarto puesto y dejaba fuera la Resolución N° 8674-2026-TCP-S4.
    const hallado = await documentosDeLaConsecuencia(admin, c, { ley, tope: 6, tiempoPorParMs: 3000, paginas: 1 });
    if (!hallado) return [];
    const leido = await fragmentosDeLaConsecuencia(admin, hallado.elegidos, {
      ids: hallado.elegidos.map((d) => d.document_id),
      afectado: c.afectado,
      figura: conAfines(c.figura),
      elemento: c.elemento,
      porDocumento: 1,
    });
    const { decisiones } = leido;
    const quedan = new Set(
      hallado.elegidos
        .filter((d) => (decisiones.get(d.document_id) ?? []).length > 0)
        .slice(0, 4)
        .map((d) => d.document_id),
    );
    const piezas = leido.piezas.filter((p) => quedan.has(p.document_id));
    const conFrases = new Set<string>();
    return piezas.map((p): NormativaSearchResult => {
      const primera = !conFrases.has(p.document_id);
      conFrases.add(p.document_id);
      return {
        type: p.doc.tipo,
        documentId: p.document_id,
        citation: `${formatTypeLabel(p.doc.tipo)}${p.doc.numero ? ` ${p.doc.numero}` : ''}`.trim(),
        title: p.doc.titulo,
        snippet: p.content,
        similarity: 1,
        ...(primera ? { decisiones: decisiones.get(p.document_id) ?? [] } : {}),
      };
    });
  })().catch((e: Error) => {
    // No poder buscarlas no es que no existan: queda en el registro y la voz sigue.
    console.error('[voice-search] consecuencia no buscada:', e.message);
    return [] as NormativaSearchResult[];
  });
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<NormativaSearchResult[]>((resolver) => {
    reloj = setTimeout(() => {
      console.warn('[voice-search] consecuencia: sin respuesta a tiempo');
      resolver([]);
    }, TOPE_CONSECUENCIA_MS);
  });
  try {
    return await Promise.race([trabajo, tope]);
  } finally {
    clearTimeout(reloj);
  }
}

/**
 * Formatea el resultado para inyectarlo de vuelta a Gemini Live como
 * respuesta de la function call. Texto legible para que el modelo lo
 * use en su respuesta hablada.
 *
 * Defensa contra citas SIN CONTEXTO: además de los fragmentos,
 * inyectamos una whitelist EXPLÍCITA de los identificadores de
 * documento primario CARGADOS EN ESTA BÚSQUEDA. El modelo debe citar
 * como fuente [N] SOLO estos, no números mencionados dentro del texto
 * de otros documentos (esos son citas internas — el documento sí
 * puede existir en la base, pero no está en el pool actual y por lo
 * tanto no tenemos su texto para transcribir).
 *
 * Corrección 13/07/2026: los ejemplos previos ("Directiva 007-2025-OECE-CD",
 * "Pronunciamiento 335-2026/OECE-DSAT") eran falso positivo — esos
 * documentos SÍ existen en BD, solo que no siempre están en el pool
 * de la consulta específica. La regla ahora se explica sin afirmar
 * inexistencia de documentos reales.
 */
export function formatResultsForLLM(
  results: NormativaSearchResult[],
): string {
  if (results.length === 0) {
    return 'No se encontraron resultados en la base normativa para esta consulta. Dile al usuario textualmente: "No encontré documentos sobre eso en mi base normativa actual. Te sugiero verificar en el portal del OECE o consultar a un abogado colegiado". NO INVENTES ninguna cita.';
  }

  const items = results
    .map((r, i) => {
      return `[Fuente ${i + 1}] ${r.citation} — ${r.title}\n${r.loResuelto ? `LO QUE RESOLVIÓ EL TRIBUNAL (dilo así, con el motivo en esas mismas palabras y sin cambiar el nombre del documento ni de quien incumplió; el fragmento puede traer lo que alegó una parte): ${r.loResuelto}\n` : ''}${r.snippet}`;
    })
    .join('\n\n---\n\n');

  // Whitelist: solo estos identificadores son citables como documento
  // primario disponible en la base normativa de A-LexIA.
  const whitelistLines = results
    .map((r, i) => `  ${i + 1}. ${r.citation}`)
    .join('\n');

  // La consulta por la consecuencia de un defecto de la oferta: lo que
  // decidió cada resolución, en sus palabras, y cómo responder.
  const decididas = results
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.decisiones && r.decisiones.length > 0);
  const avisoConsecuencia =
    decididas.length > 0
      ? `═══════════════════════════════════════════════════════
CONSECUENCIA DE UN DEFECTO DE LA OFERTA — NO HAY UNA RESPUESTA ÚNICA
═══════════════════════════════════════════════════════
El Tribunal no siempre aplica la misma consecuencia a un defecto así: unas veces declara NO ADMITIDA la oferta (cuando el defecto genera incertidumbre sobre una condición mínima del requerimiento y no se puede subsanar) y otras solo NO OTORGA o revoca el puntaje del factor (cuando afecta únicamente la acreditación de la mejora). Lo que decidió cada resolución, en sus palabras:
${decididas
  .map(({ r, i }) => `  - Fuente ${i + 1}, ${r.citation}:\n${r.decisiones!.map((f) => `      ${citarDecision(f)}`).join('\n')}`)
  .join('\n')}

Clasifica cada una por LO QUE DECIDIÓ según esas frases («revocar los puntos» o «no asignación del puntaje» es no otorgar el puntaje; «no admitida» o «confirmar su no admisión» es no admitir; un voto singular no es la decisión). Responde: (1) que la sola presencia del defecto no decide la consecuencia; (2) las dos posiciones, cada una con su condición y al menos una resolución que la aplicó, por su número; (3) qué condición del caso del usuario lleva a una u otra. Ofrece detallar las resoluciones si quiere.

`
      : '';

  return `${avisoConsecuencia}Encontré ${results.length} fragmento(s) relevante(s) en la base normativa de A-LexIA.

═══════════════════════════════════════════════════════
DOCUMENTOS DISPONIBLES PARA CITAR (lista cerrada):
═══════════════════════════════════════════════════════
${whitelistLines}

REGLA: cita como documento primario únicamente los que están en la lista de arriba — son los fragmentos que efectivamente traje en esta búsqueda. Si el texto de un fragmento menciona OTRA directiva, opinión, pronunciamiento o resolución por número, esa es una cita interna: el documento referenciado puede existir en la base normativa pero no está cargado en este pool, así que no tienes su contenido para transcribir. Menciónalo como "según se hace referencia en la [documento cargado arriba]" o llama de nuevo a search_normativa con ese número específico para traerlo.

Cuando cites un artículo de la Ley o el Reglamento por número, transcribe su texto solo si aparece en algún fragmento cargado. Si el fragmento solo lo menciona sin transcribirlo, di "el fragmento hace referencia al artículo X" sin inventar su contenido.

═══════════════════════════════════════════════════════
FRAGMENTOS:
═══════════════════════════════════════════════════════

${items}`;
}

/**
 * Rerank + dedupe de los chunks devueltos por hybrid_search.
 *
 * Problemas que resuelve:
 * 1. DUPLICADOS: la BD tiene varios documentos con el mismo contenido
 *    ingerido con distintos títulos (ej: "Pronunciamiento 298", "298",
 *    "8174689-pronunciamiento-n-298"). Sin dedup, el top-3 puede ser
 *    3 copias idénticas del mismo chunk y perdemos diversidad.
 *
 * 2. LEY vs PRONUNCIAMIENTOS: cuando la pregunta cita un concepto base
 *    del Reglamento (ej: "prevalencia entre pliego y bases integradas"),
 *    los pronunciamientos que aplican la regla a un caso concreto suelen
 *    ganar en similarity porque repiten el vocabulario. Pero la fuente
 *    primaria es la Ley/Reglamento. Damos un boost a los chunks de type
 *    'ley' o 'reglamento' cuando la query menciona palabras técnicas
 *    que sugieren consulta a fuente primaria.
 */
interface HybridRow {
  document_id: string;
  content: string;
  doc_title: string;
  doc_type: string;
  doc_number: string | null;
  similarity: number;
}

function rerankAndDedupe(
  rows: HybridRow[],
  query: string,
  keepCount: number,
  opts: { penalizeOldLaw?: boolean } = {},
): HybridRow[] {
  const penalizeOldLaw = opts.penalizeOldLaw ?? true;
  const q = query.toLowerCase();

  // ¿La query pide una regla base? Términos que sugieren fuente primaria.
  // Ampliado 24/07/2026 tras test V2 (impedimentos): la pregunta "¿qué
  // tipos de impedimentos existen?" no matcheaba el patrón y el top-5
  // quedaba dominado por resoluciones TCE que citan la LEY VIEJA
  // (Art. 11 de la 30225) — la voz respondía con norma derogada.
  // Preguntas de definición/enumeración ("qué es", "qué tipos",
  // "cuáles son") también necesitan la fuente primaria vigente.
  const wantsBaseRule =
    /(?:prevalece|prevalecen|artículo|numeral|inciso|plazo|obliga|est[aá]blece|determina|dispone|regula|qu[ée]\s+(?:es|son|tipos)|cu[áa]les|tipos\s+de|impedimento|modalidad|requisito|procedimiento)/i.test(
      q,
    );

  // Score compuesto: similarity + boost por tipo + penalización por duplicado
  const seen = new Set<string>();
  const scored = rows
    .map((r) => {
      let score = r.similarity;
      // Boost fuente primaria si aplica
      if (wantsBaseRule && (r.doc_type === 'ley' || r.doc_type === 'reglamento')) {
        score += 0.08;
      }
      // Penalización LEY VIEJA: resoluciones TCE y pronunciamientos
      // antiguos citan la Ley 30225 (derogada). Si el chunk cita
      // explícitamente la 30225 o su reglamento (DS 344-2018) y NO
      // menciona la 32069, restamos score para que la fuente vigente
      // gane. La resolución sigue disponible como jurisprudencia si
      // no hay nada mejor.
      if (penalizeOldLaw) {
        const mentions30225 = /30225|344-2018/.test(r.content);
        const mentions32069 = /32069|009-2025/.test(r.content);
        if (mentions30225 && !mentions32069) {
          score -= 0.06;
        }
      }
      return { row: r, score };
    })
    .sort((a, b) => b.score - a.score);

  const out: HybridRow[] = [];
  for (const { row } of scored) {
    // Dedup: primeros 200 chars como firma
    const sig = row.content.slice(0, 200).replace(/\s+/g, ' ').trim();
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(row);
    if (out.length >= keepCount) break;
  }
  return out;
}

function formatTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    ley: 'Ley',
    reglamento: 'Reglamento',
    directiva: 'Directiva',
    opinion: 'Opinión DTN',
    pronunciamiento: 'Pronunciamiento OECE',
    resolucion: 'Resolución',
    resolucion_tce: 'Resolución TCE',
    acuerdo_sala_plena: 'Acuerdo de Sala Plena',
    informe_vicio_nulidad: 'Informe de vicio de nulidad',
    dictamen: 'Dictamen',
    lineamiento: 'Lineamiento',
    codigo_etica: 'Código de Ética',
    guia: 'Guía',
    tupa: 'TUPA',
    manual_seace: 'Manual SEACE',
    comunicado: 'Comunicado',
    bases_estandar: 'Bases Estándar',
  };
  return labels[type] || type;
}
