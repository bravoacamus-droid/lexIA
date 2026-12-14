/**
 * Los contenidos exigibles del requerimiento: lo único que puede salir
 * «Omitido».
 *
 * POR QUÉ (respuesta 1 de César al doc 18, diciembre de 2026)
 *
 * «“Omitido” se asigna cuando falta un contenido exigible para el objeto,
 * el régimen y la etapa evaluados. La ausencia de un título del formato no
 * genera por sí sola un hallazgo.»
 *
 * Y su documento «Criterios para la evaluación de requerimientos»
 * (01/12/2026): hay que identificar qué es exigible, en qué documento y en
 * qué etapa; el contenido puede estar con otro título; y los campos
 * vacíos, las notas de llenado y los ejemplos sin adaptar no lo acreditan.
 *
 * Por eso cada contenido lleva la norma que lo exige. Un apartado de un
 * formato no basta. La etapa es siempre la del requerimiento, antes de la
 * convocatoria o de pedir cotizaciones: lo que va en otra parte de las
 * bases, en la proforma o en el contrato no es una omisión aquí.
 *
 *   · La conformidad y el pago salían «Omitido» siempre (regla nuestra del
 *     27/11/2026). En las bases estándar, el pago está en el numeral 2.5 y
 *     la conformidad en la proforma del contrato. Los pronunciamientos
 *     revisados (217, 155, 418 y 665-2026) corrigen lo que el requerimiento
 *     regula mal o a medias, y eso se sigue observando. César los pone
 *     entre los controles principales, «sujetos a la norma y al formato»:
 *     se revisan siempre y, si no están, quedan «No verificable» con el
 *     documento que hace falta, nunca «No aplica». Lo confirmó el
 *     01/12/2026. Y lo que el requerimiento regula sin todo el detalle lo
 *     completan las bases y la proforma (en los menores, el 229.4): solo se
 *     observa lo que contraviene la norma, se contradice o es ambiguo
 *     (`soloFaltaDetalle`).
 *   · La mora se aplica por el artículo 120 y su texto está en las bases.
 *
 * César confirmó el 01/12/2026 que siguen siendo «Omitido» las cláusulas
 * del 227.5 que falten en un contrato menor y los demás contenidos que
 * exige la norma (46.1 de la Ley y, en selección, 44.2 del Reglamento).
 * Reservarlo para las EETT o los TDR esenciales se refería solo a la
 * conformidad y al pago.
 *
 * Antes de mostrar una omisión se busca el contenido en todo el documento,
 * con cualquier título (`confirmar-omisiones.ts`).
 */
import type { ObjetoDeContratacion, Regimen } from './comprobaciones';
import type { EstadoDelControl } from './indice-maestro';

export interface ContenidoExigible {
  /** «3.11.3/a»: el control y una letra. Es el código que usa el juez. */
  id: string;
  control: string;
  /** Lo que el requerimiento tiene que decir, sin importar el título. */
  contenido: string;
  /** La norma que lo exige: la pone el código, no el modelo. */
  sustento: string;
  regimen?: Regimen[];
  objeto?: ObjetoDeContratacion[];
  /** Solo es exigible si se cumple esto, y tiene que verse en el texto. */
  si?: string;
}

const SELECCION: Regimen[] = ['seleccion'];
const MENOR: Regimen[] = ['menor_8uit'];

