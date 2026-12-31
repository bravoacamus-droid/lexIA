/**
 * El motor: lee las Bases, evalúa cada oferta etapa por etapa y ordena.
 *
 * POR QUÉ ESTÁ SEPARADO DE LA RUTA
 *
 * Porque así se puede probar. La ruta necesita sesión, base de datos y
 * archivos en Storage; el motor solo necesita texto. `scripts/probar-
 * evaluacion-ofertas.ts` lo ejecuta con las Bases y las ofertas reales
 * que hay en el repositorio, sin levantar nada.
 *
 * EL ORDEN, QUE ES LO QUE PIDIÓ CÉSAR
 *
 *   Bases  →  qué se exige en cada etapa
 *     ↓
 *   Postor →  ADMISIÓN
 *     ↓ (solo si no fue no admitida)
 *            CALIFICACIÓN
 *     ↓ (solo si no fue descalificado)
 *            EVALUACIÓN → puntaje
 *     ↓
 *   Todos  →  orden de prelación → buena pro
 *
 * Un postor que no pasa una etapa NO se evalúa en las siguientes, y en
 * el acta figura por qué se quedó donde se quedó. No es un ahorro de
 * llamadas: es que un descarte en admisión no puede razonarse con lo
 * que habría pasado en la calificación.
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { casosParaFicha } from './jurisprudencia';
import { criterioEnTexto, CRITERIOS, criteriosDe as puntosDelTribunal } from '@/lib/normativa/criterios-resueltos';
import { criteriosDe } from './criterios.generado';
import { capitulosDe, ID_EN_AGOSTO, matricesParaEtapa } from './fichas-de-ofertas';
import { textoVigente } from './criterios-corregidos';
import { PROMPT_LEER_BASES, PROMPT_POR_ETAPA } from './prompts';
import { oraciones, recortar as recortarEnOracion } from './recortar';
import {
  ETAPAS,
  ETIQUETA_RESULTADO,
  avanza,
  ordenarPorPuntaje,
  resultadoDeFichas,
  type Etapa,
  type FichaRequisito,
  type ItemDeFicha,
  type Resultado,
  type ResultadoEtapa,
  type ResultadoPostor,
} from './etapas';

/** Un requisito tal como lo exigen las Bases de ESTE procedimiento. */
export interface ExigenciaBases {
  id: string;
  requisito: string;
  reglaBases: string;
  documento?: string;
  /** Solo en factores. */
  puntajeMaximo?: number;
}

export interface LecturaBases {
  procedimiento: {
    entidad?: string;
    numero?: string;
    objeto?: string;
    denominacion?: string;
    cuantia?: string;
    /** La cuantía en número, para el rechazo y la negociación (art. 132). */
    cuantiaMonto?: number;
    /**
     * En diseño y construcción, la cuantía de cada componente: el 10 % por
     * colindancia exige los dos topes a la vez (César, 11/12/2026).
     */
    cuantiaDiseno?: number;
    cuantiaObra?: number;
  };
  admision: ExigenciaBases[];
  calificacion: ExigenciaBases[];
  factores: ExigenciaBases[];
  /**
   * La económica va aparte de los factores técnicos.
   *
   * Medido con las Bases del CPA 008-2026-EF/43: al pedirlos juntos, el
   * modelo devolvía "Evaluación económica — 100 pts" como un factor más
   * y los técnicos sumaban 200. Son dos etapas distintas, y el acta de
   * César también las separa.
   */
  evaluacionEconomica: {
    puntajeMaximo?: number;
    formula?: string;
    /**
     * Artículo 74 del Reglamento: simultánea (la económica es un factor
     * más) o posterior (solo para quien alcanza el puntaje técnico
     * mínimo, y el total es C1 × técnico + C2 × económico, art. 75.3).
     */
    tipo?: 'simultanea' | 'posterior';
    coeficienteTecnico?: number;
    coeficienteEconomico?: number;
  } | null;
  puntajeTecnicoMinimo: number | null;
  advertencias: string[];
}

