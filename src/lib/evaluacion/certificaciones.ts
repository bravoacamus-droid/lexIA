/**
 * Los factores de evaluación que se acreditan con certificados ISO
 * (antisoborno 37001, calidad 9001, ambiental 14001, seguridad 45001).
 *
 * POR QUÉ
 *
 * Dos veces el modelo dio cero puntos por certificados que estaban en la
 * oferta:
 *   · CP SER-SM-6-2026 (documento 13): el Consorcio Mega trajo las tres ISO
 *     de cada integrante (tomo 2, páginas 198 a 203) y se dijo que
 *     Representaciones Automundo no tenía ninguna. César: «ambos sí
 *     acreditan … por lo que se debe otorgar el puntaje que corresponda»;
 *     y el alcance «mantenimiento vial» solo lo exigía la ISO 9001.
 *   · Servicio de estructura metálica de Socos (documento 14): ARLETTCONS
 *     S.A.C. adjuntó la ISO 37001 y la ISO 9001:2015, y el acta dijo que
 *     las había omitido.
 * Aquí se listan los certificados de la oferta (titular, norma, alcance,
 * vigencia) en una consulta corta, y si los de la norma del factor
 * existen, se vuelve a puntuar el factor con la regla de las Bases y solo
 * esos certificados a la vista.
 *
 * César, 11/12/2026:
 *   · Pregunta 12, sostenibilidad social (y ambiental): una práctica da el
 *     máximo solo si las Bases fijan un puntaje único; si fijan una escala
 *     o puntajes por práctica, se suman solo las acreditadas (Resoluciones
 *     N° 1675-2026-TCP-S3 y N° 8644-2026-TCP-S6). Antes una práctica daba
 *     siempre el máximo.
 *   · «Consideraciones de los ISOS en consorcio»: el integrante que aporta
 *     la ISO 9001, 14001 o 45001 debe asumir en la promesa de consorcio la
 *     ejecución de la prestación o la responsabilidad sobre ese componente
 *     (calidad, ambiente, SST); si solo aporta documentación o gestiones
 *     administrativas o financieras, cero puntos (`vincularAlConsorcio`).
 *
 * 14/12/2026: en una oferta del Vaso de Leche el modelo dio 10 puntos por
 * las ISO 14001 y 37001 del fabricante, con su carta de autorización, y
 * citó a favor dos resoluciones que resolvieron lo contrario
 * (`certificadoAjeno`).
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import type { FichaRequisito } from './etapas';
import { plano } from './equipos';
import type { IntegranteConsorcio } from './identificacion';

export interface Certificado {
  norma: string;
  /** De qué trata: calidad, ambiental, antisoborno, seguridad o social. */
  materia: string;
  titular: string;
  alcance: string;
  vigencia: string;
  pagina: string;
}

const LEIDOS = new Map<string, Promise<Certificado[]>>();

function certificadosDe(texto: string): Promise<Certificado[]> {
  const clave = `${texto.length}:${texto.slice(0, 200)}`;
  let p = LEIDOS.get(clave);
  if (!p) {
    p = leer(texto).catch((e) => {
      console.warn('[evaluacion] lectura de certificados omitida:', (e as Error).message.slice(0, 160));
      return [];
    });
    LEIDOS.set(clave, p);
    if (LEIDOS.size > 20) LEIDOS.delete(LEIDOS.keys().next().value!);
  }
  return p;
}