export const EXIGIBLES: ContenidoExigible[] = [
  // ── En los dos regímenes: artículo 46 de la Ley (al que remite el 227.1
  // del Reglamento para los contratos menores).
  {
    id: '1.2.2/a',
    control: '1.2.2',
    contenido: 'La finalidad pública de la contratación.',
    sustento: 'numeral 46.1 del artículo 46 de la Ley',
  },
  {
    id: '1.2.3/a',
    control: '1.2.3',
    contenido: 'El objetivo de la contratación: qué se busca obtener y para qué. No hacen falta objetivos específicos por separado.',
    sustento: 'numeral 46.1 del artículo 46 de la Ley',
  },
  {
    id: '2.1.1/a',
    control: '2.1.1',
    contenido: 'Qué bien, servicio o consultoría se contrata y su alcance (en bienes, con sus cantidades).',
    sustento: 'numeral 46.4 del artículo 46 de la Ley',
    // En obras, el requerimiento se plasma en el expediente técnico o en
    // los objetivos funcionales (46.4), que son otro documento.
    objeto: ['bienes', 'servicios', 'consultoria_obras'],
  },

  // ── Procedimiento de selección: contenido mínimo del 44.2.
  {
    id: '3.1.1/a',
    control: '3.1.1',
    contenido: 'La propuesta de modalidad de pago (suma alzada, precios unitarios u otra de las previstas).',
    sustento: 'literal c) del numeral 44.2 del artículo 44 del Reglamento',
    regimen: SELECCION,
  },
  {
    id: '3.2.1/a',
    control: '3.2.1',
    contenido: 'La propuesta de sistema de entrega de la obra.',
    sustento: 'literal c) del numeral 44.2 del artículo 44 y numeral 158.1 del artículo 158 del Reglamento',
    regimen: SELECCION,
    // En bienes y servicios es facultativo: «puede determinar» (art. 129).
    objeto: ['obras'],
  },
  {
    id: '3.3.1/a',
    control: '3.3.1',
    contenido: 'El plazo de entrega o de ejecución.',
    sustento: 'literal a) del numeral 44.2 del artículo 44 del Reglamento',
    regimen: SELECCION,
  },
  {
    id: '3.4.1/a',
    control: '3.4.1',
    contenido: 'El lugar de entrega o de prestación.',
    sustento: 'literal a) del numeral 44.2 del artículo 44 del Reglamento',
    regimen: SELECCION,
    objeto: ['bienes', 'servicios'],
  },

  {
    id: '2.2.3/a',
    control: '2.2.3',
    contenido: 'Los objetivos funcionales y los requerimientos de rendimiento o desempeño de la obra.',
    sustento: 'numeral 154.3 del artículo 154 del Reglamento',
    regimen: SELECCION,
    objeto: ['obras'],
    si: 'el sistema de entrega de la obra es distinto de solo construcción',
  },
  {
    id: '6.1.1/a',
    control: '6.1.1',
    contenido: 'La habilitación que una norma exige para la actividad que se contrata.',
    sustento: 'literal a) del numeral 72.3 del artículo 72 del Reglamento',
    regimen: SELECCION,
    si: 'la norma que exige esa habilitación aparece en el requerimiento o en los precedentes',
  },

  // ── Contratos menores: lo que el propio capítulo pide en el requerimiento.
  {
    // «Una habilitación obligatoria cuya ausencia se confirma queda Omitida.»
    id: '6.1.1/b',
    control: '6.1.1',
    contenido: 'La habilitación que una norma exige para la actividad que se contrata.',
    sustento: 'numeral 227.1 del artículo 227 del Reglamento y la norma sectorial que exige la habilitación',
    regimen: MENOR,
    si: 'la norma que exige esa habilitación aparece en el requerimiento o en los precedentes',
  },
  {
    id: '3.10.1/a',
    control: '3.10.1',
    contenido: 'La cláusula de solución de controversias.',
    sustento: 'numeral 227.5 del artículo 227 del Reglamento y literal c) del artículo 60 de la Ley',
    regimen: MENOR,
  },
  {
    id: '3.11.3/a',
    control: '3.11.3',
    contenido: 'La cláusula anticorrupción y antisoborno.',
    sustento: 'numeral 227.5 del artículo 227 del Reglamento y literal b) del artículo 60 de la Ley',
    regimen: MENOR,
  },
  {
    id: '3.11.3/b',
    control: '3.11.3',
    contenido: 'La cláusula de resolución de contrato por incumplimiento, con las causales de resolución.',
    sustento: 'numerales 227.5 del artículo 227 y 229.3 del artículo 229 del Reglamento y literal d) del artículo 60 de la Ley',
    regimen: MENOR,
  },
  {
    id: '3.6.1/a',
    control: '3.6.1',
    contenido: 'La cláusula de garantías.',
    sustento: 'numeral 227.5 del artículo 227 del Reglamento y literal a) del artículo 60 de la Ley',
    regimen: MENOR,
    si: 'el requerimiento prevé un pago anticipado',
  },
];

