/**
 * Las fuentes de la biblioteca que tratan el tema de la pregunta.
 *
 * POR QUÉ EXISTE
 *
 * César, documento 14 (16/10/2026). Preguntó si en un concurso de
 * servicios —fabricación e instalación de estructuras metálicas— puede
 * acreditarse la experiencia del postor con contratos de ejecución de
 * obras que tienen partidas de estructuras metálicas. La respuesta fue
 * correcta («no es posible»), pero se apoyó en dos documentos: la
 * Resolución N.° 5325-2026-TCP-S6 y el Pronunciamiento N° 359-2026/
 * OECE-DSAT. En la búsqueda avanzada, «servicios similares» + «obras
 * similares» trae 74 documentos que discuten exactamente eso (la
 * Resolución N° 8067-2026-TCP-S3, la 7146-2026-TCP-S3…). Lo que pide:
 * que la consulta por texto muestre el mayor número de fuentes
 * pertinentes que haya en la biblioteca, para un análisis mayor.
 *
 * La búsqueda por parecido no puede dar eso. Trae los quince fragmentos
 * que más se parecen a la pregunta —medido con esa pregunta: 34
 * fragmentos de 17 documentos, de los que la respuesta citó 2, y entre
 * ellos una directiva de homologación de Perú Compras—, y cuántos más
 * se le piden, más se cuela lo que no viene al caso. Lo que el abogado
 * hace a mano es buscar los documentos que contienen las palabras del
 * problema, todas a la vez. Eso es lo que se hace aquí:
 *
 *   1. una llamada corta al modelo rápido saca de la pregunta las dos o
 *      tres expresiones literales con que los documentos nombran el
 *      problema («servicios similares», «obras similares») y, aparte, el
 *      objeto concreto («estructuras metálicas»), que solo ordena;
 *   2. la misma consulta que la búsqueda avanzada (todas las palabras,
 *      migraciones 0072-0074) devuelve los documentos que las contienen;
 *   3. los más pertinentes —los que además nombran el objeto, los que
 *      repiten las expresiones— van al modelo con el fragmento donde se
 *      decide; los demás se listan debajo de la respuesta, con su número
 *      y una línea, en el orden de jerarquía que pidió César: Ley y
 *      Reglamento, bases estándar, resoluciones del Tribunal, Sala
 *      Plena, opiniones y pronunciamientos del OECE.
 *
 * Al modelo no se le da la lista entera: más contexto no es más
 * respuesta (ver la nota de las facetas en la ruta del chat). Se le dan
 * unos pocos documentos más, y la lista completa la ve el usuario.
 */
import { pedidoPorContenido } from '@/lib/ai/pronunciamientos-por-contenido';
import type { SupabaseClient } from '@supabase/supabase-js';
import { generateText } from 'ai';
import { fastModel } from '@/lib/ai/gemini';
import { antesDelVoto, citarLoResuelto, MOTIVO_TEXTUAL, numeroCorto, delQueConcluye, loQueResolvio, posicionSobreLaOmision, type FilaDeResolucion, type LoQueResolvio } from '@/lib/ai/lo-que-resolvio';
import { pideElRequisitoEntero, requisitoDeLaPregunta } from '@/lib/ai/factores-y-requisitos';
import { DECISION } from '@/lib/ai/consulta-de-criterio';
import { bajadaDeResolucion, variantesDeTermino } from '@/lib/busqueda/todas-las-palabras';
import type { ChatSource, NormativeDocType } from '@/lib/supabase/types';

export interface TemaDeLaPregunta {
  /** Expresiones que un documento sobre el problema contiene TODAS. */
  terminos: string[];
  /** El objeto concreto («estructuras metálicas»): no filtra, ordena. */
  objeto: string[];
  /** Pidió casos de un órgano («¿en qué resoluciones…?»): se buscan esos documentos. */
  tipo?: NormativeDocType | null;
  /** Pregunta por un documento que no se presentó o quedó incompleto. */
  porOmision?: boolean;
  /** Otros nombres con que los documentos llaman a la primera expresión. */
  otros?: string[];
  /** Factor o requisito que nombra la pregunta: se busca solo si lo demás no da. */
  requisito?: string;
  /** Las expresiones del modelo, por si el nombre del factor no distingue. */
  alterno?: { terminos: string[]; objeto: string[] };
}

/**
 * «¿En qué resoluciones se analizó…?», «quiero una resolución que…».
 *
 * De nueve preguntas así entre setiembre y diciembre de 2026, seis acabaron en
 * «no aparece»: los pronunciamientos ocupaban las plazas, o las expresiones
 * eran generales y la búsqueda se rendía. Aquí el usuario ya dijo qué quiere:
 * documentos de ese órgano.
 */
const SUSTANTIVO: Array<[NormativeDocType, string]> = [
  ['resolucion_tce', 'resoluci(?:on|ones)(?! (?:directoral|jefatural|ministerial|suprema|de(?:l)? contrato|de casos|de controversias|contractual))'],
  ['pronunciamiento', 'pronunciamientos?'],
  ['opinion', 'opini(?:on|ones)'],
];
const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
export function tipoDeCasosPedido(pregunta: string): NormativeDocType | null {
  // «El pronunciamiento con más observaciones de cada objeto» se cuenta y va
  // por su propia vía (`pronunciamientos-por-contenido.ts`): aquí serían otros.
  if (pedidoPorContenido(pregunta)) return null;
  const t = llano(pregunta);
  // Con un número pide ese documento, no una búsqueda.
  if (/\b(?:resolucion|pronunciamiento|opinion)\s+(?:n[.°ºo]*\s*)?[a-z]?\d/.test(t)) return null;
  for (const [tipo, s] of SUSTANTIVO) {
    const pide = new RegExp(
      `\\b(?:en )?(?:que|cuales?|cual)(?: son| es)?(?: las?| los?)? ${s}\\b|\\b(?:quiero|necesito|dame|dime|busca\\w*|muestra\\w*|muestrame|indi(?:ca|que)\\w*|señal\\w*|senal\\w*|menciona\\w*|extrai\\w*|existen?|hay|cita\\w*)\\b(?: \\S+){0,5}? ${s}\\b`,
    );
    if (pide.test(t)) return tipo;
  }
  if (/\b(?:en que|que|algun|un) (?:proceso|procedimiento|caso|recurso)s?\b.{0,90}\btribunal\b/.test(t) && /\b(?:quiero|dime|digas|indi(?:ca|que)\w*|dame|busca\w*|senal\w*)\b/.test(t)) return 'resolucion_tce';
  return null;
}