/**
 * Cuánto texto de cada documento se le da al modelo por llamada.
 *
 * Eran 120 000 y 200 000. Con las páginas escaneadas ya transcritas, las
 * Bases del CPA 004-2025-OEDI pasan de 200 000 caracteres y el corte se
 * llevaba el Capítulo III y el IV: el modelo avisó «el documento se
 * encuentra incompleto a partir de la página 43» y devolvió cero
 * factores. Una oferta de 140 páginas transcrita ronda los 300 000, y el
 * final —constancias, anexos— es justo lo que se pierde al cortar. El
 * modelo admite un millón de tokens: estos topes son unos 100 000 y
 * 150 000.
 *
 * La oferta subió de 600 000 a 1 500 000 (unos 400 000 tokens) con el CP
 * SER-SM-6-2026: una oferta de 496 páginas transcrita da 820 000
 * caracteres, y la de dos tomos, 890 000. Cortada en 600 000, al
 * Consorcio Mega se le dio por «no presentado» el equipamiento y los
 * locales, que estaban en el segundo tomo.
 */
const TOPE_BASES = 400_000;
export const TOPE_OFERTA = 1_500_000;

const recortar = (t: string, tope: number) =>
  t.length > tope ? `${t.slice(0, tope)}\n\n[…documento recortado…]` : t;

/**
 * Qué exige el procedimiento, leído de las Bases Integradas.
 *
 * Se hace una vez y vale para todos los postores: si cada oferta se
 * evaluara contra una lectura distinta de las Bases, la comparación
 * entre postores no significaría nada.
 */