const POR_ID = new Map(EXIGIBLES.map((e) => [e.id, e]));
export const exigiblePorId = (id: string): ContenidoExigible | undefined => POR_ID.get(id.trim());

/**
 * Lo exigible de un control en esta contratación. Sin régimen u objeto
 * indicado, lo que depende de ellos no se exige: no se puede afirmar.
 */
export function exigiblesDe(
  control: string,
  regimen: Regimen | null | undefined,
  objeto: ObjetoDeContratacion | null | undefined,
): ContenidoExigible[] {
  return EXIGIBLES.filter(
    (e) =>
      e.control === control &&
      (!e.regimen || (!!regimen && e.regimen.includes(regimen))) &&
      (!e.objeto || (!!objeto && e.objeto.includes(objeto))),
  );
}

/** Un control que el requerimiento no trata y que no es exigible en esta etapa. */
export interface SiNoLoTrata {
  estado: Extract<EstadoDelControl, 'no_verificable' | 'no_corresponde'>;
  motivo: string;
  falta?: string;
}

/**
 * Los que no se pueden descartar sin otro documento o dato: «Falta un
 * documento o dato decisivo. Indicar qué evidencia se necesita». Los demás
 * son facultativos y, si no están, no se activan: «No aplica».
 */
const HACE_FALTA: Record<string, string> = {
  '1.1.1': 'el documento que identifica al área usuaria',
  '1.1.2': 'el POI aprobado',
  '1.1.3': 'el Cuadro Multianual de Necesidades (CMN)',
  '1.3.1': 'el sustento de la necesidad',
  '2.1.1': 'el documento que define el alcance de la obra',
  '2.1.2': 'los datos de la inversión (Banco de Inversiones)',
  '2.1.3': 'el expediente técnico o los estudios de origen y su aprobación',
  '2.2.1': 'las especificaciones técnicas, los términos de referencia o el expediente técnico completos',
  '2.2.2': 'los términos de referencia o el expediente técnico completos',
  '2.2.4': 'los documentos que sustentan la disponibilidad física del terreno',
  '2.2.5': 'la norma sectorial, para saber si el objeto necesita un registro o autorización',
  '2.2.6': 'la naturaleza del bien, para saber si necesita condiciones de envase, embalaje, rotulado o transporte',
  '2.2.7': 'la naturaleza del objeto, para saber si corresponden garantía comercial, mantenimiento o repuestos',
  '2.2.11': 'las tareas y sus riesgos, para saber si corresponden el SCTR u otros seguros',
  '3.3.1': 'el régimen de la contratación y el documento que fija el plazo',
  '3.4.1': 'el documento que indica el lugar de entrega o ejecución',
  '3.11.2': 'el contrato y, en obras, el expediente técnico',
  '4.3.2': 'el documento que indica qué se presenta para el pago',
  '6.1.1': 'la norma sectorial, para saber si la actividad necesita una habilitación',
};

const EN_SELECCION: Record<string, SiNoLoTrata> = {
  '3.7.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión del requerimiento: la penalidad por mora se comprueba en las bases y en el contrato.',
    falta: 'las bases y la proforma del contrato',
  },
  '3.10.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión del requerimiento: la solución de controversias se comprueba en las bases y en el contrato.',
    falta: 'las bases y la proforma del contrato',
  },
  '3.11.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión del requerimiento: rige el mínimo del numeral 69.2 de la Ley, y el plazo se comprueba en el contrato.',
    falta: 'la proforma del contrato',
  },
  '3.11.3': {
    estado: 'no_verificable',
    motivo: 'No es una omisión del requerimiento: estas cláusulas se comprueban en el contrato.',
    falta: 'la proforma del contrato',
  },
  '4.2.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión del requerimiento: la conformidad (en obras, la recepción) se comprueba en el contrato.',
    falta: 'la proforma del contrato',
  },
  '4.3.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión del requerimiento: la forma de pago (en obras, la valorización) se comprueba en las bases y en el contrato.',
    falta: 'las bases (forma de pago) y la proforma del contrato',
  },
  '6.1.2': {
    estado: 'no_verificable',
    motivo: 'No es una omisión del requerimiento: hay que comprobar si la base estándar exige la experiencia del postor.',
    falta: 'la base estándar aplicable y las bases del procedimiento',
  },
};

