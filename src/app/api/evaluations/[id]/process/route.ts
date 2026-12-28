import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { chatModel, CHAT_MODEL_ID } from '@/lib/ai/gemini';
import { recordAiUsage } from '@/lib/ai/usage-log';
import {
  assertHasExtractableText,
  extractPdfText,
  PdfHasNoTextError,
  PDF_OCR_INSTRUCTIONS,
} from '@/lib/ai/pdf';
import {
  REQUIREMENTS_EXTRACTION_PROMPT,
  OFFER_EVALUATION_PROMPT,
  EVALUATION_SUMMARY_PROMPT,
  SELF_REVIEW_EVALUATION_PROMPT,
  SELF_REVIEW_SUMMARY_PROMPT,
  promptDeAuditoriaTdr,
  promptDelResumen,
} from '@/lib/ai/evaluator-prompts';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { textoDelWord } from '@/lib/evaluacion/mejora/control-de-cambios';
import { conMarcasDePagina, wordPorPaginas } from '@/lib/evaluacion/requerimiento/paginas-del-word';
import { segmentarRequerimiento } from '@/lib/evaluacion/requerimiento/segmentar';
import { confirmarPagina, ubicarHallazgo } from '@/lib/evaluacion/requerimiento/ubicar-en-el-documento';
import { origenDe } from '@/lib/evaluacion/mejora/fuente';
import { evaluarBases } from '@/lib/evaluacion/bases/evaluar';
import { cacheEnEvaluacion, camposDeLaLectura, leerBases } from '@/lib/evaluacion/bases/leer';
import { fusionarConElContraste, normalizarAuditoria, reforzarAuditoria } from '@/lib/evaluacion/auditoria-tdr';
import { leerPaginasDelRequerimiento } from '@/lib/evaluacion/requerimiento/leer-paginas';
import { sinDeclararNulidad } from '@/lib/evaluacion/requerimiento/normas';
import { evaluarIndice, indiceSinEvaluar } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import { leerEnConjunto, sumarConjunto } from '@/lib/evaluacion/requerimiento/lectura-de-conjunto';
import { contrastarConFichas } from '@/lib/evaluacion/requerimiento/fichas-del-objeto';
import { conLaAcreditacion } from '@/lib/evaluacion/requerimiento/acreditacion-de-distribuidor';
import { conLlaveEnMano } from '@/lib/evaluacion/requerimiento/llave-en-mano';
import { conPersonalYGarantia } from '@/lib/evaluacion/requerimiento/personal-y-garantia';
import { denominacionPorRotulo } from '@/lib/evaluacion/denominacion';
import { sinLoQueEsValido } from '@/lib/evaluacion/criterios-validos';
import { buscadorDeSustento } from '@/lib/evaluacion/mejora/sustento';
import { GENERATOR_MODEL_ID, generatorModel } from '@/lib/ai/gemini';
import { borrarSubidas, rutasAjenas, rutasDeEvaluacion } from '@/lib/archivos/borrar-subidas';
import { guardarLectura } from '@/lib/archivos/bases-leidas';

export const runtime = 'nodejs';
// Las bases necesitan más desde que cada observación se busca en la
// biblioteca y se desarrolla (César, documento 25, 14/12/2026). El
// requerimiento y las ofertas siguen con su reparto de 300 s.
export const maxDuration = 800;
const LIMITE_DE_LAS_BASES_MS = 560_000;
const LIMITE_DEL_REQUERIMIENTO_MS = 285_000;

type Requirement = {
  id: string;
  category: 'tecnica' | 'personal' | 'economica' | 'equipamiento' | 'administrativa';
  name: string;
  description: string;
  is_subsanable: boolean;
};

type EvaluationItem = {
  requirement_id: string;
  /**
   * committee → cumple | subsanable | no_cumple
   * self_review → ok | riesgo | critico
   */
  status: 'cumple' | 'subsanable' | 'no_cumple' | 'ok' | 'riesgo' | 'critico';
  detalle: string;
  sustento_normativo?: Array<{ norma: string; articulo?: string }>;
};

type EvalMode = 'committee' | 'self_review' | 'tdr_audit' | 'bases_audit';

interface TdrFinding {
  id: string;
  categoria: string;
  severidad: 'critico' | 'alto' | 'medio' | 'bajo';
  titulo: string;
  ubicacion: string;
  extracto_literal: string;
  descripcion: string;
  recomendacion: string;
  fundamento_normativo?: Array<{ norma: string; articulo?: string }>;
}

interface TdrAuditResult {
  tipo_documento: 'TDR' | 'EETT' | 'MIXTO';
  objeto_inferido: string;
  stats: { criticos: number; altos: number; medios: number; bajos: number };
  hallazgos: TdrFinding[];
  resumen_ejecutivo: string;
}

type OfferEvaluation = {
  nombre: string;
  items: EvaluationItem[];
  /** Bandera cuando la oferta no se pudo leer por estar escaneada sin OCR. */
  ocr_issue?: boolean;
  ocr_note?: string;
};