export async function leerBases(textoBases: string): Promise<LecturaBases> {
  const { text } = await generateText({
    model: chatModel,
    system: PROMPT_LEER_BASES,
    prompt: `BASES INTEGRADAS:\n\n${recortar(textoBases, TOPE_BASES)}`,
    temperature: 0.1,
  });

  const crudo = parseJsonLoose(text) as Partial<LecturaBases> | null;
  const lista = (x: unknown): ExigenciaBases[] =>
    Array.isArray(x)
      ? x
          .map((e): ExigenciaBases | null => {
            const o = e as Record<string, unknown>;
            const requisito = String(o.requisito ?? o.factor ?? '').trim();
            if (!requisito) return null;
            const max = Number(o.puntajeMaximo);
            return {
              id: String(o.id ?? '').trim() || requisito.toLowerCase().replace(/\W+/g, '_').slice(0, 40),
              requisito,
              reglaBases: String(o.reglaBases ?? '').trim(),
              documento: o.documento ? String(o.documento) : undefined,
              puntajeMaximo: Number.isFinite(max) && max > 0 ? max : undefined,
            };
          })
          .filter((x): x is ExigenciaBases => x !== null)
      : [];

  const minimo = Number(crudo?.puntajeTecnicoMinimo);

  // Aunque se le pida que la deje fuera, el modelo cuela la oferta
  // económica entre los factores técnicos: en las Bases va en el mismo
  // capítulo. Se aparta aquí para que la suma técnica siga siendo 100.
  const todos = lista(crudo?.factores);
  const esEconomico = (e: ExigenciaBases) =>
    /(?:oferta|evaluaci[óo]n|precio|propuesta)\s+econ[óo]mic|^econ[óo]mic/i.test(e.requisito);
  const factores = todos.filter((e) => !esEconomico(e));
  const economicoEnLista = todos.find(esEconomico);
  const economicoDeclarado = crudo?.evaluacionEconomica ?? null;
  const numero = (v: unknown) => {
    const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  if (economicoDeclarado) {
    const e = economicoDeclarado as Record<string, unknown>;
    economicoDeclarado.tipo = e.tipo === 'simultanea' || e.tipo === 'posterior' ? e.tipo : undefined;
    economicoDeclarado.coeficienteTecnico = numero(e.coeficienteTecnico);
    economicoDeclarado.coeficienteEconomico = numero(e.coeficienteEconomico);
    economicoDeclarado.puntajeMaximo = numero(e.puntajeMaximo);
  }
  const procedimiento = { ...(crudo?.procedimiento ?? {}) };
  const crudoProc = crudo?.procedimiento as Record<string, unknown> | undefined;
  procedimiento.cuantiaMonto = numero(crudoProc?.cuantiaMonto);
  procedimiento.cuantiaDiseno = numero(crudoProc?.cuantiaDiseno);
  procedimiento.cuantiaObra = numero(crudoProc?.cuantiaObra);

  return {
    procedimiento,
    admision: lista(crudo?.admision),
    calificacion: lista(crudo?.calificacion),
    factores,
    evaluacionEconomica:
      economicoDeclarado ??
      (economicoEnLista
        ? { puntajeMaximo: economicoEnLista.puntajeMaximo, formula: economicoEnLista.reglaBases }
        : null),
    puntajeTecnicoMinimo: Number.isFinite(minimo) ? minimo : null,
    // «Los factores suman un total de 100 puntos» no advierte nada.
    advertencias: (Array.isArray(crudo?.advertencias) ? crudo.advertencias.map(String) : []).filter(
      (a: string) => !/\bsum(?:an?|atoria)\b[^.]{0,120}\b100\b/i.test(a) || /\bno\s+(?:suman?|es|da|alcanza|llega)\b|exced|difer|contradic|supera|en lugar|pero|sin embargo/i.test(a),
    ),
  };
}

/**
 * Los casos del Tribunal que tocan a los requisitos de esta etapa.
 *
 * Se emparejan por id del catálogo cuando coincide y, si no, por
 * parecido del nombre: las Bases llaman "Experiencia del postor en la
 * especialidad" a lo que el documento de César titula igual, pero no
 * siempre con las mismas palabras exactas.
 *
 * Desde el documento 22, y ahora la guía, manda su emparejamiento por patrones
 * (`fichas-de-ofertas.ts`): por parecido, «Certificaciones adicionales del
 * postor» recibía los casos de «Experiencia adicional del postor». Si el
 * requisito es uno de los de la guía sin casos de agosto, no se le dan otros.
 */
export function criteriosParaEtapa(etapa: Etapa, exigencias: ExigenciaBases[]): string {
  const bloques: string[] = [];
  const vistos = new Set<string>();

  const normalizar = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  for (const e of exigencias) {
    const capitulos = capitulosDe(etapa, e);
    if (capitulos.length > 0) {
      for (const id of capitulos) {
        const c = criteriosDe(ID_EN_AGOSTO[id] ?? id);
        if (!c || vistos.has(c.id)) continue;
        vistos.add(c.id);
        bloques.push(`### ${c.titulo}\n\n${textoVigente(c.id, c.texto)}`);
      }
      continue;
    }

    const directo = criteriosDe(e.id);
    let bloque = directo;

    if (!bloque) {
      const objetivo = normalizar(e.requisito);
      const palabras = objetivo.split(' ').filter((p) => p.length > 4);
      let mejor: { c: ReturnType<typeof criteriosDe>; puntos: number } | null = null;
      for (const posible of CANDIDATOS(etapa)) {
        const titulo = normalizar(posible.titulo);
        const puntos = palabras.filter((p) => titulo.includes(p)).length;
        if (puntos > 0 && (!mejor || puntos > mejor.puntos)) mejor = { c: posible, puntos };
      }
      // Se exige más de una palabra larga en común: con una sola,
      // "capacitación del personal clave" casaba con "capacitación al
      // personal de la entidad", que es otro factor y otros criterios.
      if (mejor && mejor.puntos >= 2) bloque = mejor.c;
    }

    if (!bloque || vistos.has(bloque.id)) continue;
    vistos.add(bloque.id);
    bloques.push(`### ${bloque.titulo}\n\n${textoVigente(bloque.id, bloque.texto)}`);
  }

  if (bloques.length === 0) return '';
  return `═══════════════════════════════════════════════════════
CASOS SEMILLA DEL TRIBUNAL SOBRE ESTOS REQUISITOS
═══════════════════════════════════════════════════════
Enseñan qué controversias existen. No son un catálogo cerrado ni un
resultado a copiar.

${bloques.join('\n\n---\n\n')}`;
}

/** Los criterios disponibles de una etapa. */
function CANDIDATOS(etapa: Etapa) {
  // Import diferido para no cargar 450 KB de criterios cuando no hacen
  // falta (por ejemplo, al solo leer las Bases).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { CRITERIOS } = require('./criterios.generado') as typeof import('./criterios.generado');
  return CRITERIOS.filter((c) => c.etapa === etapa);
}

/** Una etapa de un postor. */
export async function evaluarEtapa(args: {
  etapa: Etapa;
  exigencias: ExigenciaBases[];
  textoOferta: string;
  nombrePostor: string;
  textoBases: string;
  /** Quién es el postor y, si es consorcio, sus integrantes (`identificacion.ts`). */
  identificacion?: string;
}): Promise<ResultadoEtapa> {
  const { etapa, exigencias, textoOferta, nombrePostor } = args;

  if (exigencias.length === 0) {
    return {
      etapa,
      fichas: [],
      resultado: 'cumple',
      subsanaciones: [],
      fundamento: 'Las Bases Integradas no establecen requisitos para esta etapa.',
    };
  }

  const matrices = matricesParaEtapa(etapa, exigencias);
  const criterios = criteriosParaEtapa(etapa, exigencias);
  const casosGuia = casosDeLaGuiaParaEtapa(etapa, exigencias);
  const listaRequisitos = exigencias
    .map(
      (e, i) =>
        `${i + 1}. [id: ${e.id}] ${e.requisito}\n   Exige: ${e.reglaBases}` +
        (e.documento ? `\n   Se acredita con: ${e.documento}` : '') +
        (e.puntajeMaximo ? `\n   Puntaje máximo: ${e.puntajeMaximo}` : ''),
    )
    .join('\n\n');

  const peticion = `PROCEDIMIENTO — REQUISITOS DE ESTA ETAPA, tal como los exigen las Bases Integradas:

${listaRequisitos}

${matrices ? `${matrices}\n\n` : ''}${criterios}
${casosGuia}
═══════════════════════════════════════════════════════
OFERTA DEL POSTOR: ${nombrePostor}
═══════════════════════════════════════════════════════
${args.identificacion ? `${args.identificacion}\n\n` : ''}${recortar(textoOferta, TOPE_OFERTA)}

Evalúa la etapa y devuelve el JSON.`;

  type Respuesta = { fichas?: unknown; subsanaciones?: unknown; fundamento?: unknown };

  /**
   * El JSON de una etapa puede venir roto, y eso no puede llevarse por
   * delante el procedimiento entero.
   *
   * Pasó con las Bases del MEF: el modelo cortó el JSON a mitad de una
   * ficha, `parseJsonLoose` lanzó y se perdieron las tres etapas de los
   * tres postores. Ahora se reintenta una vez —recordándole que solo
   * quiere el JSON— y, si vuelve a fallar, esa etapa queda para el
   * comité en lugar de tumbarlo todo. Desde el 30/12/2026 son tres
   * intentos: en las pruebas, una admisión entera acabó en el comité
   * porque los dos primeros vinieron rotos.
   */
  let crudo: Respuesta | null = null;
  let ultimoError = '';
  for (let intento = 1; intento <= 3 && !crudo; intento++) {
    const { text } = await generateText({
      model: chatModel,
      system: PROMPT_POR_ETAPA[etapa],
      prompt:
        intento === 1
          ? peticion
          : `${peticion}

AVISO: tu respuesta anterior no era JSON válido (${ultimoError}). Devuelve
únicamente el objeto JSON, sin markdown, sin comentarios y sin comas
finales. Sé más breve en los textos si hace falta para cerrarlo.`,
      temperature: 0.1,
    });
    try {
      crudo = parseJsonLoose(text) as Respuesta;
    } catch (e) {
      ultimoError = (e as Error).message.slice(0, 120);
      console.error(`[evaluacion] ${nombrePostor} · ${etapa}: JSON ilegible (intento ${intento}): ${ultimoError.replace(/Sample.*/s, '')}`);
    }
  }

  if (!crudo) {
    return {
      etapa,
      fichas: normalizarFichas([], exigencias, etapa),
      resultado: 'revision_humana',
      puntaje: etapa === 'evaluacion' ? 0 : undefined,
      subsanaciones: [],
      fundamento:
        'El análisis automático no devolvió un resultado legible para esta etapa. ' +
        'Los requisitos quedan pendientes de revisión del comité.',
    };
  }

  const fichas = loIlegibleAlComite(normalizarFichas(crudo?.fichas, exigencias, etapa));

  return cerrarEtapa({
    etapa,
    fichas,
    resultado: 'cumple',
    subsanaciones: Array.isArray(crudo?.subsanaciones) ? crudo.subsanaciones.map(String) : [],
    fundamento: String(crudo?.fundamento ?? '').trim(),
  });
}

/**
 * La copia ilegible no sale «subsanable» de plano: hay dos posiciones del
 * Tribunal y decide el comité (César, 30/12/2026). En la prueba con la IA de
 * ese día, dos de tres lecturas eligieron una aunque la regla se lo decía.
 */
export function loIlegibleAlComite(fichas: FichaRequisito[]): FichaRequisito[] {
  const c = CRITERIOS.find((x) => x.id === 'copia_ilegible')!;
  return fichas.map((f) => {
    if (f.resultado !== 'subsanable' || !puntosDelTribunal(f.hallazgo, [c.id]).length) return f;
    const yaLasDice = c.posiciones.every((p) => p.fuentes.some((x) => f.hallazgo.includes(x.replace(/^Resolución N° /, ''))));
    return { ...f, resultado: 'revision_humana', subsanable: false, hallazgo: yaLasDice ? f.hallazgo : `${f.hallazgo.trim()} ${criterioEnTexto(c)} El comité decide cuál aplica y lo motiva.` };
  });
}

/**
 * El resultado, el puntaje, las subsanaciones y el fundamento de una
 * etapa, recalculados desde sus fichas.
 *
 * Se llama al evaluarla y otra vez después del contraste
 * jurisprudencial, que puede cambiar fichas. Y es lo que mantiene la
 * etapa coherente consigo misma. Documento 13 de César (10/10/2026): el
 * fundamento de la admisión de un consorcio decía que la omisión del
 * Anexo N° 1 era subsanable, la ficha decía que no, y la carta de
 * subsanación pedía subsanar la legalización de la promesa a un postor
 * que ya estaba no admitido.
 *   · Si alguna ficha no cumple, la etapa no cumple y no se pide
 *     subsanar nada: quien no sigue en el procedimiento no subsana.
 *   · Si se subsana, se pide solo lo de las fichas subsanables.
 *   · El fundamento de una etapa desfavorable se escribe desde las
 *     fichas, no se toma del modelo, que es donde aparecía la
 *     contradicción.
 */
export function cerrarEtapa(e: ResultadoEtapa): ResultadoEtapa {
  if (e.omitida) return e;
  const fichas = e.fichas;
  const resultado = e.etapa === 'evaluacion' ? 'cumple' : resultadoDeFichas(fichas);
  const puntaje =
    e.etapa === 'evaluacion'
      ? fichas.reduce((s, f) => s + (typeof f.puntaje === 'number' ? f.puntaje : 0), 0)
      : undefined;

  // La oración que dice el defecto, no la primera: el hallazgo suele
  // abrir con «El Consorcio X, integrado por…», y cortando en el primer
  // punto el fundamento quedaba en «integrado por Arabya Contratistas
  // Generales S.A.C.» (CP SER-SM-6-2026). Solo se corta tras un punto
  // precedido de minúsculas, para no partir «S.A.C.» ni «E.I.R.L.».
  const primeraFrase = (t: string) => {
    const limpio = t.replace(/\s+/g, ' ').trim();
    const partes = oraciones(limpio);
    // `\bomit`: sin el borde, «comité» contaba como una omisión.
    const defecto = partes.find((o) =>
      /no (?:cumple|acredita|present|se (?:acredita|advierte|encuentra|consigna|verifica|precisa|identifica)|consta|permite|garantiza|coincide)|\bomit|falta|carece|incumpl|contradic|incongruen|condicionad|sin (?:precisar|acreditar|indicar)/i.test(o),
    );
    return recortarEnOracion(defecto ?? partes[0] ?? limpio, 400);
  };
  const listar = (fs: FichaRequisito[]) =>
    fs.map((f) => `${f.requisito}: ${primeraFrase(f.hallazgo || f.documentoPresentado || '')}`).join(' ');

  let subsanaciones: string[] = [];
  let fundamento = e.fundamento;
  if (resultado === 'no_cumple') {
    const fallan = fichas.filter((f) => f.resultado === 'no_cumple');
    fundamento = `${ETIQUETA_RESULTADO[e.etapa].no_cumple}. ${listar(fallan)}`;
  } else if (resultado === 'subsanable') {
    const observadas = fichas.filter((f) => f.resultado === 'subsanable');
    const clave = (t: string) =>
      new Set((t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z]{5,}/g) ?? []));
    // De lo que propuso el modelo, solo lo que corresponde a una ficha
    // subsanable; si nada corresponde, se arma desde las fichas.
    subsanaciones = (e.subsanaciones ?? []).filter((s) => {
      const p = clave(s);
      return observadas.some((f) => [...clave(`${f.requisito} ${f.hallazgo}`)].filter((w) => p.has(w)).length >= 2);
    });
    if (subsanaciones.length === 0) {
      subsanaciones = observadas.map((f) => `${f.requisito}: ${primeraFrase(f.hallazgo)}`);
    }
    fundamento = `${ETIQUETA_RESULTADO[e.etapa].subsanable}. ${listar(observadas)}`;
  } else if (resultado === 'revision_humana') {
    const dudosas = fichas.filter((f) => f.resultado === 'revision_humana');
    fundamento = `${ETIQUETA_RESULTADO[e.etapa].revision_humana}: ${listar(dudosas)}`;
  }

  return { ...e, resultado, puntaje, subsanaciones, fundamento };
}