const FACULTATIVO_229 = 'No se activa: en un contrato menor, pactar penalidades es facultativo (numeral 229.2 del Reglamento).';
const ORDEN_O_CONTRATO = 'la orden de compra o de servicio, o el contrato';

const EN_MENORES: Record<string, SiNoLoTrata> = {
  '3.3.1': {
    estado: 'no_verificable',
    motivo: 'El requerimiento no indica el plazo. Si tampoco dice cuándo inicia, corre desde el día siguiente de notificada la orden o de suscrito el contrato (numeral 228.5 del Reglamento).',
    falta: ORDEN_O_CONTRATO,
  },
  '3.7.1': { estado: 'no_corresponde', motivo: FACULTATIVO_229 },
  '3.7.2': { estado: 'no_corresponde', motivo: FACULTATIVO_229 },
  '3.11.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión: rige el mínimo del numeral 69.2 de la Ley.',
    falta: ORDEN_O_CONTRATO,
  },
  '4.2.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión: la conformidad se rige por el artículo 144 del Reglamento (numeral 229.4). Falta comprobar qué área la otorga.',
    falta: ORDEN_O_CONTRATO,
  },
  '4.3.1': {
    estado: 'no_verificable',
    motivo: 'No es una omisión: el pago se rige por el artículo 67 de la Ley (numeral 229.4 del Reglamento). Falta comprobar sus condiciones.',
    falta: ORDEN_O_CONTRATO,
  },
};

/** En obras no se puede descartar sin las bases o el sustento del proyecto. */
const EN_OBRAS: Record<string, string> = {
  '2.2.9': 'el sustento de la necesidad de usar BIM (literal b del numeral 154.1 del Reglamento)',
  '3.9.2': 'el sistema de entrega y las bases: en solo construcción, el incentivo es obligatorio (artículo 162 del Reglamento)',
};

export function siNoLoTrata(
  control: string,
  regimen: Regimen | null | undefined,
  objeto?: ObjetoDeContratacion | null,
): SiNoLoTrata {
  const propio = regimen === 'menor_8uit' ? EN_MENORES[control] : EN_SELECCION[control];
  // Sin régimen indicado no se afirma qué norma lo completa.
  if (propio && regimen) return propio;
  const falta =
    HACE_FALTA[control] ??
    (regimen !== 'menor_8uit' && (objeto === 'obras' || (objeto === 'consultoria_obras' && control === '2.2.9')) ? EN_OBRAS[control] : undefined) ??
    (propio ? 'el régimen de la contratación y el contrato' : undefined);
  return falta
    ? { estado: 'no_verificable', motivo: 'El requerimiento no lo trata, y falta un dato para saber si corresponde.', falta }
    : { estado: 'no_corresponde', motivo: 'No se activa: es facultativo y no se encontró en el requerimiento.' };
}

/** «Omisión de…», «No se indica…»: títulos de algo que falta. */
export const DICE_QUE_FALTA =
  /^(?:omisi[óo]n|omite|falta|ausencia|carencia|inexistencia|incompletitud|no (?:se )?(?:indica|precisa|establece|consigna|define|regula|incluye|contempla|especifica|señala))/i;

/** La conformidad y el pago: su detalle se completa después del requerimiento. */
const SE_COMPLETA_DESPUES = new Set(['4.2.1', '4.3.1', '4.3.2']);