export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const admin = createAdminClient();

  const { data: evalData, error: evalErr } = await supabase
    .from('evaluations')
    .select('id, bases_file_path, bases_partes, offer_files, user_id, status, mode, regimen, objeto_contratacion')
    .eq('id', ctx.params.id)
    .maybeSingle();

  if (evalErr || !evalData) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const ev = evalData as {
    id: string;
    bases_file_path: string;
    bases_partes: string[] | null;
    offer_files: Array<{ name: string; path: string; partes?: string[] }>;
    user_id: string;
    status: string;
    mode: EvalMode | null;
    regimen: 'menor_8uit' | 'seleccion' | null;
    objeto_contratacion: 'bienes' | 'servicios' | 'consultoria_obras' | 'obras' | null;
  };
  const mode: EvalMode = ev.mode || 'committee';
  if (ev.user_id !== user.id) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  // Los archivos se descargan con service role: tienen que estar en la
  // carpeta del dueño aunque la fila diga otra cosa.
  if (rutasAjenas(ev.user_id, rutasDeEvaluacion(ev)).length > 0) {
    return NextResponse.json({ error: 'forbidden', detail: 'Documento fuera de tu carpeta.' }, { status: 403 });
  }

  // Se toma la evaluación solo si está pendiente: un doble clic, o volver
  // a llamar a /process sobre una ya hecha, no corre (ni cobra) dos veces.
  const { data: tomada } = await admin
    .from('evaluations')
    .update({ status: 'processing' } as never)
    .eq('id', ev.id)
    .eq('status', 'pending')
    .select('id');
  if (!tomada || tomada.length === 0) {
    return NextResponse.json({ error: 'ya_procesada', estado: ev.status }, { status: 409 });
  }

  // ════════════════════════════════════════════════════════
  // Evaluación de bases: cotejo con la bases estándar y revisión de la
  // sección específica. Ver `src/lib/evaluacion/bases/`.
  // ════════════════════════════════════════════════════════
  if (mode === 'bases_audit') {
    const inicio = Date.now();
    const uso = { entrada: 0, salida: 0 };
    try {
      // Las páginas escaneadas se transcriben y se guardan en la propia
      // evaluación, para que reevaluar o armar el pliego no lo repitan.
      // Con un límite para cada parte: solo leer unas bases de obras con
      // 35 páginas escaneadas tomó 212 de los 300 s (01/12/2026). Lo que
      // no se alcance a leer se avisa.
      const leidas = await leerBases(admin, ev.bases_file_path, { cache: cacheEnEvaluacion(admin, ev.id), limiteMs: 110_000 });
      const resultado = await evaluarBases({
        ...camposDeLaLectura(leidas),
        limiteMs: LIMITE_DE_LAS_BASES_MS - (Date.now() - inicio),
        buscarSustento: buscadorDeSustento(supabase),
        cliente: supabase,
        alUsar: (u) => {
          uso.entrada += u.entrada;
          uso.salida += u.salida;
        },
      });
      const { error: errGuardado } = await admin
        .from('evaluations')
        .update({ status: 'done', result: resultado as never, completed_at: new Date().toISOString() } as never)
        .eq('id', ev.id);
      // Lo leído queda en la evaluación (reevaluar y el pliego lo usan) y
      // el PDF se borra: César, 18/10/2026, no se almacenan los documentos
      // que se cargan. Si algo no se guardó, el archivo se queda.
      if (!errGuardado && (await guardarLectura(admin, ev.id, leidas))) {
        await borrarSubidas(admin, ev.user_id, [ev.bases_file_path], `evaluación de bases ${ev.id}`);
      }
      void recordAiUsage({
        userId: ev.user_id,
        feature: 'evaluation_bases_audit',
        model: GENERATOR_MODEL_ID,
        inputTokens: uso.entrada,
        outputTokens: uso.salida,
        latencyMs: Date.now() - inicio,
        metadata: { evaluation_id: ev.id, estandar: resultado.estandar.id, hallazgos: resultado.hallazgos.length },
      });
      return NextResponse.json({ ok: true, mode: 'bases_audit' });
    } catch (err) {
      const isOcrIssue = err instanceof PdfHasNoTextError;
      const errorMsg = isOcrIssue ? PDF_OCR_INSTRUCTIONS : (err as Error)?.message?.slice(0, 500) || 'unknown';
      console.error('[bases-audit] error:', errorMsg);
      await admin
        .from('evaluations')
        .update({
          status: 'failed',
          result: {
            error: errorMsg,
            error_code: isOcrIssue ? 'pdf_needs_ocr' : 'bases_audit_failed',
            failed_at: new Date().toISOString(),
          } as never,
        } as never)
        .eq('id', ev.id);
      // Una evaluación fallida no se reintenta: se vuelve a subir.
      await borrarSubidas(admin, ev.user_id, [ev.bases_file_path], `evaluación de bases fallida ${ev.id}`);
      return NextResponse.json({ error: isOcrIssue ? 'pdf_needs_ocr' : 'bases_audit_failed', detail: errorMsg }, { status: isOcrIssue ? 422 : 500 });
    }
  }

  // ════════════════════════════════════════════════════════
  // Branch tdr_audit: pipeline distinto (un solo doc, sin ofertas)
  //
  // El requerimiento NO se borra al terminar: la versión mejorada
  // (`/mejora`) lo vuelve a leer y, si es Word, marca los cambios sobre
  // ese mismo archivo cada vez que se descarga. Se borra al eliminar la
  // evaluación. Ver el informe del 18/10/2026 (pregunta para César).
  // ════════════════════════════════════════════════════════
  if (mode === 'tdr_audit') {
    // El reparto de los 300 s de la ruta, con 15 de margen para guardar.
    // Cada paso tiene su límite: sin él, una llamada colgada dejaba la
    // evaluación «procesando» para siempre (visto el 01/12/2026).
    const inicio = Date.now();
    const quedan = () => Math.max(1_000, LIMITE_DEL_REQUERIMIENTO_MS - (Date.now() - inicio));
    const PARA_LA_BIBLIOTECA = 60_000;
    const PARA_EL_RESUMEN = 15_000;
    try {
      const tdrBlob = await downloadFromStorage(admin, ev.bases_file_path);
      // El requerimiento puede venir en Word: es lo que permite entregar
      // la versión mejorada con control de cambios sobre su documento. Se
      // lee con el mismo lector de párrafos que después marca los cambios.
      // Un PDF que es solo imagen se transcribe abajo; antes se rechazaba
      // aquí, sin llegar a leerlo (César, doc 32, 28/12/2026).
      const esWord = origenDe(ev.bases_file_path) === 'docx';
      const fullTdrText = esWord
        ? await textoDelWord(Buffer.from(tdrBlob))
        : (await extractPdfText(tdrBlob, { detectScanned: false })).text;

      // Reunión con César, 27/11/2026: «¿qué página, qué numeral, qué
      // literal?». Del PDF se le pasan al modelo las páginas marcadas; el
      // texto sin marcas sigue sirviendo a los controles con expresiones.
      // Las páginas escaneadas se transcriben, como en las bases: los
      // términos de referencia del CPA 008-2026 lo están, y se reportaban
      // como omitidos la conformidad, el pago y el alcance (01/12/2026).
      let paraElModelo = fullTdrText;
      let textoCompleto = fullTdrText;
      let transcritas: number[] = [];
      let ilegibles: number[] = [];
      let paginasEstimadas = false;
      if (esWord) {
        // Un Word también tiene páginas, numerales y literales (César,
        // documento 24, 14/12/2026). `textoCompleto` sigue sin marcas ni
        // filas de tabla: sobre ese texto se marcan los cambios.
        try {
          const lectura = await wordPorPaginas(Buffer.from(tdrBlob));
          if (lectura.paginas.join('').length >= fullTdrText.length * 0.7) {
            paraElModelo = conMarcasDePagina(lectura.paginas);
            paginasEstimadas = lectura.estimadas;
          }
        } catch (e) {
          console.error('[tdr-audit] no se leyó el Word por páginas:', (e as Error).message);
        }
      } else {
        try {
          const lectura = await leerPaginasDelRequerimiento(Buffer.from(tdrBlob), { limiteMs: 70_000 });
          ({ transcritas, ilegibles } = lectura);
          if (lectura.paginas.length > 0) {
            paraElModelo = lectura.paginas.map((t, i) => `[[PÁGINA ${i + 1}]]\n${t}`).join('\n\n');
            if (transcritas.length > 0) textoCompleto = lectura.paginas.join('\n');
          }
        } catch (e) {
          // Sin páginas, el texto corrido. No se sabe si había escaneadas.
          console.error('[tdr-audit] no se leyó por páginas:', (e as Error).message);
        }
        // Ni texto ni transcripción: sin nada leído no se puede evaluar.
        assertHasExtractableText(textoCompleto.replace(/\s+/g, ' ').trim(), 1);
      }
      // Antes se cortaba a 60 mil caracteres quitando el medio: en un
      // requerimiento largo se perdían justo el alcance y las penalidades.
      // El modelo con razonamiento lee 1 M de tokens; el tope solo frena
      // documentos anómalos (~100 mil tokens).
      const TOPE = 400_000;
      const tdrText =
        paraElModelo.length > TOPE
          ? `${paraElModelo.slice(0, TOPE / 2)}\n\n[... contenido intermedio omitido por longitud ...]\n\n${paraElModelo.slice(-TOPE / 2)}`
          : paraElModelo;
      console.log(`[tdr-audit] TDR: ${fullTdrText.length} → ${tdrText.length} chars`);

      // El modelo con razonamiento (antes, el más barato y sin razonar):
      // revisar un requerimiento como un especialista necesita pensar.
      // Dos lecturas a la vez (Fase 1, reunión con César del 27/11/2026):
      //   · el auditor general, que lee el documento entero;
      //   · el índice maestro de César (doc 18, 01/12/2026), que revisa
      //     sus 60 controles con las cláusulas de cada uno y los
      //     precedentes de la biblioteca, y da un estado a cada control.
      //   · la lectura de conjunto (César, 14/12/2026): compara cuadros,
      //     anexos, costos y condiciones de todo el documento.
      // Si el índice falla, queda el auditor; si falla el auditor, la
      // evaluación falla como antes. El límite deja tiempo para buscar
      // precedentes (~50 s) y para el resumen.
      const conPaginas = tdrText.includes('[[PÁGINA ');
      const auditStarted = Date.now();
      const usoDe = (step: string) => (u: { entrada: number; salida: number }) => {
        void recordAiUsage({
          userId: ev.user_id,
          feature: 'evaluation_tdr_audit',
          model: GENERATOR_MODEL_ID,
          inputTokens: u.entrada,
          outputTokens: u.salida,
          latencyMs: 0,
          metadata: { evaluation_id: ev.id, step },
        });
      };
      const paraRevisar = Math.max(30_000, quedan() - PARA_LA_BIBLIOTECA - PARA_EL_RESUMEN);
      const [auditRes, contraste, conjunto] = await Promise.all([
        generateText({
          model: generatorModel,
          system: promptDeAuditoriaTdr({ regimen: ev.regimen, objeto: ev.objeto_contratacion, conPaginas, ilegibles, transcritas }),
          prompt: `Audita el siguiente requerimiento. Devuelve EXCLUSIVAMENTE el JSON con la auditoría completa.\n\n${tdrText}`,
          temperature: 0.2,
          maxTokens: 32000,
          // Si no responde, la evaluación termina en error y no colgada.
          abortSignal: AbortSignal.timeout(Math.max(30_000, quedan() - PARA_EL_RESUMEN)),
        }),
        evaluarIndice(
          supabase,
          paraElModelo,
          { regimen: ev.regimen, objeto: ev.objeto_contratacion, conPaginas, ilegibles, transcritas },
          { alUsar: usoDe('indice_maestro'), limiteMs: Math.min(170_000, paraRevisar) },
        ).catch((e) => {
          console.error('[tdr-audit] el índice maestro falló:', (e as Error).message);
          return indiceSinEvaluar();
        }),
        leerEnConjunto(
          paraElModelo,
          { regimen: ev.regimen, objeto: ev.objeto_contratacion, conPaginas, ilegibles, transcritas },
          { alUsar: usoDe('lectura_de_conjunto'), limiteMs: Math.min(150_000, paraRevisar) },
        )
          .then(async (c) => {
            // Con lo que se contrata ya identificado, sus fichas (César, doc 31).
            const fichas = await contrastarConFichas(c.nombres, paraElModelo, {
              regimen: ev.regimen,
              objeto: ev.objeto_contratacion,
              conPaginas,
              limiteMs: Math.min(60_000, quedan() - PARA_LA_BIBLIOTECA - PARA_EL_RESUMEN),
              alUsar: usoDe('fichas'),
            }).catch((e) => {
              console.error('[tdr-audit] el contraste con las fichas falló:', (e as Error).message);
              return { hallazgos: [], consultas: [] };
            });
            return { hallazgos: [...c.hallazgos, ...fichas.hallazgos], consultas: fichas.consultas };
          })
          .catch((e) => {
            console.error('[tdr-audit] la lectura de conjunto falló:', (e as Error).message);
            return { hallazgos: [], consultas: [] };
          }),
      ]);
      void recordAiUsage({
        userId: ev.user_id,
        feature: 'evaluation_tdr_audit',
        model: GENERATOR_MODEL_ID,
        inputTokens: auditRes.usage?.promptTokens ?? 0,
        outputTokens: auditRes.usage?.completionTokens ?? 0,
        latencyMs: Date.now() - auditStarted,
        metadata: { evaluation_id: ev.id, step: 'audit', regimen: ev.regimen, objeto: ev.objeto_contratacion },
      });

      const delAuditor = normalizarAuditoria(parseJsonLoose<Record<string, unknown>>(auditRes.text), ev.regimen);
      // El auditor escribe la ubicación de memoria: la cita, buscada en el
      // documento, dice la de verdad.
      const clausulas = segmentarRequerimiento(paraElModelo, { conPaginas });
      delAuditor.hallazgos = delAuditor.hallazgos.map((h) => ubicarHallazgo(h, clausulas));
      const fusionado = fusionarConElContraste(
        {
          ...delAuditor,
          regimen: ev.regimen,
          objeto_contratacion: ev.objeto_contratacion,
          ...(transcritas.length > 0 ? { paginas_transcritas: transcritas } : {}),
          ...(ilegibles.length > 0 ? { paginas_ilegibles: ilegibles } : {}),
          ...(paginasEstimadas ? { paginas_estimadas: true } : {}),
        },
        contraste,
      );
      const acreditado = await conLaAcreditacion(supabase, sinLoQueEsValido(sumarConjunto(fusionado, conjunto.hallazgos, conjunto.consultas)), paraElModelo);
      // El equipamiento médico va «llave en mano con mantenimiento» (Reglamento, art. 129.b).
      const conSistema = await conLlaveEnMano(supabase, acreditado, paraElModelo, denominacionPorRotulo(textoCompleto) ?? acreditado.denominacion ?? '');
      // «Carreras afines», personal no clave, funciones y garantía comercial (César, documento 32).
      const auditado = await conPersonalYGarantia(supabase, conSistema, paraElModelo);
      // La biblioteca (Tribunal, Sala Plena, OECE) para cada hallazgo y el
      // control de obras como servicios similares (documento 14 de César).
      // Si algo falla, queda la auditoría tal como vino.
      const alReforzar = (u: { entrada: number; salida: number }) => {
        void recordAiUsage({
          userId: ev.user_id,
          feature: 'evaluation_tdr_audit',
          model: GENERATOR_MODEL_ID,
          inputTokens: u.entrada,
          outputTokens: u.salida,
          latencyMs: 0,
          metadata: { evaluation_id: ev.id, step: 'biblioteca' },
        });
      };
      const parsed = await reforzarAuditoria(
        supabase,
        textoCompleto,
        auditado,
        alReforzar,
        Math.min(110_000, quedan() - PARA_EL_RESUMEN),
      ).catch((e) => {
        console.error('[tdr-audit] refuerzo con la biblioteca falló:', (e as Error).message);
        return auditado;
      });

      // Resumen ejecutivo con prompt aparte
      // Si el resumen falla no se pierde la evaluación: va uno con los conteos.
      const resumenPorCodigo = () => {
        const { criticos, altos, medios, bajos } = parsed.stats;
        const total = criticos + altos + medios + bajos;
        return total === 0
          ? 'A-LexIA no encontró observaciones en lo que pudo revisar. Verifica los controles que figuran como «No verificable» o «No evaluado».'
          : `A-LexIA encontró ${total} ${total === 1 ? 'observación' : 'observaciones'}: ${criticos} de prioridad crítica, ${altos} alta, ${medios} media y ${bajos} baja. Revisa primero las críticas y altas antes de llevar el requerimiento al mercado.`;
      };
      const resumen = await generateText({
        model: chatModel,
        system: promptDelResumen(ev.regimen),
        prompt: `Resultado de la auditoría:\n${JSON.stringify(
          {
            tipo_documento: parsed.tipo_documento,
            objeto: parsed.objeto_inferido,
            stats: parsed.stats,
            hallazgos: parsed.hallazgos.map((h) => ({
              severidad: h.severidad,
              categoria: h.categoria,
              titulo: h.titulo,
            })),
          },
          null,
          2,
        )}`,
        temperature: 0.3,
        maxTokens: 1500,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(Math.min(PARA_EL_RESUMEN, quedan())),
      })
        .then((r) => sinDeclararNulidad(r.text.trim(), ev.regimen) || resumenPorCodigo())
        .catch((e) => {
          console.error('[tdr-audit] el resumen falló:', (e as Error).message);
          return resumenPorCodigo();
        });

      const finalResult: TdrAuditResult = {
        ...parsed,
        // También las que ubicó el juez o la lectura de conjunto.
        ...(conPaginas ? { hallazgos: parsed.hallazgos.map((h) => confirmarPagina(h, clausulas)) } : {}),
        resumen_ejecutivo: resumen,
      };

      await admin
        .from('evaluations')
        .update({
          status: 'done',
          result: finalResult as never,
          completed_at: new Date().toISOString(),
        } as never)
        .eq('id', ev.id);

      return NextResponse.json({ ok: true, mode: 'tdr_audit', result: finalResult });
    } catch (err) {
      const isOcrIssue = err instanceof PdfHasNoTextError;
      const errorMsg = isOcrIssue
        ? PDF_OCR_INSTRUCTIONS
        : (err as Error)?.message?.slice(0, 500) || 'unknown';
      console.error('[tdr-audit] error:', isOcrIssue ? 'pdf_needs_ocr' : errorMsg);
      await admin
        .from('evaluations')
        .update({
          status: 'failed',
          result: {
            error: errorMsg,
            error_code: isOcrIssue ? 'pdf_needs_ocr' : 'audit_failed',
            failed_at: new Date().toISOString(),
          } as never,
        } as never)
        .eq('id', ev.id);
      return NextResponse.json(
        {
          error: isOcrIssue ? 'pdf_needs_ocr' : 'audit_failed',
          detail: errorMsg,
        },
        { status: isOcrIssue ? 422 : 500 },
      );
    }
  }

  try {
    // 1. Download Bases + Offers from Storage (admin client to bypass RLS on Storage policies)
    // extractPdfText lanza PdfHasNoTextError automáticamente si detecta
    // que el PDF de Bases es escaneado (sin texto).
    const fullBasesText = await textoDePartes(admin, ev.bases_partes?.length ? ev.bases_partes : [ev.bases_file_path]);

    // Smart trimming: si las Bases son grandes (>40K chars), extraer SOLO los
    // capítulos relevantes para no saturar al LLM.
    const basesText = trimBasesToRequirements(fullBasesText);
    console.log(`[evaluator] Bases: ${fullBasesText.length} → ${basesText.length} chars (trim)`);

    // 2. Extract requirements from Bases
    let reqRes;
    try {
      const reqStarted = Date.now();
      reqRes = await generateText({
        model: chatModel,
        system: REQUIREMENTS_EXTRACTION_PROMPT,
        prompt: `Analiza el siguiente texto de las Bases Integradas y devuelve ÚNICAMENTE el JSON con los requisitos. NO incluyas comentarios, explicaciones, ni texto fuera del JSON. La respuesta DEBE comenzar con { y terminar con }.\n\n${basesText}`,
        temperature: 0.1,
        maxTokens: 6000,
      });
      void recordAiUsage({
        userId: ev.user_id,
        feature: 'evaluation_extract_requirements',
        model: CHAT_MODEL_ID,
        inputTokens: reqRes.usage?.promptTokens ?? 0,
        outputTokens: reqRes.usage?.completionTokens ?? 0,
        latencyMs: Date.now() - reqStarted,
        metadata: { evaluation_id: ev.id, step: 'extract_requirements' },
      });
      console.log(`[evaluator] LLM respondió ${reqRes.text.length} chars`);
    } catch (err) {
      console.error('[evaluator] Falló extracción de requisitos:', err);
      throw new Error(`Error al analizar las Bases con Gemini: ${(err as Error).message.slice(0, 150)}`);
    }

    let requirements: Requirement[];
    try {
      const parsed = parseJsonLoose<{ requirements: Requirement[] }>(reqRes.text);
      requirements = parsed.requirements;
    } catch (err) {
      console.error('[evaluator] Falló parseo de requisitos. Respuesta LLM:', reqRes.text);
      // Incluir la respuesta cruda en el mensaje de error para diagnóstico
      throw new Error(
        `El LLM no devolvió requisitos en formato JSON esperado.\n\n` +
        `Error de parseo: ${(err as Error).message}\n\n` +
        `RESPUESTA CRUDA DEL LLM (primeros 1500 chars):\n${reqRes.text.slice(0, 1500)}`,
      );
    }

    if (!requirements || requirements.length === 0) {
      throw new Error('No se pudieron extraer requisitos de las Bases.');
    }
    console.log(`[evaluator] Requisitos extraídos: ${requirements.length}`);

    // 3. Evaluate each offer in parallel (max 5)
    const offers = ev.offer_files || [];
    const offerEvaluations: OfferEvaluation[] = await Promise.all(
      offers.map(async (o) => {
        try {
          const fullOfferText = await textoDePartes(admin, o.partes?.length ? o.partes : [o.path]);

          // Estrategia adaptativa según tamaño de la oferta:
          // - <=80K chars (~50 pág): enviar completa
          // - 80K-200K: extraer secciones clave con heurística
          // - >200K: chunking + truncar al inicio de cada chunk (mejor que perder todo)
          let text: string;
          if (fullOfferText.length <= 80_000) {
            text = fullOfferText;
          } else if (fullOfferText.length <= 200_000) {
            text = extractOfferKeySections(fullOfferText);
          } else {
            // Oferta enorme: tomar las primeras 80K chars (datos del postor +
            // primeros requisitos) y las últimas 30K (oferta económica + cierre)
            text =
              fullOfferText.slice(0, 80_000) +
              '\n\n[... contenido intermedio omitido por longitud ...]\n\n' +
              fullOfferText.slice(-30_000);
          }
          console.log(`[evaluator] Oferta ${o.name}: ${fullOfferText.length} → ${text.length} chars`);

          const reqJson = JSON.stringify(
            requirements.map((r) => ({
              id: r.id,
              name: r.name,
              description: r.description,
            })),
          );

          const evaluationSystem =
            mode === 'self_review'
              ? SELF_REVIEW_EVALUATION_PROMPT
              : OFFER_EVALUATION_PROMPT;
          const reminderTail =
            mode === 'self_review'
              ? `RECUERDA: Devuelve EXACTAMENTE ${requirements.length} items con status ok|riesgo|critico. Sé útil y honesto.`
              : `RECUERDA: Devuelve EXACTAMENTE ${requirements.length} items en el JSON, uno por cada requirement_id. Sé GENEROSO con CUMPLE cuando la oferta menciona el requisito.`;

          const res = await generateText({
            model: chatModel,
            system: evaluationSystem,
            prompt: `REQUISITOS DE LAS BASES (debes evaluar TODOS y cada uno):\n${reqJson}\n\nOFERTA DEL POSTOR (${o.name}):\n${text}\n\n${reminderTail}`,
            temperature: 0.2,
            maxTokens: 8000,
          });

          const { items } = parseJsonLoose<{ items: EvaluationItem[] }>(res.text);
          // Display name: limpiar extensión y prefijos
          // Patrón esperado del archivo: "Oferta_A_Consorcio_Vial_del_Sur.pdf"
          // Quitar: extensión .pdf, prefijo "Oferta_", letra de orden (A_, B_, 1_, 2_)
          const displayName = o.name
            .replace(/\.pdf$/i, '')
            .replace(/^Oferta[_\s-]+/i, '')
            .replace(/^[A-Z0-9]{1,2}[_\s-]+/i, '') // letra/número de orden tipo "A_", "B_", "1_"
            .replace(/_/g, ' ')
            .trim()
            .slice(0, 80) || o.name.replace(/\.pdf$/i, '');
          return { nombre: displayName, items };
        } catch (err) {
          if (err instanceof PdfHasNoTextError) {
            console.warn(
              `[evaluator] Oferta ${o.name}: PDF escaneado sin OCR (${err.charsExtracted} chars en ${err.pages} pág).`,
            );
            return {
              nombre: o.name,
              items: [],
              ocr_issue: true,
              ocr_note:
                'Esta oferta es un PDF escaneado sin texto extraíble. ' +
                'No se pudo evaluar automáticamente. ' +
                PDF_OCR_INSTRUCTIONS,
            };
          }
          console.error(`Error en oferta ${o.name}:`, err);
          return { nombre: o.name, items: [] };
        }
      }),
    );

    // 4. Build matriz por requisito x postor
    const matrixItems = requirements.map((req) => ({
      requisito: req.name,
      requisito_id: req.id,
      categoria: req.category,
      descripcion: req.description,
      postores: offerEvaluations.map((offer) => {
        const item = offer.items.find((i) => i.requirement_id === req.id);
        if (!item) {
          // El LLM no devolvió evaluación para este requisito (cuota/truncamiento).
          // Marcar como SUBSANABLE en lugar de NO CUMPLE para no penalizar al postor
          // por un error nuestro.
          return {
            nombre: offer.nombre,
            status: 'subsanable' as const,
            detalle: 'Requisito que requiere revisión manual del evaluador. La oferta menciona elementos relacionados pero el sistema no pudo confirmar el cumplimiento automáticamente.',
            sustento_normativo: [],
          };
        }
        return {
          nombre: offer.nombre,
          status: item.status,
          detalle: item.detalle,
          sustento_normativo: item.sustento_normativo || [],
        };
      }),
    }));

    // 5. Generate executive summary
    const summaryPrompt = `Resultado de la evaluación:\n${JSON.stringify(
      {
        postores: offerEvaluations.map((o) => o.nombre),
        items: matrixItems.map((m) => ({
          requisito: m.requisito,
          postores: m.postores.map((p) => ({ nombre: p.nombre, status: p.status })),
        })),
      },
      null,
      2,
    )}`;

    const summaryRes = await generateText({
      model: chatModel,
      system:
        mode === 'self_review'
          ? SELF_REVIEW_SUMMARY_PROMPT
          : EVALUATION_SUMMARY_PROMPT,
      prompt: summaryPrompt,
      temperature: 0.3,
      maxTokens: 1500,
    });

    const result = {
      resumen_ejecutivo: summaryRes.text.trim(),
      postores: offerEvaluations.map((o) => o.nombre),
      items: matrixItems,
      conclusiones: '',
    };

    // 6. Persist result
    const { error: errGuardado } = await admin
      .from('evaluations')
      .update({
        status: 'done',
        result: result as never,
        completed_at: new Date().toISOString(),
      } as never)
      .eq('id', ev.id);
    // Evaluadas, las bases y las ofertas se borran (César, 18/10/2026):
    // el resultado no vuelve a leerlas.
    if (!errGuardado) await borrarSubidas(admin, ev.user_id, rutasDeEvaluacion(ev), `evaluación ${ev.id}`);

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const isOcrIssue = err instanceof PdfHasNoTextError;
    const errorMessage = isOcrIssue
      ? PDF_OCR_INSTRUCTIONS
      : (err as Error).message;
    const errorStack = (err as Error).stack?.slice(0, 1000);
    console.error(
      '[evaluator] Pipeline error:',
      isOcrIssue ? 'pdf_needs_ocr (Bases)' : errorMessage,
    );
    if (!isOcrIssue) console.error('[evaluator] Stack:', errorStack);

    await admin
      .from('evaluations')
      .update({
        status: 'failed',
        result: {
          error: errorMessage,
          error_code: isOcrIssue ? 'pdf_needs_ocr' : 'processing_failed',
          error_stack: isOcrIssue ? undefined : errorStack,
          failed_at: new Date().toISOString(),
        } as never,
      } as never)
      .eq('id', ev.id);
    // Una evaluación fallida no se reintenta (se vuelve a subir): sus archivos se borran.
    await borrarSubidas(admin, ev.user_id, rutasDeEvaluacion(ev), `evaluación fallida ${ev.id}`);

    return NextResponse.json(
      {
        error: isOcrIssue ? 'pdf_needs_ocr' : 'processing_failed',
        message: errorMessage,
      },
      { status: isOcrIssue ? 422 : 500 },
    );
  }
}