/**
 * Los casos de la guía de César (documento del 10/10/2026) que más se
 * parecen a cada requisito de la etapa, para que el modelo conozca las
 * controversias antes de evaluar. El contraste posterior
 * (`jurisprudencia.ts`) los vuelve a mirar ficha por ficha, con la
 * biblioteca.
 */
function casosDeLaGuiaParaEtapa(etapa: Etapa, exigencias: ExigenciaBases[]): string {
  const vistos = new Set<number>();
  const bloques: string[] = [];
  for (const e of exigencias) {
    const ficha = {
      requisito: e.requisito,
      reglaBases: e.reglaBases,
      hallazgo: '',
      documentoPresentado: e.documento ?? '',
    } as FichaRequisito;
    const casos = casosParaFicha(etapa, ficha, 4).filter((c) => !vistos.has(c.caso));
    if (casos.length === 0) continue;
    casos.forEach((c) => vistos.add(c.caso));
    bloques.push(
      `### ${e.requisito}\n` +
        casos
          .map((c) => `· ${c.resolucion}: ${c.cuestionamiento.slice(0, 280)} → ${c.resolvio.slice(0, 420)}`)
          .join('\n'),
    );
  }
  if (bloques.length === 0) return '';
  return `
═══════════════════════════════════════════════════════
CASOS DE LA GUÍA DEL TRIBUNAL (muestra; no son todos los criterios)
═══════════════════════════════════════════════════════
${bloques.join('\n\n')}
`;
}