/** Además de lo que falta, el título dice que algo está mal o no se entiende. */
const TAMBIEN_ESTA_MAL =
  /contradic|contrari|contravien|coheren|inconsisten|ambig|confus|clari|imprecis|precisi[óo]n|indefini|indebid|incorrect|err[óo]ne|improceden|ilegal|exced|excesiv|supera|mayor (?:a|al|que)|ajen[oa]|distint[oa]|excluye|exclusi[óo]n|condiciona/i;

/**
 * ¿La observación solo dice que falta detalle sobre la conformidad o el
 * pago? No procede en esta etapa (César, 01/12/2026). En el CPA 008-2026
 * salía «Omisión de procedimiento de subsanación…» con el Pronunciamiento
 * N° 155-2026, que revisa unas bases ya integradas que no seguían la
 * proforma: es otra etapa.
 */
export const soloFaltaDetalle = (control: string | undefined, titulo: string): boolean =>
  !!control && SE_COMPLETA_DESPUES.has(control) && DICE_QUE_FALTA.test(titulo.trim()) && !TAMBIEN_ESTA_MAL.test(titulo);

/**
 * ¿Pide pasar a días calendario un plazo de pago en días hábiles? La Ley
 * lo fija en días hábiles (67.3). En el CPA 008-2026, el auditor observó
 * «diez días hábiles» como contrario a ese mismo numeral (01/12/2026). Las
 * valorizaciones de obra tienen su propio plazo, y no se tocan.
 */
export function confundeLosDiasDePago(h: {
  control?: string;
  titulo: string;
  extracto_literal: string;
  descripcion: string;
  recomendacion: string;
}): boolean {
  if (h.control !== '4.3.1' || !/d[íi]as\s+h[áa]biles/i.test(h.extracto_literal)) return false;
  if (/valorizaci/i.test(`${h.titulo} ${h.extracto_literal} ${h.descripcion}`)) return false;
  // Si la recomendación conserva los días hábiles, el problema es otro.
  return /d[íi]as\s+calendario/i.test(h.recomendacion) && !/d[íi]as\s+h[áa]biles/i.test(h.recomendacion);
}

/** «La cuantía de la contratación asciende a S/ 250,000.00». */
const DICE_LA_CUANTIA = /(?:cuant[íi]a|valor (?:estimado|referencial))[^.;]{0,120}?S\/\.?\s*\d/i;

/**
 * ¿Dice que el monto de la experiencia pasa el tope (3 veces la cuantía, o
 * el 25 % para las MYPE) sin que el documento traiga la cuantía? En un TDR
 * de traslado de valores (14/12/2026) observó que S/ 50,000.00 para las MYPE
 * era «el 50 % de la cuantía», y S/ 100,000.00 no era la cuantía, sino la
 * experiencia que se pide a los demás.
 */
export function topeSinCuantia(h: { control?: string; titulo: string; descripcion: string }, documento: string): boolean {
  if (h.control !== '6.1.2' || DICE_LA_CUANTIA.test(documento)) return false;
  return /cuant[íi]a/i.test(h.descripcion) && /exced|supera|tope|l[íi]mite|mayor (?:a|al|que)|m[áa]ximo/i.test(h.titulo) && /monto|factura|25\s*%|veces/i.test(`${h.titulo} ${h.descripcion}`);
}

/**
 * ¿Dice que la suma alzada, los precios unitarios o las tarifas no son una
 * modalidad de pago, sino un «sistema de contratación» o de entrega? Así se
 * llamaban con la Ley N° 30225. Los artículos 130 y 161 del Reglamento
 * vigente los llaman modalidades de pago, y A-LexIA pidió corregir un
 * requerimiento que lo decía bien (14/12/2026).
 */
export function niegaLaModalidadDePago(h: { titulo: string; extracto_literal: string; descripcion: string; recomendacion: string }): boolean {
  const modalidad = /suma\s+alzada|precios\s+unitarios|esquema\s+mixto|tarifas/i;
  return (
    /modalidad\s+de\s+pago/i.test(`${h.titulo} ${h.extracto_literal}`) &&
    modalidad.test(`${h.extracto_literal} ${h.descripcion}`) &&
    /sistema\s+de\s+(?:entrega|contrataci[óo]n)/i.test(h.recomendacion)
  );
}