async function leer(texto: string): Promise<Certificado[]> {
  let tomo = '';
  const paginas: string[] = [];
  for (const trozo of texto.split(/(?==== P[áa]gina \d+ ===|^=== TOMO \d+)/m)) {
    const t = trozo.match(/^=== TOMO (\d+)/);
    if (t) {
      tomo = t[1];
      continue;
    }
    const n = trozo.match(/^=== P[áa]gina (\d+) ===/)?.[1];
    if (n && (/\biso\b|ntp.?iso|certificad[oa] de (?:registro|conformidad)/i.test(trozo) || SOCIAL.test(trozo)) && /certific|reconocimiento|registro/i.test(trozo)) {
      paginas.push(`##### ${tomo ? `tomo ${tomo}, ` : ''}página ${n}\n${trozo.slice(0, 4000)}`);
    }
  }
  if (paginas.length === 0) return [];
  const { text } = await generateText({
    model: chatModel,
    system: `Lees páginas de una oferta. Lista cada CERTIFICADO de sistema de gestión (ISO 9001, ISO 14001, ISO 37001, ISO 45001 o sus NTP) y cada certificado o reconocimiento de SOSTENIBILIDAD SOCIAL (SA 8000, certificación o registro de buenas prácticas laborales, reconocimiento del Ministerio de Trabajo) que se emite a nombre de una empresa: la norma o estándar tal como lo escribe («SA 8000:2014», «Buenas prácticas laborales — SR 2030:2023», «Reconocimiento MTPE»), la empresa TITULAR (razón social, tal como aparece), el ALCANCE (lo que certifica: las actividades o, en los de buenas prácticas laborales, las prácticas que declara —salario justo, entornos seguros, igualdad de oportunidades, trabajo infantil y forzoso—, copiado, hasta 300 caracteres), quién lo emite y ante quién está acreditado, la VIGENCIA (fechas de emisión y de vencimiento) y la página. No cuentes menciones de que un proveedor o un fabricante tiene una ISO.
"materia": "calidad", "ambiental", "antisoborno", "seguridad" o "social" (SA 8000, buenas prácticas laborales, responsabilidad social, reconocimiento del Ministerio de Trabajo), según lo que certifica y no según el número de la norma.
Devuelve SOLO JSON: {"certificados": [{"norma": "ISO 9001:2015", "materia": "calidad", "titular": "", "alcance": "", "vigencia": "", "pagina": "la etiqueta tal como viene"}]}`,
    prompt: paginas.slice(0, 30).join('\n\n'),
    temperature: 0,
    maxTokens: 10_000,
    abortSignal: AbortSignal.timeout(120_000),
  });
  const o = parseJsonLoose(text) as { certificados?: Array<Record<string, unknown>> } | null;
  return (o?.certificados ?? []).map((c) => ({
    norma: String(c.norma ?? ''),
    materia: String(c.materia ?? ''),
    titular: String(c.titular ?? ''),
    alcance: String(c.alcance ?? ''),
    vigencia: String(c.vigencia ?? ''),
    pagina: String(c.pagina ?? ''),
  }));
}

const SOCIETARIO = /\b(s a c|s r l|e i r l|s a|sac|srl|eirl|sociedad|anonima|cerrada|empresa|contratistas?|generales?|constructora|representaciones|corporacion|inversiones|servicios|y|de|del|la|el)\b/g;
function nucleo(n: string): string[] {
  return plano(n).replace(SOCIETARIO, ' ').split(/\s+/).filter((w) => w.length >= 3);
}
/**
 * Palabras del rubro, que no distinguen a nadie: «Distribuidora
 * Comercializadora de Alimentos X» y «Alimentos Z» pasaban por la
 * misma empresa (14/12/2026).
 */
const DEL_RUBRO =
  /^(?:alimentos?|alimentari[oa]s?|agricolas?|agroindustri\w+|agropecuari[oa]s?|lacte[oa]s?|productos?|distribuidora|distribuciones|comercializadora|comercial|comercio|industrias?|industrial(?:es)?|grupo|consorcio|compania|negocios|soluciones|ingenieria|ingenieros|construccion(?:es)?|consultor(?:a|es|ia)?|transportes?|multiservicios|proyectos?|peru|peruan[oa]s?|nacional|internacional|global|logistica|tecnologias?|medic[oa]s?|farmacias?|farmaceutic[oa]s?|import(?:aciones|adora)?|export(?:aciones|adora)?)$/;
const distintivas = (n: string) => nucleo(n).filter((w) => !DEL_RUBRO.test(w));

function mismaEmpresa(a: string, b: string): boolean {
  const [x, y] = distintivas(a).length && distintivas(b).length ? [distintivas(a), distintivas(b)] : [nucleo(a), nucleo(b)];
  return x.some((w) => y.includes(w));
}

/** Dos empresas distintas sin duda: ninguna palabra propia se parece. Si a una no le queda ninguna, no se sabe. */
export function esOtraEmpresa(a: string, b: string): boolean {
  const propias = (n: string) => (distintivas(n).length ? distintivas(n) : nucleo(n));
  const x = distintivas(a);
  const y = propias(b);
  const parecidas = (p: string, q: string) => p === q || (p.length >= 4 && q.length >= 4 && p.slice(0, 4) === q.slice(0, 4));
  return x.length > 0 && y.length > 0 && !x.some((p) => y.some((q) => parecidas(p, q)));
}