/**
 * Figuras que se preguntan por su artículo o su anexo y que los documentos
 * llaman de otra manera: **agrega ahí cada una nueva**.
 *
 * La declaración jurada del numeral 72.3 es la que acompaña a la experiencia
 * que viene de una reorganización societaria, y su número de anexo cambia en
 * cada base estándar (11, 12, 13, 14 o 15): buscar «anexo n° 14» trae otra
 * cosa. El 27/12/2026 el chat dijo que no había ninguna resolución, con la
 * N° 9097-2026-TCP-S3 en la biblioteca.
 */
const FIGURAS: Array<{ si: RegExp; termino: string; otros?: string[]; nota: string }> = [
  {
    si: /declaracion jurada.{0,120}\b72\.3\b|\b72\.3\b.{0,120}declaracion jurada/,
    termino: 'reorganización societaria',
    nota: 'La declaración jurada del numeral 72.3 es la que se presenta cuando la experiencia del postor viene de una reorganización societaria (fusión, escisión) y declara que no procede de una persona jurídica inhabilitada. Su número de anexo cambia según las bases estándar (11, 12, 13, 14 o 15): reconócela por eso y no por el número.',
  },
  {
    si: /(?:declaracion jurada|anexo|formato).{0,80}experiencia y (?:calificaciones|formacion academica) del personal clave/,
    termino: 'experiencia y calificaciones del personal clave',
    otros: ['experiencia y formación académica del personal clave'],
    nota: 'La declaración jurada de experiencia y calificaciones del personal clave es el anexo donde el postor presenta a su personal clave. Su número cambia según las bases estándar (15, 16 o 19) y en algunas se titula «Experiencia y formación académica del personal clave». No es lo mismo que los certificados o constancias que acreditan esa experiencia.',
  },
];
/** Cómo dicen los documentos que algo faltó. */
const OMISION = /omisi[oó]n|omiti[oó]|omitid|no (?:se )?(?:present|adjunt|inclu|acompañ)|falta de (?:presentaci[oó]n|llenado|firma)|ausencia de/gi;
export const figuraDeLaPregunta = (pregunta: string) => FIGURAS.find((f) => f.si.test(llano(pregunta))) ?? null;

/** Lo que el código sabe de la pregunta, sobre lo que propuso el modelo (o sin él, si no respondió). */
export function completarTema(tema: TemaDeLaPregunta | null, pregunta: string): TemaDeLaPregunta | null {
  const tipo = tipoDeCasosPedido(pregunta);
  const figura = figuraDeLaPregunta(pregunta);
  const porOmision = /\bomisi|\bomiti|no (?:se )?(?:present|adjunt)|falta de presentacion/.test(llano(pregunta));
  if (!figura) {
    // Un factor de evaluación por su nombre (`factores-y-requisitos.ts`): el
    // modelo rápido lo convertía en expresiones generales y no salía nada.
    // Los de uso común («plazo de entrega») están en miles de documentos: de
    // esos va el texto de las bases y los casos se buscan como siempre.
    const hallado = requisitoDeLaPregunta(pregunta);
    const requisito = hallado && !hallado.comun ? hallado.termino : null;
    if (!requisito) return tema && { ...tema, tipo, porOmision };
    // «¿En qué resoluciones se evaluó el factor…?» también es por el factor: con
    // las expresiones del modelo rápido, la voz recibía la N° 4530-2025-TCP-S1,
    // que lo menciona y no lo decide (28/12/2026).
    if (!tema || tipo === 'resolucion_tce' || pideElRequisitoEntero(pregunta)) {
      return { terminos: [requisito], objeto: ['factor de evaluación'], tipo, porOmision, requisito, ...(tema ? { alterno: { terminos: tema.terminos, objeto: tema.objeto } } : {}) };
    }
    return { ...tema, tipo, porOmision, requisito };
  }
  // El número de anexo no: cambia en cada base. Y si el modelo no dio nada, lo que pregunta el texto.
  const suyos = (tema?.terminos ?? []).filter((x) => !/^anexo|72\.3|numeral/.test(x) && x !== figura.termino);
  const t = llano(pregunta);
  // «Declaración jurada» solo si hace falta un segundo término: el nombre de la
  // figura ya la distingue, y la N° 9047-2026-TCP-S1 —la falta del anexo del
  // personal clave— no usa esas palabras.
  const segundo = /subsan|omisi|omiti|no present|falta/.test(t) ? 'subsanación' : (suyos.find((x) => !/declaraci[oó]n jurada/.test(x)) ?? 'declaración jurada');
  const terminos = [figura.termino, segundo];
  return { terminos, objeto: tema?.objeto ?? [], tipo, porOmision, otros: figura.otros };
}

const SISTEMA = `Preparas una búsqueda por palabras exactas en una biblioteca de contrataciones públicas peruanas (Ley N° 32069, su Reglamento, bases estándar, resoluciones del Tribunal, acuerdos de Sala Plena, opiniones y pronunciamientos del OECE).

Responde SOLO un JSON, sin markdown:
{"terminos": ["...", "..."], "objeto": ["..."]}

- terminos: 2 o 3 expresiones CORTAS (1 a 3 palabras, minúsculas) que un documento que discute EXACTAMENTE el problema jurídico de la pregunta contendría todas a la vez, escritas como las escriben el Tribunal y el OECE (términos técnicos: "servicios similares", "obras similares", "experiencia del postor", "subsanación", "declaración jurada", "penalidad", "ampliación de plazo"). La primera, la institución jurídica central. Prefiere las de dos o tres palabras que nombran la figura concreta ("obras similares", "anexo n° 3", "carta fianza", "representante legal"). No pongas el objeto concreto de la contratación ni palabras que están en casi cualquier resolución o pronunciamiento ("contrato", "entidad", "procedimiento", "postor", "oferta", "bases", "plazo", "ley", "recurso de apelación", "buena pro", "requisito").
- objeto: 0 a 2 expresiones con el bien, servicio u obra concreto de la pregunta ("estructuras metálicas", "limpieza"), si lo hay.
- Si la pregunta es un saludo, pide un documento por su número o no plantea un problema jurídico, responde {"terminos": [], "objeto": []}.

Ejemplo: "¿se puede subsanar la falta de firma en el anexo de la declaración jurada de la oferta?" → {"terminos": ["subsanación", "firma", "declaración jurada"], "objeto": []}`;