/** El problema está en lo que la cláusula dice, no en lo que le falta. */
const ESTA_MAL_LO_QUE_DICE =
  /contradic|incoheren|inconsisten|contrari|contravien|indebid|ilegal|improceden|incorrect|err[óo]ne|exced|excesiv|desproporcion|restri[cn]|exclu|supera|mayor (?:a|al|que)|ajen[oa]|distint[oa]|direcciona/i;

const DICE_QUE_NO_ESTA =
  /\bno (?:se )?(?:ha(?:n)? )?(?:precis|indic|establec|consign|defin|regul|incluy|inclu[íi]d|contempl|especific|señal|detall|desarroll|fij|describ)|\bomit|\bomisi[óo]n|\bsin (?:precisar|indicar|establecer|consignar|definir|regular|especificar|señalar|detallar|desarrollar|fijar|describir)|\bcarec|\bausencia/i;

/** El título dice que algo falta, y no que lo escrito esté mal. */
export const diceQueAlgoFalta = (titulo: string, extracto: string): boolean =>
  // Un campo vacío o una nota de llenado se ven en lo que sí se leyó.
  !estaSinCompletar(extracto) && DICE_QUE_FALTA.test(titulo.trim()) && !ESTA_MAL_LO_QUE_DICE.test(titulo);

/**
 * Con páginas sin leer, ¿lo que se observa podría estar en ellas?
 *
 * Una omisión sin cláusula ya no se mostraba, pero una unida a otra
 * cláusula sí. En una LP abreviada de obras (01-2026, Huancavelica,
 * 01/12/2026) se observó que no se precisaban los adelantos, a partir de
 * un documento para valorizar que los nombra. El numeral 3.3.15, en la
 * página 48, que no se leyó, fija el adelanto directo en 10 %.
 */
export function dependeDeLoNoLeido(h: {
  titulo: string;
  extracto_literal: string;
  descripcion: string;
  solicitud?: string;
}): boolean {
  if (diceQueAlgoFalta(h.titulo, h.extracto_literal)) return true;
  if (estaSinCompletar(h.extracto_literal) || ESTA_MAL_LO_QUE_DICE.test(h.titulo)) return false;
  // «Ambigüedad en…», «Deficiencia en…»: lo dice el fundamento. Si se pide
  // modificar o suprimir, el problema es lo que está escrito.
  return /^(?:precisar|ampliar|incorporar)$/.test(h.solicitud ?? '') && DICE_QUE_NO_ESTA.test(h.descripcion);
}

/** El estado del control si lo único que se dijo fue eso. */
export function detallePorCompletar(
  control: string,
  regimen: Regimen | null | undefined,
  objeto?: ObjetoDeContratacion | null,
): SiNoLoTrata {
  return {
    estado: 'no_verificable',
    motivo: 'El requerimiento no desarrolla todo el detalle. En esta etapa no es una observación: se completa y se comprueba después.',
    falta: siNoLoTrata(control, regimen, objeto).falta,
  };
}

/**
 * Un campo vacío, una nota de llenado o un ejemplo sin adaptar no acredita
 * que el contenido esté (César, 01/12/2026).
 */
export function estaSinCompletar(t: string): boolean {
  return (
    /\[\s*(?:consignar|indicar|detallar|describir|completar|precisar|señalar|establecer|incluir|insertar|colocar|especificar|explicar|de ser el caso|de corresponder|nota\b|importante|\.{2,}|…|_+|x{2,}|\s*\])/i.test(t) ||
    /_{4,}|\.{6,}|…{2,}|\bx{4,}\b/i.test(t) ||
    /^\W*(?:ejemplos?(?: de redacci[óo]n)?\s*(?:\d+\s*)?:|por ejemplo\b|nota\s*:|importante (?:para la entidad|:))/i.test(t) ||
    /esta nota debe ser eliminada|podr[íi]a (?:consignarse|considerarse|establecerse) lo siguiente/i.test(t)
  );
}