const QUE_CERTIFICA: Record<string, string> = {
  '37001': 'su sistema de gestión antisoborno',
  '14001': 'su sistema de gestión ambiental',
  '9001': 'su sistema de gestión de la calidad',
  '45001': 'su sistema de seguridad y salud en el trabajo',
};

/**
 * Las ISO de otra empresa no puntúan. «La vinculación societaria o comercial
 * es insuficiente para extenderle un certificado ajeno» y «0 puntos si
 * persiste un incumplimiento de titularidad» (César, documento 22);
 * Resoluciones N° 3583-2026-TCP-S1 y N° 7863-2026-TCP-S3.
 *
 * Solo si todos los certificados de esa norma son de otra empresa, su nombre
 * está en la página que se cita y las Bases no puntúan el producto o al
 * fabricante.
 */
export function certificadoAjeno(
  f: FichaRequisito,
  certificados: Certificado[],
  titulares: string[],
  textoOferta: string,
  regla: string,
): FichaRequisito {
  const norma = normaDe(f);
  if (!norma || !(norma in QUE_CERTIFICA) || !f.puntaje || titulares.length === 0) return f;
  if (/fabricante|productor\b|del\s+(?:producto|bien)\s+ofertado|envase|empaque/i.test(`${f.reglaBases} ${regla}`)) return f;
  const suyos = certificados.filter((c) => esDeLaNorma(c, norma));
  if (suyos.length === 0) return f;
  const ajenos = suyos.filter((c) => {
    const hoja = plano(paginaDelCertificado(textoOferta, c.pagina, Infinity));
    const nombre = nucleo(c.titular);
    return nombre.length > 0 && nombre.every((w) => hoja.includes(w)) && titulares.every((t) => esOtraEmpresa(t, c.titular));
  });
  if (ajenos.length < suyos.length) return f;
  const quienes = [...new Set(ajenos.map((c) => `${c.titular} (${c.norma}, ${c.pagina})`))].join('; ');
  const sala = norma === '37001'
    ? { resolucion: 'Resolución N° 7863-2026-TCP-S3', criterio: 'Las certificaciones ISO son personalísimas: se emiten tras auditar a una persona jurídica determinada, y no se transfieren ni se acreditan con cartas de representación o autorizaciones de comercialización.' }
    : { resolucion: 'Resolución N° 3583-2026-TCP-S1', criterio: 'Los factores de evaluación reconocen condiciones o prácticas del propio postor o de los integrantes del consorcio: no valen las certificaciones de terceros ajenos al procedimiento.' };
  return {
    ...f,
    puntaje: 0,
    resultado: 'no_cumple',
    naturalezaDefecto: 'sustancial',
    subsanable: false,
    confianza: 'alta',
    verificada: true,
    conflicto: undefined,
    hallazgo:
      `El certificado presentado es de ${quienes}, no de ${titulares.join(' ni de ')}. El factor evalúa al postor: el certificado acredita que esa otra empresa tiene implementado ${QUE_CERTIFICA[norma]}, y una carta de autorización o la relación comercial con ella no se lo extiende al postor. ` +
      `Puntaje del factor: 0 de ${f.puntajeMaximo ?? '—'}. Si el certificado o su anexo incluyera la sede del postor, quien evalúa debe señalarlo: en las páginas leídas no consta.`,
    jurisprudencia: [{ ...sala, aplicable: 'El certificado es de una empresa distinta del postor.' }],
  } as FichaRequisito;
}

/** Los certificados del factor de sostenibilidad social. */
const SOCIAL = /SA\s*8000|buenas\s+pr[áa]cticas\s+laborales|responsabilidad\s+social|sostenibilidad\s+social/i;

/**
 * La norma que pide la ficha: 37001, 14001, 9001, 45001 o «social».
 *
 * La sostenibilidad social va primero: antes caía en 14001 por la palabra
 * «sostenibilidad», y se habría puntuado con la ISO ambiental.
 */
function normaDe(f: FichaRequisito): string | null {
  const t = `${f.requisito} ${f.reglaBases}`;
  if (/sostenibilidad\s+social|SA\s*8000|responsabilidad\s+social/i.test(f.requisito) || (/social/i.test(f.requisito) && SOCIAL.test(t))) return 'social';
  const m = t.match(/\b(37001|14001|9001|45001)\b/);
  if (m) return m[1];
  if (/antisoborno|integridad/i.test(t)) return '37001';
  if (/ambiental/i.test(t)) return '14001';
  if (/calidad/i.test(t)) return '9001';
  if (/seguridad y salud/i.test(t)) return '45001';
  return null;
}