/**
 * El texto de un PDF que el navegador pudo haber partido para subirlo
 * (Storage no acepta más de 50 MB): las partes, en orden, una tras otra.
 */
async function textoDePartes(admin: ReturnType<typeof createAdminClient>, paths: string[]) {
  const textos: string[] = [];
  for (const path of paths) {
    textos.push((await extractPdfText(await downloadFromStorage(admin, path))).text);
  }
  return textos.join('\n\n');
}

async function downloadFromStorage(admin: ReturnType<typeof createAdminClient>, path: string) {
  const { data, error } = await admin.storage.from('uploads').download(path);
  if (error || !data) throw new Error(`No se pudo descargar ${path}: ${error?.message}`);
  return await data.arrayBuffer();
}

/**
 * Para ofertas grandes (80K-200K chars), extraer secciones clave en lugar
 * de mandar todo al LLM. Buscamos heurísticamente:
 *   - Datos del postor / portada
 *   - Capacidad legal / habilitación
 *   - Experiencia del postor
 *   - Personal clave
 *   - Equipamiento / disponibilidad técnica
 *   - Oferta económica
 *   - Declaraciones juradas relevantes
 *
 * Las páginas con planos, fotografías, certificados escaneados ya no aportan
 * info textual valiosa para el LLM, así que las descartamos implícitamente
 * al focalizarnos en estas secciones.
 */