const RESULTADOS: Resultado[] = ['cumple', 'subsanable', 'no_cumple', 'revision_humana'];

/**
 * Deja las fichas del modelo en la forma que espera el resto.
 *
 * Lo importante que se hace aquí, y por qué:
 *
 *  · Se topa el puntaje al máximo de las Bases. El modelo se pasa a
 *    veces, y un factor que otorga más de lo que las Bases permiten
 *    cambia al ganador.
 *  · Un requisito que el modelo no devolvió NO se da por cumplido: se
 *    marca para revisión humana. Callar un requisito es la forma
 *    silenciosa de aprobarlo.
 */
export function normalizarFichas(
  crudo: unknown,
  exigencias: ExigenciaBases[],
  etapa: Etapa,
): FichaRequisito[] {
  const lista = Array.isArray(crudo) ? crudo : [];
  const porId = new Map<string, FichaRequisito>();

  for (const f of lista) {
    const o = f as Record<string, unknown>;
    const id = String(o.id ?? '').trim();
    const requisito = String(o.requisito ?? '').trim();
    if (!id && !requisito) continue;

    const exigencia = exigencias.find((e) => e.id === id) ??
      exigencias.find((e) => e.requisito.toLowerCase() === requisito.toLowerCase());

    const resultadoCrudo = String(o.resultado ?? '').trim() as Resultado;
    const resultado = RESULTADOS.includes(resultadoCrudo) ? resultadoCrudo : 'revision_humana';

    let puntaje: number | undefined;
    if (etapa === 'evaluacion') {
      const n = Number(o.puntaje);
      const max = exigencia?.puntajeMaximo;
      puntaje = Number.isFinite(n) && n > 0 ? n : 0;
      if (typeof max === 'number' && puntaje > max) puntaje = max;
    }

    const ficha: FichaRequisito = {
      id: exigencia?.id ?? id ?? requisito,
      requisito: requisito || exigencia?.requisito || id,
      reglaBases: String(o.reglaBases ?? exigencia?.reglaBases ?? ''),
      norma: o.norma ? String(o.norma) : undefined,
      documentoPresentado: String(o.documentoPresentado ?? ''),
      evidencia: Array.isArray(o.evidencia)
        ? o.evidencia.map((e) => {
            const x = e as Record<string, unknown>;
            return {
              documento: String(x.documento ?? ''),
              ubicacion: x.ubicacion ? String(x.ubicacion) : undefined,
              cita: String(x.cita ?? ''),
            };
          })
        : [],
      hallazgo: String(o.hallazgo ?? ''),
      naturalezaDefecto: ['formal', 'sustancial', 'ninguno'].includes(String(o.naturalezaDefecto))
        ? (String(o.naturalezaDefecto) as 'formal' | 'sustancial' | 'ninguno')
        : undefined,
      subsanable: typeof o.subsanable === 'boolean' ? o.subsanable : undefined,
      jurisprudencia: Array.isArray(o.jurisprudencia)
        ? o.jurisprudencia.map((j) => {
            const x = j as Record<string, unknown>;
            return {
              resolucion: String(x.resolucion ?? ''),
              criterio: String(x.criterio ?? ''),
              aplicable: String(x.aplicable ?? ''),
            };
          })
        : [],
      conflicto: o.conflicto ? String(o.conflicto) : undefined,
      ...itemsLeidos(o.items),
      resultado,
      confianza: ['alta', 'media', 'baja'].includes(String(o.confianza))
        ? (String(o.confianza) as 'alta' | 'media' | 'baja')
        : 'media',
      puntaje,
      puntajeMaximo: exigencia?.puntajeMaximo,
    };
    porId.set(ficha.id, ficha);
  }

  // Lo que el modelo no contestó no queda aprobado por omisión.
  for (const e of exigencias) {
    if (porId.has(e.id)) continue;
    porId.set(e.id, {
      id: e.id,
      requisito: e.requisito,
      reglaBases: e.reglaBases,
      documentoPresentado: '',
      evidencia: [],
      hallazgo:
        'El análisis no devolvió una ficha para este requisito. No se da por cumplido: requiere revisión del comité.',
      jurisprudencia: [],
      resultado: 'revision_humana',
      confianza: 'baja',
      puntaje: etapa === 'evaluacion' ? 0 : undefined,
      puntajeMaximo: e.puntajeMaximo,
    });
  }

  // En el orden en que las Bases los exigen, que es el del acta.
  return exigencias.map((e) => porId.get(e.id)!).filter(Boolean);
}