const ENCABEZADO_DEL_FACTOR: Record<string, RegExp> = {
  '37001': /INTEGRIDAD\s+EN\s+LA\s+CONTRATACI[ÓO]N/i,
  '9001': /GESTI[ÓO]N\s+DE\s+(?:LA\s+)?CALIDAD|SISTEMA\s+DE\s+GESTI[ÓO]N\s+DE\s+LA\s+CALIDAD/i,
  '14001': /SOSTENIBILIDAD\s+AMBIENTAL/i,
  '45001': /SEGURIDAD\s+Y\s+SALUD/i,
  social: /SOSTENIBILIDAD\s+SOCIAL/i,
};

/** Si un certificado listado es de la norma del factor. */
function esDeLaNorma(c: Certificado, norma: string): boolean {
  if (norma === 'social') return /social/i.test(c.materia) || /8000|laboral|social|trabajo|MTPE/i.test(`${c.norma} ${c.alcance}`);
  return c.norma.includes(norma);
}

/**
 * El texto de la página de un certificado («página 60», «tomo 2, página
 * 198»). Lo que certifica no siempre está en el «alcance»: el de buenas
 * prácticas laborales de POZO HCJ (documento 15) lista sus actividades como
 * alcance y las prácticas laborales —salario justo, entornos seguros…— en
 * el cuerpo, y con solo el alcance se le negó el puntaje.
 */
export function paginaDelCertificado(texto: string, etiqueta: string, tope = 6000): string {
  // «página 60», «pág. 60» o solo «60».
  const n = etiqueta.match(/p[áa]g(?:ina)?\.?\s*(\d+)/i)?.[1] ?? etiqueta.match(/^\s*(\d{1,4})\s*$/)?.[1];
  if (!n) return '';
  const tomo = etiqueta.match(/tomo\s*(\d+)/i)?.[1];
  const zona = tomo ? texto.split(/^=== TOMO \d+/m)[Number(tomo) - 1] ?? '' : texto.split(/^=== TOMO \d+/m)[0];
  const m = zona.match(new RegExp(`=== P[áa]gina ${n} ===([\\s\\S]*?)(?==== P[áa]gina \\d+ ===|$)`));
  // 6 000: el alcance del certificado de POZO HCJ ocupa casi toda la hoja y
  // la vigencia va al final.
  return m ? m[1].trim().slice(0, tope) : '';
}

/** Las prácticas que nombran las Bases estándar para la certificación en buenas prácticas laborales. */
const PRACTICAS_LABORALES = [
  /salario\s+justo/i,
  /entornos?\s+de\s+trabajo\s+segur/i,
  /igualdad\s+de\s+oportunidades/i,
  /trabajo\s+infantil|trabajo\s+forzoso/i,
];

/**
 * Si un certificado acredita la sostenibilidad social, por la forma que le
 * corresponde. Las Bases estándar admiten tres: la SA 8000:2014 emitida por
 * un organismo acreditado ante SAAS, el reconocimiento del Ministerio de
 * Trabajo, o una certificación en buenas prácticas laborales vinculadas al
 * salario justo, entornos seguros, igualdad de oportunidades y debida
 * diligencia contra el trabajo infantil y forzoso.
 *
 * Por código y no por el modelo. César, documento 15: POZO HCJ trajo una
 * certificación de buenas prácticas laborales con esas cuatro prácticas y
 * se le negó el puntaje porque «no es SA 8000 acreditada ante SAAS» —la
 * exigencia de otra forma—; vuelto a preguntar con la regla a la vista, el
 * modelo lo negó otra vez y le dio el puntaje a una SA 8000 sin
 * acreditación SAAS.
 */