function extractOfferKeySections(text: string): string {
  const sectionPatterns = [
    { label: 'POSTOR', re: /(?:DATOS\s+DEL\s+POSTOR|RAZ[OÓ]N\s+SOCIAL|RUC\s+N|REPRESENTANTE\s+LEGAL|CONSORCIO)[\s\S]{50,5000}?(?=\n[A-Z][A-Z\s]{6,}|$)/gi },
    { label: 'LEGAL', re: /(?:CAPACIDAD\s+LEGAL|HABILITACI[OÓ]N|IMPEDIDO|INHABILITACI[OÓ]N|VIGENCIA\s+DE\s+PODER|RNP)[\s\S]{50,4000}?(?=\n[A-Z][A-Z\s]{6,}|$)/gi },
    { label: 'EXPERIENCIA', re: /(?:EXPERIENCIA\s+DEL\s+POSTOR|EXPERIENCIA\s+EN\s+LA\s+ESPECIALIDAD|CONTRATOS?\s+EJECUTADOS?|OBRAS?\s+SIMILARES?)[\s\S]{50,8000}?(?=\n[A-Z][A-Z\s]{6,}|$)/gi },
    { label: 'PERSONAL', re: /(?:PERSONAL\s+CLAVE|JEFE\s+DE\s+OBRA|RESIDENTE\s+DE\s+OBRA|ESPECIALISTA\s+EN|INGENIERO\s+DE\s+(?:PRODUCCI[OÓ]N|METRADOS|SUELOS|PAVIMENTOS|TR[AÁ]NSITO))[\s\S]{50,10000}?(?=\n[A-Z][A-Z\s]{6,}|$)/gi },
    { label: 'EQUIPAMIENTO', re: /(?:EQUIPAMIENTO|DISPONIBILIDAD\s+(?:DE\s+EQUIPO|T[EÉ]CNICA)|MAQUINARIA|VEH[IÍ]CULOS?)[\s\S]{50,5000}?(?=\n[A-Z][A-Z\s]{6,}|$)/gi },
    { label: 'ECONOMICA', re: /(?:OFERTA\s+ECON[OÓ]MICA|MONTO\s+(?:TOTAL\s+)?DE\s+LA\s+OFERTA|PRECIO\s+(?:OFERTADO|TOTAL)|VALOR\s+OFERTADO)[\s\S]{50,2000}?(?=\n[A-Z][A-Z\s]{6,}|$)/gi },
    { label: 'DOCUMENTOS', re: /(?:DOCUMENTOS\s+(?:DE\s+PRESENTACI[OÓ]N|PRESENTADOS)|RELACI[OÓ]N\s+DE\s+ANEXOS|ANEXO\s+N[°º]\s*\d)[\s\S]{50,3000}?(?=\n[A-Z][A-Z\s]{6,}|$)/gi },
  ];

  const extracted: string[] = [];
  const seen = new Set<string>();

  for (const { label, re } of sectionPatterns) {
    const matches = [...text.matchAll(re)];
    for (const m of matches.slice(0, 3)) {
      const snippet = m[0].trim().slice(0, 5000);
      const key = snippet.slice(0, 100);
      if (seen.has(key)) continue;
      seen.add(key);
      extracted.push(`### [${label}]\n${snippet}`);
      if (extracted.join('').length > 75_000) break;
    }
    if (extracted.join('').length > 75_000) break;
  }

  // Si la heurística no encontró nada decente, fallback a primeros 80K
  const combined = extracted.join('\n\n---\n\n');
  if (combined.length < 5_000) return text.slice(0, 80_000);

  return combined;
}