/** El detalle por persona, equipo o local; con uno solo no hay nada que separar (César, doc 23). */
function itemsLeidos(crudo: unknown): { items?: ItemDeFicha[] } {
  const items = (Array.isArray(crudo) ? (crudo as Array<Record<string, unknown>>) : []).flatMap((x): ItemDeFicha[] => {
    const item = String(x?.item ?? '').trim();
    if (!item) return [];
    const r = String(x.resultado ?? '') as Resultado;
    return [
      {
        item,
        persona: String(x.persona ?? '').trim() || undefined,
        exigido: String(x.exigido ?? '').trim() || undefined,
        acreditado: String(x.acreditado ?? '').trim() || undefined,
        resultado: RESULTADOS.includes(r) ? r : 'revision_humana',
        observaciones: Array.isArray(x.observaciones) ? x.observaciones.map(String).filter(Boolean) : [],
        documentos: (Array.isArray(x.documentos) ? (x.documentos as Array<Record<string, unknown>>) : []).map((d) => ({
          documento: String(d?.documento ?? ''),
          ubicacion: d?.ubicacion ? String(d.ubicacion) : undefined,
          cita: String(d?.cita ?? ''),
        })),
      },
    ];
  });
  return items.length > 1 ? { items } : {};
}

export interface OfertaEntrada {
  postor: string;
  texto: string;
}

