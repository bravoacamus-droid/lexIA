/**
 * Un «no cumple» o un cero sin su porqué anula la evaluación.
 *
 * POR QUÉ (César, 30/12/2026, respuesta 2 a las dudas del documento 32)
 *
 * Preguntamos en qué resolución se apoya el cero de un sustento sin terminar
 * y envió cinco sobre la motivación. Leídas ese día en la biblioteca, las
 * cinco dicen lo mismo: el comité que resta o niega puntaje tiene que decir
 * en el acta qué documento miró, qué piden las Bases y en qué no coinciden.
 * «NO», «difiere de los servicios solicitados» o un 0 a secas no son un
 * motivo, y explicarlo después, en el recurso, no lo arregla. Ninguna trata
 * de un sustento sin terminar, así que no se citan para eso.
 *
 * Lo que hace el código:
 *   · no acepta una decisión del comité que niega, descalifica o baja puntos
 *     con una frase de ese tipo;
 *   · avisa si alguna ficha del análisis quedó así.
 * Es puro: se usa en la pantalla, en el acta y en el servidor.
 */
import type { Etapa, FichaRequisito, ResultadoPostor } from './etapas';

/** Las cinco, con lo que resolvió cada una. */
export const RESOLUCIONES_SOBRE_LA_MOTIVACION: ReadonlyArray<{ numero: string; criterio: string }> = [
  { numero: 'Resolución N° 5423-2026-TCP-S2', criterio: 'El acta puso cero en dos factores sin explicar por qué: se anuló en parte la evaluación y se volvió a esa etapa.' },
  { numero: 'Resolución N° 3889-2026-TCP-S3', criterio: 'En la formación adicional del personal solo decía «NO»: la Sala declaró la nulidad de oficio.' },
  { numero: 'Resolución N° 3099-2026-TCP-S5', criterio: 'Decir que un certificado ISO «difiere de los servicios solicitados», sin precisar en qué, no motiva: se declaró la nulidad.' },
  { numero: 'Resolución N° 68-2026-TCP-S6', criterio: 'No se motivó el puntaje de sostenibilidad social: se declaró la nulidad en ese ítem.' },
  { numero: 'Resolución N° 7189-2025-TCP-S4', criterio: 'Se puso cero a unas certificaciones sin motivo y con una exigencia que no estaba en las bases: recurso fundado y nulidad.' },
];

/** Para citarlas en una frase. */
export const CITA_DE_LA_MOTIVACION = 'Resoluciones N° 5423-2026-TCP-S2, N° 3889-2026-TCP-S3 y N° 68-2026-TCP-S6';

const plano = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ/.]+/g, ' ').replace(/(?<!\d)[./]|[./](?!\d)/g, ' ').replace(/\s+/g, ' ').trim();

/** Decir que falta un documento ya es un motivo: se comprueba mirando la oferta. */
const DICE_QUE_FALTA = /\b(?:no|ni)\s+(?:se\s+|ha\s+|han\s+|lo\s+|la\s+)*(?:present\w*|adjunt\w*|inclu\w*|obra|consta\w*|aport\w*|encontr\w*|advierte|ubic\w*|figur\w*|registr\w*|firm\w*|suscri\w*)|\bomit\w*|\bomision|\bausencia|\binexisten\w*|\bcarece\w*|\bfalta\w*|\bsin\s+(?:firma|fecha|legaliz\w*|sello|terminar)/;
/** Lo que se escribe cuando no se quiere explicar. */
const RELLENO = new Set(
  'no si cumple cumplen cumplio cumplido incumple incumplimiento acredita acreditan acredito acreditado acreditada acreditacion corresponde puntaje puntos punto cero postor oferta ofertado ofrecido solicitado solicitada solicitados solicitadas exigido exigida exigidos exigidas requerido requerida requeridos requeridas requerimiento requisito requisitos factor bases base integradas segun conforme establecido establecida establecidos indicado indicados difiere difieren distinto distinta diferente diferentes servicio servicios bien bienes documento documentos documentacion sustento sustenta evaluacion comite otorga otorgar otorgado asigna asignar asignado descalificado descalificada descalifica admitido admitida admite adecuado adecuada suficiente suficientes insuficiente debidamente correctamente ninguno ninguna nada este esta estos estas dicho dicha motivo porque por que para con del las los una uno unos unas lo la el en de se su sus al es son ha han y o e a ni pues ya como sobre mismo misma presentado presentada presentados'.split(' '),
);