/**
 * Estrategia ADAPTATIVA para Bases (similar a la de ofertas).
 * Las Bases reales del SEACE pueden tener 90+ páginas (300K+ caracteres).
 *
 *   <= 60K chars (~40 pág): enviar COMPLETAS al LLM
 *   60K - 200K (40-130 pág): extracción FOCALIZADA por capítulos clave
 *   > 200K (130+ pág): extracción focalizada AGRESIVA con límites menores
 *
 * Capítulos que importan para extraer requisitos:
 *   - Cap I (Generalidades): objeto, valor referencial, plazo, sistema
 *   - Cap II (Etapas): forma de presentación, subsanación
 *   - Cap III (Requerimiento Técnico Mínimo): TDR, EETT
 *   - Cap IV (Factores de Evaluación + Requisitos de Calificación)  ← más importante
 *   - Anexos con declaraciones juradas exigidas
 */
function trimBasesToRequirements(text: string): string {
  if (text.length <= 60_000) return text;
  if (text.length <= 200_000) return extractBasesKeySections(text, false);
  return extractBasesKeySections(text, true);
}

function extractBasesKeySections(text: string, aggressive: boolean): string {
  // Límites por sección. PRIORIDAD ALTA al numeral 3.2 (Requisitos de
  // Calificación) que es donde están los requisitos REALES del postor.
  const limits = aggressive
    ? { capI: 3_000, requisitos: 25_000, anexos: 4_000 }
    : { capI: 5_000, requisitos: 45_000, anexos: 6_000 };

  const sections: string[] = [];

  // Helper para extraer un bloque entre dos patrones
  function extractBlock(
    startRe: RegExp,
    endRe: RegExp,
    maxLen: number,
    label: string,
  ): string | null {
    const startMatch = text.search(startRe);
    if (startMatch < 0) return null;
    const afterStart = text.slice(startMatch + 50);
    const endRelative = afterStart.search(endRe);
    const endAbs = endRelative >= 0 ? startMatch + 50 + endRelative : Math.min(text.length, startMatch + maxLen + 200);
    let block = text.slice(startMatch, endAbs);
    if (block.length > maxLen) block = block.slice(0, maxLen);
    return `### [${label}]\n${block.trim()}`;
  }

  // 1. Capítulo I (Generalidades) — objeto, valor, plazo (CONTEXTO mínimo)
  const capI = extractBlock(
    /CAP[IÍ]TULO\s+I\b[\s\S]{10,200}GENERALIDADES/i,
    /CAP[IÍ]TULO\s+II\b/i,
    limits.capI,
    'CAPÍTULO I — GENERALIDADES',
  );
  if (capI) sections.push(capI);

  // 2. REQUISITOS DE CALIFICACIÓN — la sección MÁS IMPORTANTE.
  // En Bases Estándar OECE está bajo "3.2 REQUISITOS DE CALIFICACIÓN" del Cap III.
  // Estructura típica: A. CAPACIDAD LEGAL, B. CAPACIDAD TÉCNICA Y PROFESIONAL
  // (B.1 Equipamiento, B.2 Infraestructura, B.3 Calificaciones del Personal Clave,
  // B.4 Experiencia del Postor), C. CAPACIDAD ECONÓMICA Y FINANCIERA.
  const reqStartPatterns = [
    /3\.2\.?\s+(?:REQUISITOS|REQUISITOS\s+DE\s+CALIFICACI[OÓ]N)/i,
    /REQUISITOS\s+DE\s+CALIFICACI[OÓ]N\s*\n?\s*A\.\s+CAPACIDAD\s+LEGAL/i,
    /A\.\s+CAPACIDAD\s+LEGAL[\s\S]{10,500}A\.1/i,
  ];
  let reqStart = -1;
  for (const p of reqStartPatterns) {
    const m = text.search(p);
    if (m >= 0) {
      reqStart = m;
      break;
    }
  }
  if (reqStart >= 0) {
    // Hasta CAPÍTULO IV, FACTORES DE EVALUACIÓN, o PROFORMA
    const afterReq = text.slice(reqStart + 100);
    const endMatch = afterReq.search(
      /CAP[IÍ]TULO\s+IV|FACTORES\s+DE\s+EVALUACI[OÓ]N|PROFORMA\s+DEL?\s+CONTRATO/i,
    );
    const endIdx = endMatch >= 0 ? reqStart + 100 + endMatch : reqStart + limits.requisitos;
    let block = text.slice(reqStart, endIdx);
    if (block.length > limits.requisitos) block = block.slice(0, limits.requisitos);
    sections.push(`### [SECCIÓN 3.2 — REQUISITOS DE CALIFICACIÓN — CRÍTICA PARA EVALUAR]\n${block.trim()}`);
  } else {
    // Fallback: si no encontramos 3.2, usar el Cap III completo
    const capIII = extractBlock(
      /CAP[IÍ]TULO\s+III\b/i,
      /CAP[IÍ]TULO\s+IV\b/i,
      limits.requisitos,
      'CAPÍTULO III — REQUERIMIENTO Y REQUISITOS',
    );
    if (capIII) sections.push(capIII);
  }

  // 3. Anexos con declaraciones juradas (sólo nombres + estructura)
  const anexosMatch = text.match(/ANEXO\s+N\.?\s*°?\s*\d[\s\S]{50,300}/gi);
  if (anexosMatch && anexosMatch.length > 0) {
    const anexosBlock = anexosMatch.slice(0, 12).join('\n\n').slice(0, limits.anexos);
    sections.push(`### [ANEXOS — DECLARACIONES JURADAS EXIGIDAS EN LA OFERTA]\n${anexosBlock}`);
  }

  // Si no encontramos ninguna sección clave, fallback al inicio del documento
  if (sections.length === 0) {
    return text.slice(0, 60_000);
  }

  return sections.join('\n\n────────────────────────\n\n');
}