export function formaSocial(
  textoCertificado: string,
  reglaBases: string,
): { forma: 'sa8000' | 'mtpe' | 'buenas_practicas' | null; cumple: boolean; motivo: string } {
  const t = textoCertificado;
  if (/SA\s*8000/i.test(t)) {
    const saas = /\bSAAS\b|Social\s+Accountability\s+Accreditation/i.test(t);
    return {
      forma: 'sa8000',
      cumple: saas,
      motivo: saas
        ? 'certificado SA 8000 de un organismo acreditado ante SAAS'
        : 'es un certificado SA 8000 y no consta que el organismo que lo emite esté acreditado ante SAAS, como exigen las Bases para esa forma',
    };
  }
  if (/Ministerio\s+de\s+Trabajo|MTPE/i.test(t) && /reconocimiento/i.test(t)) {
    const admite = /Ministerio\s+de\s+Trabajo/i.test(reglaBases);
    return {
      forma: 'mtpe',
      cumple: admite,
      motivo: admite ? 'reconocimiento del Ministerio de Trabajo, que las Bases admiten' : 'reconocimiento del Ministerio de Trabajo, que las Bases no prevén',
    };
  }
  if (/buenas\s+pr[áa]cticas\s+laborales/i.test(t)) {
    const admite = /buenas\s+pr[áa]cticas\s+laborales/i.test(reglaBases);
    const temas = PRACTICAS_LABORALES.filter((r) => r.test(t)).length;
    return {
      forma: 'buenas_practicas',
      cumple: admite && temas >= 3,
      motivo: !admite
        ? 'certificación en buenas prácticas laborales, que las Bases no prevén'
        : temas >= 3
          ? `certificación en buenas prácticas laborales vinculadas a las prácticas que nombran las Bases (salario justo, entornos de trabajo seguros, igualdad de oportunidades, trabajo infantil y forzoso: ${temas} de 4); a esta forma no se le exige la acreditación SAAS, que es de la SA 8000`
          : `certificación en buenas prácticas laborales que no nombra las prácticas que exigen las Bases (${temas} de 4)`,
    };
  }
  return { forma: null, cumple: false, motivo: 'no es un certificado de sostenibilidad social' };
}

/**
 * Sostenibilidad social con escala: el puntaje lo pone el modelo con la
 * regla de las Bases, pero solo con las prácticas que el código ya dio por
 * acreditadas. Puede bajar el puntaje: con una práctica no se da el máximo
 * que las Bases reservan para más (Resolución N° 1675-2026-TCP-S3).
 */
async function puntuarEscalaSocial(
  f: FichaRequisito,
  regla: string,
  juicios: Array<{ c: Certificado; j: ReturnType<typeof formaSocial> }>,
): Promise<FichaRequisito> {
  const validas = juicios.filter((x) => x.j.cumple);
  const otras = juicios.filter((x) => !x.j.cumple);
  try {
    const { text } = await generateText({
      model: chatModel,
      system: `Asignas el puntaje del factor de SOSTENIBILIDAD SOCIAL con la escala de las Bases. Las prácticas ACREDITADAS ya se verificaron: no las vuelvas a juzgar. Las no acreditadas no suman. Si las Bases puntúan por número de prácticas, cuenta solo las acreditadas; si dan puntajes distintos por práctica o por forma de acreditación (por ejemplo, más para el reconocimiento del Ministerio de Trabajo que para una certificación privada), suma el puntaje de cada acreditada según su forma. Nunca des el puntaje que las Bases reservan para más prácticas o para otra forma.
Devuelve SOLO JSON: {"puntaje": número, "hallazgo": "el tramo de las Bases que aplica y por qué, nombrando cada práctica acreditada"}`,
      prompt: `FACTOR: ${f.requisito}
PUNTAJE MÁXIMO: ${f.puntajeMaximo}
TEXTO DE LAS BASES:
${regla}

PRÁCTICAS ACREDITADAS:
${validas.map((x) => `· ${x.c.titular} — ${x.c.norma} (${x.c.pagina}): ${x.j.motivo}`).join('\n')}
${otras.length ? `\nNO ACREDITADAS:\n${otras.map((x) => `· ${x.c.norma}: ${x.j.motivo}`).join('\n')}` : ''}`,
      temperature: 0,
      maxTokens: 1500,
      abortSignal: AbortSignal.timeout(90_000),
    });
    const o = parseJsonLoose(text) as { puntaje?: unknown; hallazgo?: unknown } | null;
    if (!o || !Number.isFinite(Number(o.puntaje))) return f;
    const puntaje = Math.max(0, Math.min(f.puntajeMaximo ?? Infinity, Number(o.puntaje)));
    return {
      ...f,
      puntaje,
      resultado: puntaje > 0 ? 'cumple' : 'no_cumple',
      naturalezaDefecto: puntaje > 0 ? 'ninguno' : f.naturalezaDefecto,
      confianza: 'media',
      verificada: true,
      hallazgo: `${String(o.hallazgo ?? '').trim()} Las Bases fijan una escala: se suman solo las prácticas acreditadas (${validas.length}), y con menos prácticas no se da el puntaje reservado para más (Resoluciones N° 1675-2026-TCP-S3 y N° 8644-2026-TCP-S6).`,
    } as FichaRequisito;
  } catch {
    return f;
  }
}