/** Todo el procedimiento: las tres etapas de cada postor y la prelación. */
export async function evaluarProcedimiento(args: {
  textoBases: string;
  ofertas: OfertaEntrada[];
  /** Para no releer las Bases cuando ya se leyeron. */
  bases?: LecturaBases;
  /** Avisa por dónde va, para poder seguirlo desde fuera. */
  progreso?: (paso: string) => void;
}): Promise<{ bases: LecturaBases; postores: ResultadoPostor[] }> {
  const aviso = args.progreso ?? (() => {});

  aviso('Leyendo las Bases Integradas');
  const bases = args.bases ?? (await leerBases(args.textoBases));

  const exigenciasDe: Record<Etapa, ExigenciaBases[]> = {
    admision: bases.admision,
    calificacion: bases.calificacion,
    evaluacion: bases.factores,
  };

  const postores: ResultadoPostor[] = [];

  for (const oferta of args.ofertas) {
    const etapas: ResultadoEtapa[] = [];
    let cortado: { etapa: Etapa; motivo: string } | null = null;

    for (const etapa of ETAPAS) {
      if (cortado) {
        etapas.push({
          etapa,
          omitida: true,
          motivoOmision: cortado.motivo,
          fichas: [],
          resultado: 'no_cumple',
          subsanaciones: [],
          fundamento: cortado.motivo,
        });
        continue;
      }

      aviso(`${oferta.postor} · ${etapa}`);
      const resultado = await evaluarEtapa({
        etapa,
        exigencias: exigenciasDe[etapa],
        textoOferta: oferta.texto,
        nombrePostor: oferta.postor,
        textoBases: args.textoBases,
      });
      etapas.push(resultado);

      if (!avanza(resultado.resultado)) {
        cortado = {
          etapa,
          motivo: `No se evalúa: la oferta no superó la etapa de ${etapa === 'admision' ? 'admisión' : 'calificación'}.`,
        };
      }
    }

    postores.push(cerrarPostor(oferta.postor, etapas));
  }

  ordenarPorPuntaje(postores);
  return { bases, postores };
}

/**
 * Lo que queda de un postor cuando ya se recorrieron sus etapas: el
 * puntaje técnico y dónde se quedó. Lo usa también la ejecución por
 * pasos (`ejecucion.ts`), que evalúa cada etapa en una llamada aparte.
 */
export function cerrarPostor(postor: string, etapas: ResultadoEtapa[]): ResultadoPostor {
  const evaluacion = etapas.find((e) => e.etapa === 'evaluacion' && !e.omitida);
  const ultimaSuperada = [...etapas].reverse().find((e) => !e.omitida);
  const cortada = etapas.find((e) => !e.omitida && !avanza(e.resultado));
  return {
    postor,
    etapas,
    puntajeTecnico: evaluacion?.puntaje,
    resultadoFinal: cortada
      ? `No admitido en ${cortada.etapa}`
      : ultimaSuperada?.resultado === 'subsanable'
        ? 'Sujeto a subsanación'
        : 'Evaluado',
  };
}