const limpiar = (lista: unknown, tope: number): string[] =>
  (Array.isArray(lista) ? lista : [])
    .map((t) => String(t).trim().toLowerCase().replace(/[«»"]/g, ''))
    // Una expresión de más de tres palabras ya no aparece literal.
    .filter((t) => t.length >= 3 && t.length <= 50 && t.split(/\s+/).length <= 3)
    .slice(0, tope);

/** null si la pregunta no plantea un tema, o si el modelo no respondió a tiempo. */
export async function temaDeLaPregunta(texto: string, tiempoMs = 4000): Promise<TemaDeLaPregunta | null> {
  return completarTema(await temaSegunElModelo(texto, tiempoMs), texto);
}

async function temaSegunElModelo(texto: string, tiempoMs: number): Promise<TemaDeLaPregunta | null> {
  const plano = texto.replace(/\s+/g, ' ').trim();
  if (plano.length < 30 || plano.length > 2000) return null;
  try {
    const { text } = await generateText({
      model: fastModel,
      system: SISTEMA,
      prompt: plano.slice(0, 1500),
      temperature: 0,
      maxTokens: 120,
      abortSignal: AbortSignal.timeout(tiempoMs),
    });
    const crudo = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as {
      terminos?: unknown;
      objeto?: unknown;
    };
    const terminos = limpiar(crudo.terminos, 3);
    // Con una sola expresión no hay intersección: es la búsqueda por
    // frase de siempre, que trae miles de documentos que la mencionan.
    if (terminos.length < 2) return null;
    const objeto = limpiar(crudo.objeto, 2).filter((o) => !terminos.includes(o));
    return { terminos, objeto };
  } catch (e) {
    console.warn('[tema] omitido:', (e as Error).message);
    return null;
  }
}

/**
 * El orden de la lista, el que pidió César el 16/10/2026: «Ley/Reglamento
 * → bases estándar → resoluciones del Tribunal → Sala Plena →
 * opiniones/pronunciamientos OECE». Las directivas y lineamientos, que él
 * no nombró, van con la norma, detrás de las bases.
 */
const JERARQUIA: Record<string, number> = {
  ley: 0,
  reglamento: 0,
  bases_estandar: 1,
  directiva: 2,
  lineamiento: 2,
  resolucion_tce: 3,
  resolucion: 3,
  acuerdo_sala_plena: 4,
  opinion: 5,
  pronunciamiento: 5,
  informe_vicio_nulidad: 5,
  dictamen: 5,
};
export const rangoDelTema = (tipo: string): number => JERARQUIA[tipo] ?? 6;

export interface DocumentoDelTema {
  document_id: string;
  tipo: NormativeDocType;
  numero: string | null;
  titulo: string;
  fecha: string | null;
  /** Una línea: el pasaje donde aparece la expresión, o de qué trata. */
  linea: string | null;
  /** Fragmento del pasaje: el que se abre al pulsar. */
  chunkIndex: number | null;
  /** Fragmentos (hasta 2 por expresión) donde aparecen las expresiones. */
  menciones: number;
  /** Nombra además el objeto concreto de la pregunta. */
  conObjeto: boolean;
  /** Índices de fragmento con alguna expresión: de aquí sale lo que lee el modelo. */
  fragmentos: number[];
}

export interface FuentesDelTema {
  terminos: string[];
  /** El objeto concreto, si lo hay: ordena y ayuda a elegir fragmentos. */
  objeto: string[];
  /** Cuántos documentos de la biblioteca contienen todas las expresiones (del tipo pedido, si pidió uno). */
  total: number;
  documentos: DocumentoDelTema[];
  /** El usuario pidió documentos de este tipo («¿en qué resoluciones…?»). */
  tipoPedido?: NormativeDocType;
  porOmision?: boolean;
  otros?: string[];
  /** Los que solo salieron con el otro nombre: se leen aparte para que no los tapen los demás. */
  conOtroNombre?: string[];
  /** El factor o requisito buscado por su nombre: sus fragmentos tienen que nombrarlo. */
  requisito?: string;
  /** Documentos ya leídos enteros, para no pedirlos otra vez. */
  filas?: Map<string, FilaDeResolucion[]>;
  /** Por resolución, lo que concluyó sobre el punto y su parte resolutiva. */
  resuelto?: Map<string, LoQueResolvio>;
  /**
   * Solo en la consulta por la consecuencia de un defecto: los documentos
   * que lee el modelo, ya elegidos y en orden, y las expresiones con que
   * se eligen sus fragmentos (ver lib/ai/consulta-de-consecuencia.ts).
   */
  lectura?: {
    ids: string[];
    afectado: string[];
    figura: string[];
    elemento: string[];
    porDocumento: number;
  };
}

/** Páginas de la búsqueda: la consulta topa en 50 por llamada. */
const POR_PAGINA = 50;
const PAGINAS = 2;
/**
 * Por encima de esto las expresiones no distinguen un tema: están en
 * cualquier resolución. «servicios similares» + «obras similares» da 74
 * documentos; «recurso de apelación» + «buena pro» + «plazo», 5 587.
 */
const MAX_DOCUMENTOS = 400;
/** Los tipos que mandan en la jerarquía y que, por fecha, podrían quedar fuera de las dos páginas. */
const TIPOS_DE_CABECERA = ['ley', 'bases_estandar', 'acuerdo_sala_plena'];

type Fila = { document_id: string; total: number };

/**
 * Los documentos que contienen todas las expresiones, con su línea.
 *
 * La consulta es la de la búsqueda avanzada, con las mismas variantes
 * (tildes, plural, ceros a la izquierda). Ordena por fecha y topa en 50:
 * se piden dos páginas, y si hay más de cien, también las leyes, bases
 * y acuerdos que las contengan, que son pocos y de los que una lista
 * «por jerarquía» no puede prescindir solo porque son más antiguos.
 */
export async function buscarFuentesDelTema(
  supabase: SupabaseClient,
  tema: TemaDeLaPregunta,
  opciones: { ley?: string | null } = {},
): Promise<FuentesDelTema | null> {
  const f = await buscarPorExpresiones(supabase, tema, opciones);
  if (f || !tema.requisito) return f;
  if (tema.terminos.join() !== tema.requisito) return buscarPorExpresiones(supabase, { ...tema, terminos: [tema.requisito], objeto: ['factor de evaluación'] }, opciones);
  return tema.alterno ? buscarPorExpresiones(supabase, { ...tema, ...tema.alterno }, opciones) : null;
}

async function buscarPorExpresiones(
  supabase: SupabaseClient,
  tema: TemaDeLaPregunta,
  opciones: { ley?: string | null },
): Promise<FuentesDelTema | null> {
  const consulta = async (terminos: string[], desde: number, tipo: string | null = null): Promise<Fila[]> => {
    const { data, error } = await supabase.rpc('buscar_con_todas_las_palabras', {
      p_terminos: terminos.map(variantesDeTermino),
      p_tipo: tipo,
      p_ley: opciones.ley ?? null,
      p_limite: POR_PAGINA,
      p_desde: desde,
    });
    // Un error no es «no hay»: se dice en el registro y la respuesta sale sin la lista.
    if (error) throw new Error(error.message);
    return (data ?? []) as Fila[];
  };

  let terminos = tema.terminos;
  if (tema.tipo) {
    const [suyas, ...conOtroNombre] = await Promise.all([
      casosDelTipo(consulta, terminos, tema.tipo),
      ...(tema.otros ?? []).map((o) => casosDelTipo(consulta, [o, ...terminos.slice(1)], tema.tipo!)),
    ]);
    const aparte: string[] = [];
    if (suyas) {
      const ya = new Set(suyas.filas.map((x) => x.document_id));
      for (const o of conOtroNombre) {
        const nuevas = (o?.filas ?? []).filter((x) => !ya.has(x.document_id));
        for (const x of nuevas) ya.add(x.document_id);
        suyas.filas.push(...nuevas);
        aparte.push(...nuevas.map((x) => x.document_id));
        suyas.total += nuevas.length;
      }
    }
    if (suyas) {
      const cabecera = await Promise.all(['ley', 'bases_estandar'].map((t) => consulta(suyas.terminos, 0, t)));
      const ids = [...new Set([...suyas.filas, ...cabecera.flat()].map((f) => f.document_id))];
      const f = await armarFuentesDelTema(supabase, ids, suyas.terminos, tema.objeto.filter((o) => !suyas.terminos.includes(o)), suyas.total);
      // Con los casos pedidos por su tipo, el factor se perdía y no se miraba si la Sala lo decidió.
      const requisito = tema.requisito && f.terminos.includes(tema.requisito) ? tema.requisito : undefined;
      return { ...f, tipoPedido: tema.tipo, porOmision: tema.porOmision, otros: tema.otros, conOtroNombre: aparte, ...(requisito ? { requisito } : {}) };
    }
  }
  let primera = await consulta(terminos, 0);
  // Tres expresiones a la vez pueden no coincidir en ningún documento:
  // se suelta la última, que es la menos central.
  if (primera.length === 0 && terminos.length > 2) {
    terminos = terminos.slice(0, 2);
    primera = await consulta(terminos, 0);
  }
  if (primera.length === 0) return null;
  let total = Number(primera[0].total);
  // Demasiados: las expresiones no distinguen el tema. Medido el
  // 16/10/2026 con «¿cuál es el plazo para apelar la buena pro?»:
  // «recurso de apelación» + «buena pro» + «plazo» están en 5 587
  // documentos, y los más recientes eran resoluciones que corren
  // traslado «en el plazo de tres días» —ruido para el modelo, que
  // necesita el artículo del Reglamento, y una lista que no ayuda—. Con
  // el objeto concreto como expresión más puede acotarse; si no, nada.
  if (total > MAX_DOCUMENTOS && tema.objeto.length > 0) {
    const conObjeto = await consulta([...terminos, tema.objeto[0]], 0);
    if (conObjeto.length > 0 && Number(conObjeto[0].total) <= MAX_DOCUMENTOS) {
      terminos = [...terminos, tema.objeto[0]];
      primera = conObjeto;
      total = Number(conObjeto[0].total);
    }
  }
  if (total > MAX_DOCUMENTOS) {
    console.log('[tema] demasiado general, sin lista', { terminos, total });
    return null;
  }

  const resto = await Promise.all([
    ...Array.from({ length: PAGINAS - 1 }, (_x, i) =>
      total > POR_PAGINA * (i + 1) ? consulta(terminos, POR_PAGINA * (i + 1)) : Promise.resolve([] as Fila[]),
    ),
    ...(total > POR_PAGINA * PAGINAS ? TIPOS_DE_CABECERA.map((t) => consulta(terminos, 0, t)) : []),
  ]);
  const ids = Array.from(new Set([...primera, ...resto.flat()].map((f) => f.document_id)));
  // Si el objeto pasó a filtrar (arriba), ya va entre los términos.
  const f = await armarFuentesDelTema(supabase, ids, terminos, tema.objeto.filter((o) => !terminos.includes(o)), total);
  return tema.requisito && terminos.includes(tema.requisito) ? { ...f, requisito: tema.requisito } : f;
}

/**
 * Los documentos del tipo pedido. A diferencia de la búsqueda general, muchos
 * no la invalidan: pidió resoluciones, y de las más recientes se eligen luego
 * las que tratan el punto en un mismo fragmento (`casosParaElModelo`).
 */
async function casosDelTipo(
  consulta: (terminos: string[], desde: number, tipo: string | null) => Promise<Fila[]>,
  todos: string[],
  tipo: NormativeDocType,
): Promise<{ filas: Fila[]; terminos: string[]; total: number } | null> {
  for (const terminos of todos.length > 2 ? [todos, todos.slice(0, 2)] : [todos]) {
    const filas = await consulta(terminos, 0, tipo);
    if (!filas.length) continue;
    const total = Number(filas[0].total);
    return { filas: total > POR_PAGINA ? [...filas, ...(await consulta(terminos, POR_PAGINA, tipo))] : filas, terminos, total };
  }
  return null;
}

/**
 * La lista, ya con los documentos elegidos: su ficha, la línea del pasaje
 * donde aparece cada expresión y los fragmentos que las contienen. La usa
 * también la consulta por la consecuencia de un defecto de la oferta
 * (lib/ai/consulta-de-consecuencia.ts), que elige los documentos de otra
 * manera.
 */
export async function armarFuentesDelTema(
  supabase: SupabaseClient,
  ids: string[],
  terminos: string[],
  objeto: string[],
  total: number,
): Promise<FuentesDelTema> {
  // Los pasajes: uno por expresión y documento basta para la línea y para
  // saber dónde se decide; el objeto va detrás, como una expresión más.
  const expresiones = [...terminos, ...objeto];
  const [{ data: docs, error: eDocs }, { data: frags, error: eFrags }, { data: primeros }] = await Promise.all([
    supabase
      .from('normative_documents')
      .select('id, type, number, title, date, summary, ai_summary, oculto')
      .in('id', ids),
    supabase.rpc('fragmentos_con_palabras', {
      p_documentos: ids,
      p_terminos: expresiones.map(variantesDeTermino),
      p_por_termino: 2,
    }),
    supabase.from('normative_chunks').select('document_id, content').in('document_id', ids).eq('chunk_index', 0),
  ]);
  if (eDocs) throw new Error(eDocs.message);
  // Sin pasajes la lista sigue valiendo: cada documento con su bajada.
  if (eFrags) console.error('[tema] fragmentos_con_palabras:', eFrags.message);

  const pasajes = new Map<string, Array<{ termino: number; chunk: number; texto: string }>>();
  for (const f of (frags ?? []) as Array<{ document_id: string; termino: number; chunk_index: number; fragmento: string }>) {
    const lista = pasajes.get(f.document_id) ?? [];
    lista.push({ termino: f.termino - 1, chunk: f.chunk_index, texto: f.fragmento.replace(/\s+/g, ' ').trim() });
    pasajes.set(f.document_id, lista);
  }
  const inicio = new Map(
    ((primeros ?? []) as Array<{ document_id: string; content: string }>).map((c) => [c.document_id, c.content]),
  );

  const documentos: DocumentoDelTema[] = [];
  for (const d of (docs ?? []) as Array<{
    id: string;
    type: NormativeDocType;
    number: string | null;
    title: string;
    date: string | null;
    summary: string | null;
    ai_summary: { de_que_trata?: string } | null;
    oculto: boolean | null;
  }>) {
    // Lo derogado, vencido o retirado no se ofrece (lib/normativa/ocultos).
    // Los criterios validados son la colección interna de A-LexIA, no un
    // documento de la biblioteca que el usuario pueda abrir y citar.
    if (d.oculto || d.type === ('criterio_validado' as NormativeDocType)) continue;
    const suyos = pasajes.get(d.id) ?? [];
    const delTema = suyos.filter((p) => p.termino < terminos.length);
    // La línea sale del pasaje de la expresión más específica (la última):
    // «servicios similares» está en cualquier bases; «obras similares»
    // en el contexto es lo que dice el documento sobre la pregunta.
    const pasaje = [...delTema].sort((a, b) => b.termino - a.termino || a.chunk - b.chunk)[0] ?? null;
    const bajada =
      d.type === 'resolucion_tce' && inicio.get(d.id)
        ? bajadaDeResolucion(inicio.get(d.id)!)
        : d.ai_summary?.de_que_trata ?? d.summary ?? null;
    documentos.push({
      document_id: d.id,
      tipo: d.type,
      numero: d.number,
      titulo: d.title,
      fecha: d.date,
      linea: pasaje ? recortar(pasaje.texto, 260) : bajada ? recortar(bajada, 260) : null,
      chunkIndex: pasaje?.chunk ?? null,
      menciones: delTema.length,
      conObjeto: suyos.some((p) => p.termino >= terminos.length),
      fragmentos: Array.from(new Set(suyos.map((p) => p.chunk))).sort((a, b) => a - b),
    });
  }

  documentos.sort(
    (a, b) => rangoDelTema(a.tipo) - rangoDelTema(b.tipo) || String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')),
  );
  return { terminos, objeto, total, documentos };
}

function recortar(texto: string, largo: number): string {
  // El pasaje empieza a media frase y arrastra la paginación del PDF.
  let t = texto.replace(/\bP[áa]gina\s+\d+\s+de\s+\d+\b/gi, ' ').replace(/\s+/g, ' ').trim();
  if (/^[\p{Ll},;:.)”"]/u.test(t)) t = `…${t.replace(/^[,;:.)”"\s]+/, '')}`;
  if (t.length <= largo) return t;
  const corte = t.lastIndexOf(' ', largo);
  return `${t.slice(0, corte > largo * 0.6 ? corte : largo)}…`;
}

/**
 * Los que lee el modelo: pocos y los mejores.
 *
 * Primero los que nombran además el objeto de la pregunta —la resolución
 * sobre estructuras metálicas antes que la de un servicio de vigilancia—,
 * después los que repiten las expresiones, y a igualdad lo más reciente.
 * Con un mínimo de cada lado: al menos un pronunciamiento u opinión del
 * OECE y al menos una resolución del Tribunal, si los hay, porque los dos
 * órganos no siempre dicen lo mismo y la respuesta tiene que poder
 * decirlo (regla 11 del prompt).
 */
export function elegirParaElModelo(documentos: DocumentoDelTema[], tope: number, excluir: Set<string>): DocumentoDelTema[] {
  const candidatos = documentos
    .filter((d) => !excluir.has(d.document_id) && d.fragmentos.length > 0)
    .sort(
      (a, b) =>
        Number(b.conObjeto) - Number(a.conObjeto) ||
        b.menciones - a.menciones ||
        String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')),
    );
  const elegidos: DocumentoDelTema[] = [];
  const asegurar = (pred: (d: DocumentoDelTema) => boolean) => {
    const d = candidatos.find((c) => pred(c) && !elegidos.includes(c));
    if (d && elegidos.length < tope) elegidos.push(d);
  };
  asegurar((d) => d.tipo === 'ley' || d.tipo === 'bases_estandar');
  asegurar((d) => d.tipo === 'resolucion_tce');
  asegurar((d) => d.tipo === 'pronunciamiento' || d.tipo === 'opinion');
  for (const c of candidatos) {
    if (elegidos.length >= tope) break;
    if (!elegidos.includes(c)) elegidos.push(c);
  }
  return elegidos;
}

/** De cuántos candidatos se lee el texto para elegir los casos pedidos. */
const CASOS_A_LEER = 40;

/**
 * Los casos del tipo pedido, elegidos por su texto: primero los que juntan más
 * expresiones de la pregunta en un mismo fragmento con señales de decisión.
 * Que las palabras estén en algún lugar de una resolución de cien páginas no
 * dice que la trate.
 */
export async function casosParaElModelo(supabase: SupabaseClient, f: FuentesDelTema, tope: number) {
  const aparte = new Set(f.conOtroNombre ?? []);
  const ordenados = f.documentos
    .filter((d) => d.tipo === f.tipoPedido && d.fragmentos.length > 0)
    .sort((a, b) => Number(b.conObjeto) - Number(a.conObjeto) || b.menciones - a.menciones || String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')));
  const delTipo = [...ordenados.filter((d) => !aparte.has(d.document_id)).slice(0, CASOS_A_LEER), ...ordenados.filter((d) => aparte.has(d.document_id)).slice(0, 20)];
  // Si preguntan por una omisión, vale más el párrafo que la dice junto al documento omitido.
  const nombres = variantesDeTermino(f.terminos[0] ?? '').split('|').map(normalizar).filter(Boolean);
  const cerca = (contenido: string) => {
    if (!f.porOmision) return 0;
    return [...contenido.matchAll(OMISION)].some((m) => {
      const alrededor = normalizar(contenido.slice(Math.max(0, m.index - 250), m.index + 250));
      return nombres.some((n) => alrededor.includes(n));
    })
      ? 8
      : 0;
  };
  // De veinte en veinte: la base es pequeña.
  const piezas: Awaited<ReturnType<typeof fragmentosParaElModelo>> = [];
  const filas = new Map<string, FilaDeResolucion[]>();
  for (let i = 0; i < delTipo.length; i += 20) piezas.push(...(await fragmentosParaElModelo(supabase, delTipo.slice(i, i + 20), [...f.terminos, ...(f.otros ?? []), ...f.objeto], 2, cerca, filas)));
  const mejor = new Map<string, number>();
  for (const p of piezas) mejor.set(p.document_id, Math.max(mejor.get(p.document_id) ?? 0, p.puntos));
  if (f.tipoPedido !== 'resolucion_tce') {
    const elegidos = [...mejor.entries()].sort((a, b) => b[1] - a[1]).slice(0, tope).map(([id]) => id);
    return elegidos.flatMap((id) => piezas.filter((p) => p.document_id === id));
  }
  // En las resoluciones mandan las que deciden el punto, y se leen por donde lo
  // deciden: los antecedentes traen lo que alegó cada parte.
  const resuelto = new Map([...mejor.keys()].map((id) => [id, loQueResolvio(filas.get(id) ?? [], [f.requisito ?? f.terminos[0], ...(f.otros ?? [])], !!f.requisito, f.requisito ? f.terminos : undefined)]));
  const porPuntos = [...mejor.entries()]
    // La que solo lo menciona no es un caso sobre el factor.
    .filter(([id]) => !f.requisito || resuelto.get(id)!.trata)
    .map(([id, puntos]) => ({ id, puntos: puntos + (resuelto.get(id)!.frases.length && !resuelto.get(id)!.porCierre ? 15 + 2 * resuelto.get(id)!.puntos : 0) + (f.porOmision && posicionSobreLaOmision(resuelto.get(id)!) ? 12 : 0) }))
    .sort((a, b) => b.puntos - a.puntos)
    .map((x) => x.id);
  const elegidos = porPuntos.slice(0, tope);
  // Las dos posiciones, si las hay: con ocho que admiten subsanar parecía que
  // ninguna sala opinaba lo contrario, y la N° 8337-2026-TCP-S4 lo hace.
  if (f.porOmision && tope >= 4) {
    for (const posicion of ['no_salva', 'salva'] as const) {
      const suyas = porPuntos.filter((id) => posicionSobreLaOmision(resuelto.get(id)!) === posicion);
      for (const id of suyas.slice(0, 2)) {
        if (elegidos.includes(id)) continue;
        // Cede el último que no tomó posición o que repite la otra.
        const cede = [...elegidos].reverse().find((x) => posicionSobreLaOmision(resuelto.get(x)!) !== posicion);
        if (cede) elegidos.splice(elegidos.indexOf(cede), 1, id);
      }
    }
  }
  f.resuelto = new Map(elegidos.map((id) => [id, resuelto.get(id)!]));
  return elegidos.flatMap((id) => {
    const r = resuelto.get(id)!;
    const suyas = piezas.filter((p) => p.document_id === id);
    const ids = new Set([...r.ids, ...(r.frases.length ? [] : suyas.map((p) => p.id))]);
    return (filas.get(id) ?? []).filter((x) => ids.has(x.id)).map((x) => ({ id: x.id, document_id: id, content: x.content, doc: suyas[0].doc, puntos: mejor.get(id)! }));
  });
}

/** La frase con el motivo de cada resolución leída, por su número. */
export function motivosDelTema(f: FuentesDelTema): Map<string, string> {
  const salida = new Map<string, string>();
  for (const d of f.documentos) {
    const n = d.tipo === 'resolucion_tce' ? numeroCorto(d.numero ?? '') : null;
    const m = f.resuelto?.get(d.document_id)?.motivo;
    if (n && m) salida.set(n, m.texto);
  }
  return salida;
}

/**
 * Lo resuelto por las demás resoluciones que ya estaban entre las fuentes: el
 * modelo también las nombra, y con solo el alegato las contaría al revés.
 */
export async function completarLoResuelto(supabase: SupabaseClient, f: FuentesDelTema, leidos: DocumentoDelTema[]): Promise<void> {
  if (f.tipoPedido !== 'resolucion_tce' && !f.requisito) return;
  const faltan = leidos.filter((d) => d.tipo === 'resolucion_tce' && !f.resuelto?.has(d.document_id)).slice(0, f.requisito ? 14 : 8);
  if (!faltan.length) return;
  const filas = f.filas ?? new Map<string, FilaDeResolucion[]>();
  await fragmentosParaElModelo(supabase, faltan.filter((d) => !filas.has(d.document_id)), f.terminos, 1, undefined, filas);
  f.resuelto = new Map([...(f.resuelto ?? []), ...faltan.map((d) => [d.document_id, loQueResolvio(filas.get(d.document_id) ?? [], [f.requisito ?? f.terminos[0], ...(f.otros ?? [])], !!f.requisito, f.terminos)] as const)]);
}

/** Fuera las resoluciones que solo recogen el alegato sobre el factor: gastan sitio y confunden. */
export function soloLasQueDeciden<T extends { id: string; content: string; document_id: string; doc: DocumentoDelTema }>(f: FuentesDelTema, piezas: T[]): T[] {
  if (!f.requisito || !f.filas) return piezas;
  let salida = piezas;
  for (const d of new Map(piezas.map((p) => [p.document_id, p.doc])).values()) {
    const filas = d.tipo === 'resolucion_tce' ? f.filas.get(d.document_id) : undefined;
    if (!filas) continue;
    const r = loQueResolvio(filas, [f.requisito], true, f.terminos);
    if (!r.trata) salida = salida.filter((p) => p.document_id !== d.document_id);
    // Con el alegato y sin la conclusión, el modelo lo cuenta como lo resuelto.
    const mejor = delQueConcluye(r, filas);
    const suyas = salida.filter((p) => p.document_id === d.document_id);
    if (mejor && suyas.length && !suyas.some((p) => p.id === mejor.id)) {
      const ultima = suyas.at(-1)!;
      salida = salida.map((p) => (p === ultima ? { ...p, id: mejor.id, content: mejor.content } : p));
    }
  }
  return salida;
}

/**
 * Cuando se busca un factor, va antes el fragmento que lo nombra que el que
 * solo decide algo: de dieciséis sobre la entrevista, ocho no la mencionaban.
 */
export function siNombraElRequisito(f: FuentesDelTema): (contenido: string) => number {
  if (!f.requisito) return () => 0;
  const formas = variantesDeTermino(f.requisito).split('|').map(normalizar).filter(Boolean);
  return (contenido) => {
    const plano = normalizar(contenido);
    return formas.some((v) => plano.includes(v)) ? 20 : 0;
  };
}

/**
 * El texto entero de los fragmentos que leerá el modelo: hasta dos por
 * documento, los que ANALIZAN el punto.
 *
 * Los pasajes de la búsqueda son las primeras apariciones de cada
 * expresión, y en una resolución las primeras están en los antecedentes:
 * lo que alegó el impugnante. Probado el 16/10/2026 con la pregunta de
 * César: de la Resolución N° 7146-2026-TCP-S3 —un contrato de ejecución
 * de obra presentado como experiencia en un servicio, justo el caso— al
 * modelo le llegaban los dos fragmentos del recurso y no el del análisis
 * del Colegiado, y no la citó. Por eso se lee el documento entero (una
 * consulta por documento, por su id: nunca un barrido de normative_chunks)
 * y se eligen los fragmentos que tienen más expresiones del tema y más
 * señales de decisión («este Colegiado», «corresponde», «no acoger»), con
 * preferencia por los de más adelante.
 */
export async function fragmentosParaElModelo(
  supabase: SupabaseClient,
  elegidos: DocumentoDelTema[],
  expresiones: string[],
  porDocumento = 2,
  extra: (contenido: string) => number = () => 0,
  /** Deja aquí los documentos enteros que leyó, para no pedirlos dos veces. */
  leidas?: Map<string, FilaDeResolucion[]>,
): Promise<Array<{ id: string; document_id: string; content: string; doc: DocumentoDelTema; puntos: number }>> {
  if (elegidos.length === 0) return [];
  const formas = expresiones.map((e) => variantesDeTermino(e).split('|').map(normalizar));
  const porDoc = await Promise.all(
    elegidos.map(async (d) => {
      const { data, error } = await supabase
        .from('normative_chunks')
        .select('id, chunk_index, content')
        .eq('document_id', d.document_id)
        .order('chunk_index', { ascending: true })
        .limit(200);
      if (error) throw new Error(error.message);
      return { d, filas: (data ?? []) as Array<{ id: string; chunk_index: number; content: string }> };
    }),
  );
  const salida: Array<{ id: string; document_id: string; content: string; doc: DocumentoDelTema; puntos: number }> = [];
  for (const { d, filas } of porDoc) {
    leidas?.set(d.document_id, filas);
    // El voto de un vocal no es lo que resolvió la Sala.
    const puntuados = (d.tipo === 'resolucion_tce' ? antesDelVoto(filas) : filas)
      .map((f) => {
        const plano = normalizar(f.content);
        const presentes = formas.filter((vs) => vs.some((v) => v && plano.includes(v))).length;
        const decisiones = (f.content.match(DECISION) ?? []).length;
        return { f, presentes, puntos: presentes * 3 + Math.min(decisiones, 6) * 2 + (presentes ? extra(f.content) : 0) };
      })
      .filter((x) => x.presentes > 0)
      .sort((a, b) => b.puntos - a.puntos || b.f.chunk_index - a.f.chunk_index)
      .slice(0, porDocumento)
      // En el orden del documento: planteamiento antes que decisión.
      .sort((a, b) => a.f.chunk_index - b.f.chunk_index);
    for (const { f, puntos } of puntuados) salida.push({ id: f.id, document_id: d.document_id, content: f.content, doc: d, puntos });
  }
  return salida;
}

const normalizar = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');

/**
 * La lista que ve el usuario debajo de la respuesta, como fuentes
 * marcadas `relacionada`: van DETRÁS de las que leyó el modelo, así que
 * no mueven la numeración [N], y se guardan con el mensaje como las
 * demás. El primer elemento lleva además las expresiones y el total,
 * para el enlace a la búsqueda avanzada.
 */
export function comoFuentesRelacionadas(f: FuentesDelTema, yaCitados: Set<string>, tope = 120): ChatSource[] {
  const lista = f.documentos.filter((d) => !yaCitados.has(d.document_id)).slice(0, tope);
  return lista.map((d, i) => ({
    // Sin fragmento propio a la vista: el «chunk» es el documento y su
    // pasaje, que es lo que muestra el cajón lateral al pulsar.
    chunk_id: `tema:${d.document_id}`,
    doc_id: d.document_id,
    doc_title: d.titulo,
    doc_type: d.tipo,
    doc_number: d.numero,
    snippet: (d.linea ?? '').replace(/[⟦⟧]/g, ''),
    relacionada: {
      fecha: d.fecha,
      linea: d.linea,
      ...(i === 0 ? { terminos: f.terminos, total: f.total } : {}),
    },
  }));
}

/**
 * Lo que se le dice al modelo de la lista.
 *
 * Con solo «úsalos», el modelo rápido seguía apoyándose en uno o dos
 * documentos: probado el 16/10/2026 con la pregunta de César, recibió
 * fragmentos de ocho resoluciones y pronunciamientos del tema y citó uno
 * más que antes. Por eso una sección propia, con un punto por documento,
 * y la lista de sus números [N] para que no tenga que buscarlos. Con la
 * consulta de criterio activa no se pide: esa ya tiene su sección de
 * posiciones, que hace lo mismo.
 */
export function bloqueDelTema(
  f: FuentesDelTema,
  leidos: DocumentoDelTema[],
  posiciones: Map<string, number[]>,
  conSeccion: boolean,
): string {
  const expresiones = f.terminos.map((t) => `«${t}»`).join(' y ');
  const nombres = leidos
    .map((d) => {
      const n = (posiciones.get(d.document_id) ?? []).slice(0, 3).map((x) => `[${x}]`).join(' ');
      return `  - ${d.numero && /\d/.test(d.numero) ? d.numero : d.titulo}${d.fecha ? ` (${d.fecha})` : ''}${n ? ` — fuentes ${n}` : ''}${f.resuelto?.has(d.document_id) ? citarLoResuelto(f.resuelto.get(d.document_id)!) : ''}`;
    })
    .join('\n');
  const deCada = (p: 'salva' | 'no_salva') =>
    f.porOmision ? leidos.filter((d) => f.resuelto?.has(d.document_id) && posicionSobreLaOmision(f.resuelto.get(d.document_id)!) === p).map((d) => d.numero ?? d.titulo) : [];
  const [salvan, noSalvan] = [deCada('salva'), deCada('no_salva')];
  const dosPosiciones =
    salvan.length && noSalvan.length
      ? `\n\nEL TRIBUNAL NO ES UNIFORME EN ESTE PUNTO. Según sus propias frases: la omisión NO se salva (no cabe subsanarla o deja sin cumplir el requisito) en ${noSalvan.join(', ')}; la omisión se puede subsanar, no era exigible o no basta para descalificar en ${salvan.join(', ')}. Dilo en la primera línea de la respuesta, agrupa los casos en esas dos posiciones con sus razones y repítelo en la conclusión. No recomiendes una como si fuera la única.`
      : '';
  const seccion = conSeccion
    ? `

ESTRUCTURA: además de las secciones habituales, antes de la conclusión escribe:

## Qué han resuelto el Tribunal y el OECE
Lee uno por uno los fragmentos de CADA documento de la lista de arriba y escribe un punto por cada uno que diga algo sobre el problema de la pregunta, aunque no sea idéntico al caso (otro objeto, otra etapa, una regla vecina como la de las partidas o componentes): el usuario pidió ver todo lo que la biblioteca tiene sobre el punto, no el documento que más se parece. Cada punto: **su número completo** (y fecha), qué se discutía en ese caso y qué se decidió y por qué, en una o dos oraciones, con su cita [N]. Agrupa los puntos por el criterio que aplican, cada grupo como ### con una frase que lo diga; si alguno resuelve en sentido contrario, va en su propio grupo. Clasifica por lo que se RESOLVIÓ o se CONCLUYÓ, no por lo que alegó una parte. Solo se omite el que únicamente nombra las expresiones de paso.`
    : '';
  const comoSeCuenta =
    f.requisito && f.resuelto?.size
      ? '\n\nDebajo de cada resolución tienes, copiado de su texto, lo que concluyó el Tribunal y su parte resolutiva: cuenta cada caso SEGÚN ESAS FRASES y no según lo que alegó una parte. Un recurso infundado contra el puntaje de otro postor confirma ese puntaje. Si de una no hay conclusión sobre este punto, no le atribuyas ninguna.' + MOTIVO_TEXTUAL
      : '';
  const pedido = f.tipoPedido
    ? `

EL USUARIO PIDE ${NOMBRE_DEL_TIPO[f.tipoPedido] ?? 'DOCUMENTOS'}. Empieza por ellas: lee los fragmentos de cada una de la lista y nombra las que tratan el punto, con su número completo, qué se discutía y qué se decidió. Distingue lo que alegó una parte de lo que resolvió el órgano: si el fragmento solo trae el alegato, dilo así. Si ninguna trata el caso exacto, di cuáles son las más cercanas y en qué se diferencian. No digas que «no aparece ninguna» si alguna de la lista lo trata, ni mandes al usuario a buscarlas a otro portal.${f.resuelto?.size ? ' Debajo de cada resolución tienes, copiado de su texto, lo que concluyó el Tribunal y su parte resolutiva: cuenta cada caso SEGÚN ESAS FRASES y no según los antecedentes. Si revoca una descalificación, no digas que la ratificó; la parte resolutiva resuelve todo el recurso, así que lo que decidió sobre este punto es lo que dice la conclusión.' + (f.requisito ? '' : MOTIVO_TEXTUAL) : ''}`
    : '';
  return `

═══════════════════════════════════════════════════════
OTRAS FUENTES DE LA BIBLIOTECA SOBRE ESTE TEMA
═══════════════════════════════════════════════════════
La biblioteca tiene ${f.total} documentos que contienen ${expresiones}. Entre tus fuentes van fragmentos de ${leidos.length} de ellos:
${nombres}

Úsalos: cuando varias resoluciones o pronunciamientos sostienen lo mismo, nómbralos juntos, cada uno con su cita —«así lo resolvieron la Resolución N.° … [4], la N.° … [7] y el Pronunciamiento N.° … [9]»—, en lugar de apoyarte en uno solo, y si alguno resuelve distinto, dilo. Cada cita en su propio corchete: [4] [7], no [4, 7]. Solo con los que tengas en los fragmentos: el usuario verá debajo de tu respuesta la lista completa de los ${f.total} documentos, así que no enumeres de memoria los que no tienes delante ni digas que «hay muchos más».${pedido}${comoSeCuenta}${dosPosiciones}${seccion}`;
}

const NOMBRE_DEL_TIPO: Partial<Record<NormativeDocType, string>> = {
  resolucion_tce: 'RESOLUCIONES DEL TRIBUNAL',
  pronunciamiento: 'PRONUNCIAMIENTOS DEL OECE',
  opinion: 'OPINIONES DEL OECE',
};

/** Qué es la figura que se preguntó por su artículo o su anexo. */
export function avisoDeFigura(pregunta: string): string {
  const f = figuraDeLaPregunta(pregunta);
  return f ? `\n\nDE QUÉ DOCUMENTO SE TRATA: ${f.nota}` : '';
}