/** El texto del factor en las Bases: evaluación, acreditación y puntajes. */
function reglaDelFactor(textoBases: string, norma: string): string {
  const rx = ENCABEZADO_DEL_FACTOR[norma];
  if (!rx || !textoBases) return '';
  const g = new RegExp(rx.source, 'gi');
  // La mención que trae la metodología de puntaje, no la del índice.
  for (const m of textoBases.matchAll(g)) {
    const trozo = textoBases.slice(m.index!, m.index! + 2600);
    if (/PUNTAJE|puntos/i.test(trozo) && /Acreditaci[óo]n|Evaluaci[óo]n/i.test(trozo)) return trozo;
  }
  return '';
}

/**
 * Vuelve a puntuar los factores de certificación que la ficha dejó sin el
 * puntaje completo, cuando los certificados de esa norma están en la
 * oferta a nombre del postor (o de los integrantes del consorcio).
 */
export async function revisarCertificaciones(
  fichas: FichaRequisito[],
  texto: string,
  titulares: string[],
  textoBases = '',
  integrantes: IntegranteConsorcio[] = [],
): Promise<FichaRequisito[]> {
  const puntuadas = await puntuarCertificaciones(fichas, texto, titulares, textoBases);
  const conIso = puntuadas.some((f) => f.puntaje && (normaDe(f) ?? '') in QUE_CERTIFICA);
  const certificados = conIso ? await certificadosDe(texto) : [];
  const revisadas = puntuadas.map((f) => certificadoAjeno(f, certificados, titulares, texto, reglaDelFactor(textoBases, normaDe(f) ?? '')));
  return integrantes.length > 1 ? vincularAlConsorcio(revisadas, texto, integrantes) : revisadas;
}

/**
 * Si la regla del factor puntúa por número de prácticas o con puntajes
 * distintos por práctica: más de un puntaje distinto de cero en su texto
 * («1 práctica: 5 puntos; más de 1 práctica: 10 puntos»). Con uno solo
 * («Acredita una práctica: 5 puntos»), una práctica da el máximo.
 */
export function escalaPorPracticas(regla: string): boolean {
  const valores = new Set(
    [...regla.matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)\s*\]?\s*puntos?\b/gi)].map((m) => Number(m[1].replace(',', '.'))).filter((n) => n > 0),
  );
  return valores.size > 1;
}

const COMPONENTE_DE_LA_NORMA: Record<string, { nombre: string; rx: RegExp }> = {
  '9001': { nombre: 'la gestión de la calidad', rx: /calidad|9001/ },
  '14001': { nombre: 'el cumplimiento de la normativa ambiental', rx: /ambient|14001/ },
  '45001': { nombre: 'la seguridad y salud en el trabajo', rx: /seguridad y salud|salud ocupacional|\bsst\b|45001|prevencion de (?:accidentes|riesgos)/ },
};

/**
 * ¿Las obligaciones del integrante en la promesa de consorcio lo vinculan
 * al componente que certifica la ISO? Sí, si asume la ejecución de la
 * prestación o la responsabilidad expresa sobre ese componente; no, si
 * solo aporta documentación o gestiones administrativas o financieras;
 * null si no se leyeron sus obligaciones.
 */
export function obligacionVinculada(obligaciones: string | undefined, norma: string): boolean | null {
  const o = plano(obligaciones ?? '');
  if (o.replace(/\s/g, '').length < 8) return null;
  if (/ejecu(?:cion|tar)|prestacion del servicio|componentes? tecnicos?/.test(o)) return true;
  return COMPONENTE_DE_LA_NORMA[norma]?.rx.test(o) ?? null;
}

