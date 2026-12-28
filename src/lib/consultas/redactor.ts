/**
 * Redacción de una consulta, una observación o su absolución.
 *
 * El modelo devuelve **la estructura**, no un texto corrido: cada tramo
 * con su rótulo y cada norma en su viñeta. Así el documento sale con la
 * forma del modelo de César y no como un párrafo largo que luego hay que
 * intentar partir.
 *
 * El sustento normativo sale de la biblioteca antes de redactar, igual
 * que en el requerimiento, para que las normas citadas existan de
 * verdad. Lo que no venga respaldado no se cita.
 */
import { generateText } from 'ai';
import { generatorModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { sustentoNormativo } from '@/lib/generadores/sustento';
import { auditarCitas, type Aviso } from '@/lib/normativa/citas';
import { bloqueDeCriterios } from '@/lib/normativa/criterios-resueltos';
import { precedentesParaTexto } from '@/lib/evaluacion/requerimiento/contrastar';
import { NOMBRE_DE_FUENTE, type TipoDeFuente } from '@/lib/evaluacion/bases/fuentes';
import { createClient } from '@/lib/supabase/server';
import { conApartados, sinNormaVacia } from '@/lib/consultas/apartados';
import {
  cifrasSinRespaldo,
  terminoDeAclaracion,
  TERMINOS_DE_ACLARACION,
  TEXTO_DECISION,
  TRAMOS_DE_CONSULTA,
  TRAMOS_DE_OBSERVACION,
  type Absolucion,
  type Decision,
  type Formulacion,
  type PrecisionDeLaEntidad,
  type TipoFormulacion,
  type Tramo,
  type Ubicacion,
} from '@/lib/consultas/tipos';

const REGLAS_COMUNES = `
REGLAS QUE NO SE NEGOCIAN

1. Escribe en español del Perú, en tercera persona y registro formal de
   escrito administrativo. Nada de «nosotros», nada de tuteo.
2. Cita solo normas que aparezcan en el SUSTENTO. Si una norma no está
   ahí, no la menciones: es preferible un escrito más corto que uno con
   una cita inventada.
3. Los artículos se citan completos, con su número y su norma, así:
   «artículo <N> de la Ley N° 32069», «numeral <N.N> del Reglamento
   aprobado por Decreto Supremo N° 009-2025-EF». El número lo pones tú a
   partir del SUSTENTO; los ejemplos de esta regla son la FORMA de citar,
   nunca un artículo que debas citar.
3 bis. El régimen vigente es la Ley N° 32069, Ley General de Contrataciones
   Públicas, y su Reglamento, el Decreto Supremo N° 009-2025-EF. La Ley
   N° 30225 y su TUO están DEROGADOS, y el OSCE fue sustituido por el
   OECE. En el sustento verás resoluciones antiguas que citan el régimen
   viejo porque resuelven casos de entonces: no lo copies. Un escrito de
   hoy no dice «Ley de Contrataciones del Estado».
3 ter. De una resolución, un pronunciamiento o una opinión cuenta lo que
   decidió el Tribunal o el OECE, con su sentido. Lo que alegó un
   participante, un postor o la Entidad no es su criterio: no se lo
   atribuyas.
4. Nunca inventes folios, numerales ni denominaciones del procedimiento:
   usa exactamente los que se te dan.
5. Cada párrafo es un párrafo: frases completas, sin viñetas dentro del
   texto salvo donde el formato las pide.
6. Devuelve ÚNICAMENTE el JSON pedido, sin vallas de código ni
   explicaciones.
`.trim();

/** El esqueleto que se le pide al modelo para una formulación. */
const FORMA_FORMULACION = `
{
  "cuerpo": [
    { "rotulo": "<rótulo exacto>", "parrafos": ["…"], "vinetas": [{ "titulo": "…", "texto": "…" }] }
  ],
  "normaVulnerada": "<artículo y norma, o cadena vacía si es consulta>"
}
`.trim();

const FORMA_ABSOLUCION = `
{
  "decision": "acoge" | "acoge_parcialmente" | "no_acoge" | "aclara",
  "fundamentos": [
    { "rotulo": "<nombre del fundamento>", "parrafos": ["…"] }
  ],
  "conclusion": "En consecuencia, …",
  "precisionEnBases": "<qué se incorpora a las bases integradas, o cadena vacía si no se acoge>",
  "termino": "<solo si decision es \"aclara\": ${TERMINOS_DE_ACLARACION.join(' | ')}>",
  "porDefinir": ["<pregunta a la entidad>"]
}
`.trim();

function limpiarTramos(bruto: unknown): Tramo[] {
  if (!Array.isArray(bruto)) return [];
  return bruto
    .map((t) => {
      const o = (t ?? {}) as Record<string, unknown>;
      return {
        rotulo: typeof o.rotulo === 'string' && o.rotulo.trim() ? o.rotulo.trim() : null,
        parrafos: Array.isArray(o.parrafos)
          ? o.parrafos.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          : [],
        vinetas: Array.isArray(o.vinetas)
          ? (o.vinetas as Array<Record<string, unknown>>)
              .filter((v) => typeof v?.texto === 'string' && String(v.texto).trim())
              .map((v) => ({
                titulo: typeof v.titulo === 'string' ? v.titulo.trim() : undefined,
                texto: String(v.texto).trim(),
              }))
          : undefined,
      };
    })
    .filter((t) => t.parrafos.length > 0 || (t.vinetas ?? []).length > 0);
}

/**
 * Los tramos en texto corrido, solo para pasárselos al auditor de citas.
 * No se guarda ni se enseña: el documento sigue saliendo de la
 * estructura.
 */
function aplanar(tramos: Tramo[]): string {
  return tramos
    .map((t) =>
      [
        t.rotulo ?? '',
        ...t.parrafos,
        ...(t.vinetas ?? []).map((v) => `${v.titulo ?? ''} ${v.texto}`),
      ].join(' '),
    )
    .join('\n');
}

export interface PeticionDeFormulacion {
  tipo: TipoFormulacion;
  ubicacion: Ubicacion;
  /** Lo que la persona cuenta con sus palabras. */
  relato: string;
  /** El extracto de las bases sobre el que recae, si se tiene. */
  textoDeBases?: string;
  /** Denominación del procedimiento, para la referencia. */
  procedimiento?: string;
}

/**
 * Redacta una consulta o una observación con la estructura del modelo.
 */
export async function redactarFormulacion(
  p: PeticionDeFormulacion,
): Promise<Pick<Formulacion, 'cuerpo' | 'normaVulnerada'> & { avisos: Aviso[] }> {
  const rotulos = p.tipo === 'consulta' ? TRAMOS_DE_CONSULTA : TRAMOS_DE_OBSERVACION;

  const consulta = [
    p.relato,
    p.tipo === 'observacion' ? 'requisitos desproporcionados, libertad de concurrencia, competencia efectiva, requerimiento objetivo' : '',
    p.textoDeBases?.slice(0, 600) ?? '',
  ]
    .filter(Boolean)
    .join(' · ');
  const sustento = await sustentoNormativo(consulta, { sinRechazados: p.tipo === 'observacion' });

  const instruccion =
    p.tipo === 'consulta'
      ? `Redacta una CONSULTA a las bases. Una consulta PIDE UNA ACLARACIÓN: no
denuncia una infracción ni pide que se modifique nada. No inventes un
incumplimiento para justificarla. Estructura, con estos rótulos exactos:

  · «Referencia»: solo dónde está lo que se consulta —sección, capítulo,
    numeral, literal y página—.
  · «Qué dicen las bases»: la transcripción del texto pertinente, entre
    comillas, si se te dio el EXTREMO DE LAS BASES; si no, lo que cuenta
    quien formula, sin comillas.
  · «Qué dice la norma»: una VIÑETA por norma, con su nombre en "titulo" y
    lo que dispone en "texto". Solo si el SUSTENTO trae una que regule el
    punto; si no, omite este apartado.
  · «Por qué conviene aclararlo»: qué no se entiende o qué falta saber para
    formular la oferta. No digas que algo se incumple.
  · «Qué puede pasar si queda así»: qué ocurriría si no se aclara. Omítelo
    si no hay una consecuencia concreta.
  · «Solicitud»: la pregunta o las preguntas concretas.

Deja "normaVulnerada" como cadena vacía: una consulta no denuncia nada.`
      : `Redacta una OBSERVACIÓN a las bases. Una observación SÍ denuncia que un
extremo de las bases contraviene la normativa y pide que se corrija.
Estructura, con estos rótulos exactos:

  · «Referencia»: solo dónde está el extremo observado —sección, capítulo,
    numeral, literal y página—.
  · «Qué dicen las bases»: la transcripción del texto observado, entre
    comillas, si se te dio el EXTREMO DE LAS BASES; si no, lo que cuenta
    quien formula, sin comillas.
  · «Qué dice la norma»: una VIÑETA por cada norma, resolución,
    pronunciamiento u opinión del SUSTENTO que regule el punto, con su
    nombre en "titulo" y lo que dispone en "texto". Si el SUSTENTO no trae
    ninguna, omite este apartado: no escribas que falta.
  · «Por qué no se cumple»: el análisis de la contradicción, la
    restricción o la omisión, comparando lo que dicen las bases con la norma.
  · «Qué puede pasar si queda así»: las consecuencias técnicas, económicas o
    del procedimiento. No digas que hay un vicio de nulidad si solo es un
    riesgo.
  · «Solicitud»: qué debe hacer el comité, con el texto de reemplazo
    entre comillas cuando se propone una redacción nueva.

No uses «Sustento Fáctico» ni «Sustento Jurídico». En "normaVulnerada", el
artículo y la norma principal que se contraviene.`;

  const prompt = `${REGLAS_COMUNES}

${instruccion}

RÓTULOS, EN ESTE ORDEN: ${rotulos.join(' → ')}

DATOS DEL CASO
· Procedimiento: ${p.procedimiento || '(no indicado)'}
· Sección de las bases: ${p.ubicacion.seccion}
· Capítulo: ${p.ubicacion.capitulo?.trim() || '(no indicado: no lo menciones)'}
· Numeral: ${p.ubicacion.numeral || '(no indicado: no lo menciones)'}${p.ubicacion.literal ? ` · literal ${p.ubicacion.literal}` : ''}
· Página: ${p.ubicacion.pagina || '(no indicada: no la menciones)'}

LO QUE CUENTA QUIEN FORMULA
${p.relato}

${p.textoDeBases ? `EXTREMO DE LAS BASES\n${p.textoDeBases.slice(0, 4000)}\n` : ''}
${sustento ? `SUSTENTO NORMATIVO DISPONIBLE\n${sustento}\n` : 'No hay sustento normativo disponible: no cites ninguna norma.\n'}

FORMA DE LA RESPUESTA
${FORMA_FORMULACION}`;

  const { text } = await generateText({ model: generatorModel, prompt });
  const salida = parseJsonLoose<{ cuerpo?: unknown; normaVulnerada?: unknown }>(text);

  const cuerpo = sinNormaVacia(conApartados(limpiarTramos(salida.cuerpo), p.tipo));
  const normaVulnerada =
    p.tipo === 'observacion' && typeof salida.normaVulnerada === 'string'
      ? salida.normaVulnerada.trim()
      : '';

  return {
    cuerpo,
    normaVulnerada,
    avisos: (
      await auditarCitas(
        `${aplanar(cuerpo)}\n${normaVulnerada}`,
        // El numeral de las bases que se cuestiona no es un artículo de la norma.
        sustento.trim() ? `${sustento}\nnumeral ${p.ubicacion.numeral}\n${p.textoDeBases ?? ''}` : sustento,
      )
    ).avisos,
  };
}

export interface PeticionDeAbsolucion {
  formulacion: Formulacion;
  /** La postura del comité, si ya la tiene decidida. */
  decision?: Decision;
  /** Lo que el comité quiere argumentar, con sus palabras. */
  postura?: string;
  textoDeBases?: string;
  procedimiento?: string;
  /** El objeto de la convocatoria: con él se buscan contrataciones similares. */
  objeto?: string;
  /** El informe del área usuaria o técnica, si lo hay. */
  informe?: string;
  /** Lo que la entidad ya respondió a preguntas anteriores. */
  precisiones?: PrecisionDeLaEntidad[];
}

/** El cuerpo de la solicitud en texto corrido. */
const enTexto = (f: Formulacion) =>
  f.cuerpo
    .map((t) => `${t.rotulo ? t.rotulo + ': ' : ''}${t.parrafos.join(' ')} ${(t.vinetas ?? []).map((v) => `${v.titulo ?? ''} ${v.texto}`).join(' ')}`)
    .join('\n');

/**
 * La parte del informe que habla de esta solicitud. Un informe responde a
 * todas las del pliego y puede tener decenas de páginas: se dan los párrafos
 * que comparten numeral o palabras con ella, y los primeros si nada coincide.
 */
export function parteDelInforme(informe: string, f: Formulacion, tope = 14_000): string {
  if (informe.length <= tope) return informe;
  const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const palabras = new Set(plano(`${f.tema} ${enTexto(f)}`).match(/[a-z]{6,}/g) ?? []);
  const numeral = f.ubicacion.numeral.replace(/\.$/, '').trim();
  const parrafos = informe.split(/\n+/).filter((p) => p.trim());
  const puntos = parrafos.map((p, i) => {
    const t = plano(p);
    let n = 0;
    for (const w of new Set(t.match(/[a-z]{6,}/g) ?? [])) if (palabras.has(w)) n++;
    if (numeral.length >= 3 && t.includes(plano(numeral))) n += 6;
    if (new RegExp(`(?:consulta|observacion)[^.]{0,20}\\b0*${f.numero}\\b`).test(t)) n += 10;
    return { i, n };
  });
  // El párrafo que coincide y los dos siguientes: la respuesta va debajo.
  const elegidos = new Set<number>();
  let largo = 0;
  for (const { i, n } of [...puntos].sort((a, b) => b.n - a.n)) {
    if (n === 0 && elegidos.size) break;
    for (const k of [i, i + 1, i + 2]) {
      if (!parrafos[k] || elegidos.has(k)) continue;
      if (largo + parrafos[k].length > tope) return [...elegidos].sort((a, b) => a - b).map((x) => parrafos[x]).join('\n');
      elegidos.add(k);
      largo += parrafos[k].length;
    }
  }
  return [...elegidos].sort((a, b) => a - b).map((x) => parrafos[x]).join('\n');
}

/**
 * Lo que se le pide al modelo. Aparte y sin red, para poder probarlo.
 *
 * César, doc 30, pregunta 9 (22/12/2026). Sin informe, «A-LexIA debe actuar
 * como área técnica estratégica y como experto en contratación pública»;
 * con informe, «debe contrastar… la respuesta del área usuaria» y preparar la
 * absolución con ella. En los dos casos pregunta solo lo que únicamente
 * define la entidad, y nunca inventa.
 */
export function promptDeAbsolucion(p: PeticionDeAbsolucion, sustento: string): string {
  const f = p.formulacion;
  const cuerpoPlano = enTexto(f);
  const informe = p.informe?.trim() ? parteDelInforme(p.informe, f) : '';
  const respondidas = (p.precisiones ?? []).filter((x) => x.respuesta.trim());

  return `${REGLAS_COMUNES}

Preparas la absolución del COMITÉ DE SELECCIÓN para una ${f.tipo === 'consulta' ? 'consulta' : 'observación'}
presentada por un participante. Actúas a la vez como área técnica
estratégica y como experto en contratación pública.

CÓMO SE ANALIZA
${
  informe
    ? `  · Hay INFORME DEL ÁREA USUARIA. Contrástalo con la solicitud, con las
    bases y con el sustento: di qué responde, si está fundamentado y si es
    conforme a la norma. La absolución parte de esa respuesta. Si el informe
    no trata este punto, o su respuesta contraviene la norma, dilo en un
    fundamento con el rótulo «Contraste con el informe del área usuaria» y
    propón la respuesta que corresponde.`
    : `  · No hay informe del área usuaria: resuelve tú el aspecto técnico a partir
    de casos similares del sustento, de la norma y de las normas técnicas,
    reglamentos y normas metrológicas OBLIGATORIAS del objeto.`
}
  · Una norma técnica VOLUNTARIA solo se exige si: i) asegura el requisito
    funcional o técnico; ii) existe en el mercado quien acredite su
    cumplimiento; iii) se basa en normas internacionales, cuando existan; y
    iv) no contraviene normas técnicas obligatorias.
  · Compara con contrataciones de objeto similar: lo que ahí se admitió u
    observó es el mejor respaldo de la respuesta.
  · NUNCA presumas ni inventes un dato. Lo que solo puede definir la entidad
    —lugar, plazo, color, medida, cantidad, horario— y no esté en las bases,
    en el informe ni en lo que ya precisó, va como pregunta en «porDefinir»
    (de cero a tres, directas y con la información concreta que falta), y en
    el texto escribes «[precisar: …]» en ese lugar. No preguntes lo que se
    resuelve con la norma ni lo que ya consta: si no falta nada, lista vacía.
  · ${bloqueDeCriterios(`${cuerpoPlano}\n${p.textoDeBases ?? ''}`).replace(/\n/g, '\n    ')}

ESTRUCTURA
  · Empieza por el veredicto. Lo pone el sistema delante, así que NO lo
    repitas dentro de los fundamentos.
  · «fundamentos»: entre dos y cinco, cada uno con su rótulo propio y
    pertinente a este caso —por ejemplo «Sustento técnico», «Razonabilidad y
    proporcionalidad», «Libertad de concurrencia», «Sujeción a las bases
    estándar», «Criterio del Tribunal»— y uno o dos párrafos con su norma o
    su precedente.
  · «conclusion»: una sola frase que empiece por «En consecuencia,».
  · «precisionEnBases»: si se acoge, se acoge en parte o se aclara algo que
    las bases deben decir, el texto exacto que entra en las bases integradas.
    Si no se acoge, cadena vacía.

Decisiones posibles: ${Object.entries(TEXTO_DECISION)
    .map(([k, v]) => `"${k}" (${v})`)
    .join(' · ')}.
${
  f.tipo === 'consulta'
    ? `Es una consulta: normalmente la decisión es "aclara", y "termino" dice cómo
según lo que se pregunta: SE CONFIRMA si el participante entendió bien, SE
PRECISA si se detalla lo que las bases no detallaban, SE ACLARA si era confuso,
o su combinación.`
    : ''
}
${p.decision ? `El comité ya decidió: ${TEXTO_DECISION[p.decision]}. Argumenta esa decisión.` : 'Decide tú a partir del sustento, y sé honesto: si la observación tiene razón, acógela.'}

DATOS DEL CASO
· Procedimiento: ${p.procedimiento || '(no indicado)'}
${p.objeto ? `· Objeto: ${p.objeto.slice(0, 600)}\n` : ''}· Recae sobre: sección ${f.ubicacion.seccion}, numeral ${f.ubicacion.numeral}${f.ubicacion.literal ? ` literal ${f.ubicacion.literal}` : ''}, folio ${f.ubicacion.pagina}
${f.normaVulnerada ? `· Norma que el participante invoca: ${f.normaVulnerada}` : ''}

LO QUE PRESENTÓ EL PARTICIPANTE
${cuerpoPlano}

${p.postura ? `POSTURA DEL COMITÉ\n${p.postura}\n` : ''}
${informe ? `INFORME DEL ÁREA USUARIA\n${informe}\n` : ''}
${respondidas.length ? `LO QUE PRECISÓ LA ENTIDAD\n${respondidas.map((x) => `· ${x.pregunta} → ${x.respuesta}`).join('\n')}\n` : ''}
${p.textoDeBases ? `EXTREMO DE LAS BASES\n${p.textoDeBases.slice(0, 6000)}\n` : ''}
${sustento ? `SUSTENTO DISPONIBLE\n${sustento}\n` : 'No hay sustento normativo disponible: no cites ninguna norma.\n'}

FORMA DE LA RESPUESTA
${FORMA_ABSOLUCION}`;
}

/**
 * La norma y los casos similares. Los precedentes se traen por tipo
 * (pronunciamientos, resoluciones, acuerdos de Sala Plena, informes de vicio
 * de nulidad, opiniones y dictámenes), con el mismo buscador de la evaluación
 * de bases: antes solo entraban cinco fragmentos de cualquier tipo.
 */
async function sustentoDeLaAbsolucion(p: PeticionDeAbsolucion): Promise<string> {
  const f = p.formulacion;
  const muestra = `${f.tema} ${enTexto(f)}`.trim().slice(0, 1_800);
  const consulta = [p.objeto?.slice(0, 200), muestra.slice(0, 900)].filter(Boolean).join(' · ');
  const [norma, casos] = await Promise.all([
    sustentoNormativo(`${muestra.slice(0, 700)} · requerimiento, requisitos de calificación, bases estándar`),
    precedentesParaTexto(createClient() as never, { muestra, consulta, expresiones: f.tema ? [[f.tema]] : [], etiqueta: `absolución ${f.numero}` }).catch(() => ({ fragmentos: [] })),
  ]);
  const similares = casos.fragmentos
    .slice(0, 12)
    .map((c) => `[${NOMBRE_DE_FUENTE[c.tipo as TipoDeFuente] ?? c.tipo} ${c.numero}]\n${c.content.replace(/\s+/g, ' ').slice(0, 1_200)}`);
  return [norma, similares.length ? `CASOS SIMILARES DE LA BIBLIOTECA\n${similares.join('\n\n')}` : ''].filter(Boolean).join('\n\n');
}

/**
 * Redacta la absolución del comité para una formulación.
 */
export async function redactarAbsolucion(
  p: PeticionDeAbsolucion,
): Promise<Omit<Absolucion, 'id' | 'numero'> & { avisos: Aviso[] }> {
  const sustento = await sustentoDeLaAbsolucion(p);
  const { text } = await generateText({ model: generatorModel, prompt: promptDeAbsolucion(p, sustento) });
  return absolucionDelModelo(text, p, sustento);
}

/** Lo que devolvió el modelo, comprobado. */
export async function absolucionDelModelo(text: string, p: PeticionDeAbsolucion, sustento: string): Promise<Omit<Absolucion, 'id' | 'numero'> & { avisos: Aviso[] }> {
  const salida = parseJsonLoose<{
    decision?: unknown;
    fundamentos?: unknown;
    conclusion?: unknown;
    precisionEnBases?: unknown;
    termino?: unknown;
    porDefinir?: unknown;
  }>(text);

  const decision: Decision =
    p.decision ??
    (typeof salida.decision === 'string' && salida.decision in TEXTO_DECISION
      ? (salida.decision as Decision)
      : p.formulacion.tipo === 'consulta'
        ? 'aclara'
        : 'no_acoge');

  const fundamentos = limpiarTramos(salida.fundamentos);
  const conclusion = typeof salida.conclusion === 'string' ? salida.conclusion.trim() : '';
  const precisionEnBases =
    decision === 'no_acoge'
      ? ''
      : typeof salida.precisionEnBases === 'string'
        ? salida.precisionEnBases.trim()
        : '';

  // Lo ya respondido se conserva; lo nuevo entra sin respuesta.
  const respondidas = (p.precisiones ?? []).filter((x) => x.respuesta.trim());
  const nuevas = (Array.isArray(salida.porDefinir) ? salida.porDefinir : [])
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 5)
    .map((x) => x.trim().slice(0, 500))
    .filter((x) => !respondidas.some((r) => r.pregunta === x))
    .slice(0, 3)
    .map((pregunta) => ({ pregunta, respuesta: '' }));

  const respaldo = [enTexto(p.formulacion), p.postura, p.textoDeBases, p.informe, p.objeto, ...respondidas.map((x) => x.respuesta), sustento].filter(Boolean).join('\n');
  return {
    decision,
    termino: decision === 'aclara' ? terminoDeAclaracion(salida.termino) : '',
    precisiones: [...respondidas, ...nuevas],
    fundamentos,
    conclusion,
    precisionEnBases,
    avisos: [
      ...(
        await auditarCitas(
          `${aplanar(fundamentos)}\n${conclusion}\n${precisionEnBases}`,
          // El numeral de las bases que se discute no es un artículo de la
          // norma: salía avisado como «no aparece en el sustento».
          sustento.trim() ? `${sustento}\nnumeral ${p.formulacion.ubicacion.numeral}\n${p.textoDeBases ?? ''}` : sustento,
        )
      ).avisos,
      ...(cifrasSinRespaldo({ conclusion, precisionEnBases }, respaldo) as Aviso[]),
    ],
  };
}