/**
 * Por qué ese texto no motiva un «no cumple», un cero o un puntaje menor.
 * `null` si dice algo concreto. No juzga si el motivo es correcto.
 */
export function reparoDelFundamento(texto: string, requisito = ''): string | null {
  const t = plano(texto);
  // El nombre del propio requisito no agrega nada: «no acredita la
  // experiencia adicional del personal» era el acta de la 5423.
  const propias = new Set(plano(requisito).split(' '));
  const dicen = [...new Set(t.split(' '))].filter((w) => (w.length > 2 || /\d/.test(w)) && !RELLENO.has(w) && !propias.has(w));
  const concreto = DICE_QUE_FALTA.test(t) ? dicen.length >= 1 || (propias.size > 1 && t.split(' ').some((w) => w.length > 3 && propias.has(w))) : dicen.length >= 3;
  if (concreto) return null;
  return `Di qué documento se revisó, qué piden las Bases y en qué no coincide, con su página. Una frase general no motiva la decisión, y una evaluación sin motivo se puede anular (${CITA_DE_LA_MOTIVACION}).`;
}

/** ¿Este resultado quita algo al postor? Solo eso necesita decir su porqué con detalle. */
export const quitaAlgo = (r: { resultado: string; puntaje?: number }, maximo?: number) =>
  r.resultado === 'no_cumple' || (typeof r.puntaje === 'number' && typeof maximo === 'number' && r.puntaje < maximo);

/** Lo que ve quien escribe el fundamento, antes de enviarlo. */
export const AYUDA_DEL_FUNDAMENTO = 'Falta el motivo concreto: qué documento revisaste, qué piden las Bases y en qué no coincide, con su folio. Sin eso la evaluación se puede anular.';

/** Las fichas que dejan fuera o ponen cero sin decir por qué. */
export function fichasSinMotivo(p: Pick<ResultadoPostor, 'etapas'>): Array<{ etapa: Etapa; ficha: FichaRequisito }> {
  return p.etapas.flatMap((e) =>
    e.omitida
      ? []
      : e.fichas
          .filter((f) => (f.resultado === 'no_cumple' || (f.puntaje === 0 && !!f.puntajeMaximo && f.resultado !== 'revision_humana')) && reparoDelFundamento(f.hallazgo, f.requisito))
          .map((ficha) => ({ etapa: e.etapa, ficha })),
  );
}

/**
 * La estructura de costos que no cuadra la decide el comité.
 *
 * Una Sala confirmó el rechazo por céntimos y otra dijo que no basta si el
 * monto no cambia. Se priorizaba la primera; César lo cambió el 30/12/2026:
 * «debe mostrar ambas posiciones a fin de que el comité pueda considerar su
 * posición». El análisis no deja fuera a nadie por eso.
 */
export function estructuraDeCostosAlComite(f: FichaRequisito): FichaRequisito {
  if (f.resultado !== 'no_cumple') return f;
  const t = plano(f.hallazgo);
  if (!/estructura (?:de |del )?costos|desagregado (?:de |del )?(?:los )?costos/.test(t)) return f;
  if (!/no cuadra|no coincid|no suma|suma\w* (?:\w+ ){0,6}(?:difier|distint)|difier|diferencia|centimos?|aritmetic|redonde|s 0[. ]00|en cero|costo cero/.test(t)) return f;
  // Si además no la presentó, es otra cosa.
  if (/no (?:present|adjunt|inclu)\w* (?:\w+ ){0,4}(?:estructura|desagregado)|omit\w* (?:\w+ ){0,4}(?:estructura|desagregado)/.test(t)) return f;
  return {
    ...f,
    resultado: 'revision_humana',
    subsanable: false,
    confianza: 'media',
    hallazgo:
      `${f.hallazgo} Hay dos posiciones del Tribunal y decide el comité, que lo motiva en el acta. Una: la estructura de costos que no cuadra lleva al rechazo y no se subsana, aunque sean céntimos (Resolución N° 10091-2026-TCP-S5, por un costo mostrado como S/ 0.00 y un céntimo de más en la suma). ` +
      `La otra: no lleva al rechazo por sí sola, si el error no cambia el monto ofertado ni muestra que no alcanza para cumplir (Resolución N° 8446-2026-TCP-S1, a suma alzada).`,
  };
}