/**
 * Los factores de ISO 9001, 14001 y 45001 de un consorcio: si los
 * integrantes que traen el certificado no asumen en la promesa la
 * ejecución ni el componente, el factor queda en cero. Documento de César
 * «Consideraciones de los ISOS en consorcio» (11/12/2026), con las
 * Resoluciones N° 06370-2026-TCP-S6, N° 10073-2026-TCP-S4,
 * N° 10135-2026-TCP-S6 y N° 10158-2026-TCP-S6. Si de alguno no se leyeron
 * las obligaciones, no se quita nada.
 */
async function vincularAlConsorcio(fichas: FichaRequisito[], texto: string, integrantes: IntegranteConsorcio[]): Promise<FichaRequisito[]> {
  const isos = fichas.filter((f) => (normaDe(f) ?? '') in COMPONENTE_DE_LA_NORMA && (f.puntaje ?? 0) > 0);
  if (isos.length === 0 || !integrantes.some((i) => i.obligaciones?.trim())) return fichas;
  const certificados = await certificadosDe(texto);
  return fichas.map((f) => {
    if (!isos.includes(f)) return f;
    const norma = normaDe(f)!;
    const conCertificado = integrantes.filter((i) => certificados.some((c) => esDeLaNorma(c, norma) && mismaEmpresa(i.nombre, c.titular)));
    if (conCertificado.length === 0) return f;
    if (conCertificado.some((i) => obligacionVinculada(i.obligaciones, norma) !== false)) return f;
    const componente = COMPONENTE_DE_LA_NORMA[norma].nombre;
    return {
      ...f,
      puntaje: 0,
      resultado: 'no_cumple',
      naturalezaDefecto: 'sustancial',
      subsanable: false,
      confianza: 'media',
      verificada: true,
      hallazgo:
        `${conCertificado.map((i) => `${i.nombre} aporta la certificación ISO ${norma}, pero en la promesa de consorcio (Anexo N° 4) sus obligaciones son «${(i.obligaciones ?? '').trim().slice(0, 300)}»`).join('; ')}: no asume${conCertificado.length > 1 ? 'n' : ''} la ejecución de la prestación ni la responsabilidad sobre ${componente}. ` +
        `En consorcio no basta adjuntar el certificado: el integrante que lo aporta debe asumir obligaciones vinculadas al objeto o a ese componente; si solo aporta documentación o gestiones administrativas o financieras, no se otorga puntaje (Resoluciones N° 06370-2026-TCP-S6, N° 10073-2026-TCP-S4, N° 10135-2026-TCP-S6 y N° 10158-2026-TCP-S6). ` +
        `La conclusión anterior le daba ${f.puntaje} puntos.`,
    } as FichaRequisito;
  });
}

async function puntuarCertificaciones(
  fichas: FichaRequisito[],
  texto: string,
  titulares: string[],
  textoBases: string,
): Promise<FichaRequisito[]> {
  // La sostenibilidad social se revisa también con el máximo, por si las
  // Bases lo reservan para más de una práctica (César, pregunta 12).
  const candidatas = fichas.filter(
    (f) =>
      normaDe(f) &&
      (normaDe(f) === 'social' || f.resultado === 'no_cumple' || (typeof f.puntajeMaximo === 'number' && (f.puntaje ?? 0) < f.puntajeMaximo)),
  );
  if (candidatas.length === 0 || titulares.length === 0) return fichas;
  const certificados = await certificadosDe(texto);
  return Promise.all(
    fichas.map(async (f) => {
      if (!candidatas.includes(f)) return f;
      const norma = normaDe(f)!;
      const deLaNorma = certificados.filter(
        (c) => esDeLaNorma(c, norma) && titulares.some((t) => mismaEmpresa(t, c.titular)),
      );
      if (deLaNorma.length === 0) return f;
      const regla = reglaDelFactor(textoBases, norma);
      if (norma === 'social') {
        const juicios = deLaNorma.map((c) => ({ c, j: formaSocial(paginaDelCertificado(texto, c.pagina) || `${c.norma} ${c.alcance}`, regla || f.reglaBases) }));
        const vale = juicios.find((x) => x.j.cumple);
        if (!vale || typeof f.puntajeMaximo !== 'number') return f;
        const textoRegla = regla || f.reglaBases;
        if (escalaPorPracticas(textoRegla)) return puntuarEscalaSocial(f, textoRegla, juicios);
        if ((f.puntaje ?? 0) >= f.puntajeMaximo) return f;
        // La vigencia, de la página misma: la lista la confundía con el año
        // del número de registro.
        const vigencia =
          paginaDelCertificado(texto, vale.c.pagina, Infinity).match(/vigencia\s+(?:desde\s+)?(?:el\s+)?([^.\n]{8,90})/i)?.[1]?.trim() ?? vale.c.vigencia;
        return {
          ...f,
          puntaje: f.puntajeMaximo,
          resultado: 'cumple',
          naturalezaDefecto: 'ninguno',
          confianza: 'alta',
          verificada: true,
          hallazgo:
            `${vale.c.titular} presenta ${vale.c.norma} (${vale.c.pagina}${vigencia ? `, vigencia ${vigencia}` : ''}): ${vale.j.motivo}. ` +
            `Las Bases admiten, para acreditar una práctica de sostenibilidad social, la SA 8000:2014 emitida por un organismo acreditado ante SAAS, el reconocimiento del Ministerio de Trabajo o la certificación en buenas prácticas laborales; basta una. Acredita una práctica: ${f.puntajeMaximo} puntos.` +
            (juicios.length > 1 ? ` Otros certificados: ${juicios.filter((x) => x !== vale).map((x) => `${x.c.norma}, ${x.j.motivo}`).join('; ')}.` : ''),
        } as FichaRequisito;
      }
      try {
        const { text } = await generateText({
          model: chatModel,
          system: `Asignas el puntaje de UN factor de evaluación que se acredita con certificados. Aplica SOLO la regla de las Bases (evaluación, acreditación y escala de puntajes): alcance exigido, vigencia, organismo, y qué integrantes del consorcio deben tenerlo. Si las Bases piden un alcance específico solo para esta norma, exígelo; si no lo piden, no lo exijas. Si la «Acreditación» admite VARIAS formas (por ejemplo, un certificado SA 8000 emitido por un organismo acreditado ante SAAS, O el reconocimiento del Ministerio de Trabajo, O una certificación en buenas prácticas laborales vinculadas al salario justo, entornos de trabajo seguros…), basta UNA: evalúa cada certificado con los requisitos de la forma que le corresponde, no con los de otra (a una certificación de buenas prácticas laborales no se le exige la acreditación SAAS, que es de la SA 8000). Los certificados listados ESTÁN en la oferta: no digas que faltan.
Devuelve SOLO JSON: {"puntaje": número, "hallazgo": "por qué ese puntaje, nombrando cada certificado con su titular, alcance, vigencia y página"}`,
          prompt: `FACTOR: ${f.requisito}
REGLA RESUMIDA: ${f.reglaBases}
PUNTAJE MÁXIMO: ${f.puntajeMaximo ?? 'el que digan las Bases'}
${regla ? `TEXTO DE LAS BASES:\n${regla}\n` : ''}
POSTOR / INTEGRANTES: ${titulares.join(' · ')}

CERTIFICADOS ${norma === 'social' ? 'DE SOSTENIBILIDAD SOCIAL' : `ISO ${norma}`} EN LA OFERTA:
${deLaNorma.map((c) => `· ${c.titular} — ${c.norma} — alcance: ${c.alcance || 'no indicado'} — vigencia: ${c.vigencia || 'no indicada'} — ${c.pagina}`).join('\n')}

TEXTO DE LOS CERTIFICADOS (lo que certifican, quién los emite y ante quién están acreditados):
${deLaNorma.map((c) => `##### ${c.pagina}\n${paginaDelCertificado(texto, c.pagina) || '(no se halló la página)'}`).join('\n\n')}`,
          temperature: 0,
          maxTokens: 1500,
          abortSignal: AbortSignal.timeout(90_000),
        });
        const o = parseJsonLoose(text) as { puntaje?: unknown; hallazgo?: unknown } | null;
        const max = typeof f.puntajeMaximo === 'number' ? f.puntajeMaximo : Infinity;
        const puntaje = Math.max(0, Math.min(max, Number(o?.puntaje) || 0));
        if (puntaje <= (f.puntaje ?? 0)) return f;
        return {
          ...f,
          puntaje,
          resultado: 'cumple',
          naturalezaDefecto: 'ninguno',
          confianza: 'media',
          hallazgo: `${String(o?.hallazgo ?? '').trim()} (Puntaje revisado: la conclusión anterior decía que el certificado no estaba; consta en ${deLaNorma.map((c) => `${c.titular}, ${c.pagina}`).join('; ')}.)`,
        } as FichaRequisito;
      } catch {
        return f;
      }
    }),
  );
}
