/**
 * Qué se encarga en un mantenimiento vial, y lo que su nombre ya dice.
 *
 * POR QUÉ EXISTE
 *
 * Las bases estándar separan tres casos y a cada uno le dan sus plazos y su
 * forma de pago: solo el plan de gestión vial, solo la prestación del
 * mantenimiento, o los dos. La v5 de César (15/12/2026) los trata como tres
 * rutas. Aquí todo salía como si fuera ejecución: a quien solo contrataba el
 * plan, el documento le mandaba ejecutar las partidas de un expediente que
 * todavía no existe y pagar cada mes.
 *
 * El plan de gestión vial ES el diseño de la operación y mantenimiento de una
 * vía (numerales 129.d y 148.3 del Reglamento). Todo se propone para
 * confirmar; si el nombre no lo dice, se pregunta.
 */
export type EncargoVial = 'plan' | 'ejecucion' | 'plan_y_ejecucion';

interface DatosDelEncargoVial {
  nombre: string;
  /** Lo que hay que preguntar y lo que hay que cuidar (v5 de César, 15/12/2026). */
  pregunta: string;
  cuidado: string;
  pautas: string[];
}

const SITUACION_ACTUAL =
  'Como mínimo se describe la situación actual de la vía por tramo: progresivas, superficie, deterioros, fecha y fuente del diagnóstico (bases estándar de mantenimiento vial). Lo que no conste va como [Pendiente: …].';
const DEL_PLAN =
  'El plan de gestión vial contiene como mínimo las actividades, la periodicidad, el cronograma y los costos para alcanzar el nivel de servicio (numeral 148.1 del Reglamento). La Entidad tiene hasta veinte días hábiles para aprobarlo u observarlo, y el contratista hasta veinte días para subsanar (numeral 148.4).';
const DE_LA_PRESTACION =
  'La prestación se controla por tramo: actividad, unidad, metrado, frecuencia y nivel de servicio, con la forma de medirlo. Cada valorización se sustenta con el informe de ejecución, los metrados, el registro fotográfico y los controles de calidad.';

export const ENCARGOS_VIALES: Record<EncargoVial, DatosDelEncargoVial> = {
  plan: {
    nombre: 'plan de gestión vial',
    pregunta: '¿Se encargará el levantamiento complementario y qué producto aprobará la Entidad?',
    cuidado: 'El plan es lo que se contrata: no exigir que ya exista ni pedir que se ejecuten sus partidas.',
    pautas: [
      'El producto es el plan. No se le pide al contratista ejecutar el mantenimiento, ni valorizaciones mensuales, ni maquinaria para ejecutarlo. Los plazos y los pagos van por entregable.',
      DEL_PLAN,
      SITUACION_ACTUAL,
      'Se distingue la información que entrega la Entidad (inventario vial, tránsito, antecedentes) de la que debe levantar el contratista.',
    ],
  },
  ejecucion: {
    nombre: 'prestación del mantenimiento vial',
    pregunta: '¿Qué tramos tienen cambios desde el diagnóstico y cómo se medirá el cumplimiento?',
    cuidado: 'Cruzar progresivas, longitudes, partidas y niveles de servicio. Descartar que corresponda obra.',
    pautas: [
      'El servicio se ejecuta según un plan de gestión vial o expediente del servicio que ya existe y se adjunta. No se le pide al contratista elaborarlo.',
      DE_LA_PRESTACION,
      SITUACION_ACTUAL,
    ],
  },
  plan_y_ejecucion: {
    nombre: 'plan de gestión vial y prestación del mantenimiento',
    pregunta: '¿Desde qué hito se ejecuta cada tramo y qué actividades iniciales están autorizadas?',
    cuidado: 'Separar plazos y pagos del plan y del mantenimiento, sin pagar dos veces el mismo producto.',
    pautas: [
      'Son dos componentes: el plan de gestión vial y la prestación del mantenimiento. Cada uno con sus entregables, su plazo, su personal y sus pagos; el plan no se valoriza como mantenimiento.',
      'La prestación empieza con la aprobación del plan, salvo las actividades iniciales que el área usuaria autorice expresamente. No se cita como aprobado un plan que recién se va a elaborar.',
      DEL_PLAN,
      DE_LA_PRESTACION,
      SITUACION_ACTUAL,
    ],
  },
};

export const esEncargoVial = (v: string | null | undefined): v is EncargoVial => !!v && Object.hasOwn(ENCARGOS_VIALES, v);

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const VIA = '(?:vial(?:es)?|caminos?|carreteras?|trochas?|corredor(?:es)? vial(?:es)?|vias? (?:departamental|vecinal|nacional|no pavimentad|pavimentad|urban)\\w*|carpeta de rodadura)';
const CUIDAR = '(?:mantenimiento|conservacion)';
const MANTENIMIENTO_DE_VIA = new RegExp(`\\b${CUIDAR}\\b[^.;:]{0,60}\\b${VIA}\\b|\\b${CUIDAR} (?:periodico|rutinario)\\b[^.;]{0,60}\\btramos?\\b`);
const PLAN = '(?:plan(?:es)? de (?:gestion(?: y conservacion)? vial|(?:mantenimiento|conservacion) (?:vial|rutinario|periodico|de (?:la |las |los |el )?(?:camino|carretera|via|red)))|plan(?:es)? viales? de (?:mantenimiento|conservacion)|diseno de la operacion y(?:/o)? (?:el )?mantenimiento|manual de operacion y mantenimiento)';
/** El plan como referencia («conforme al plan…», «no incluye el diseño…»): no se encarga. */
const PLAN_DE_REFERENCIA = new RegExp(`\\b(?:conforme|segun|de acuerdo|en el marco|en base|previst\\w+|contenid\\w+|establecid\\w+|no (?:se )?(?:incluy|comprend)\\w+)\\b[^.;,]{0,30}${PLAN}(?:[^.;,]{0,20}(?:aprobad|vigente)\\w*)?`, 'g');
const EJECUTAR = `(?:la |el |su |del? )?(?:posterior )?(?:(?:ejecucion|prestacion|servicio)(?: del?)?(?: servicio de)? (?:el |la )?)?${CUIDAR}`;
const LOS_DOS = new RegExp(`${PLAN}[^.;]{0,80}?(?:,| y| e| mas| con) ${EJECUTAR}|\\b${CUIDAR}\\b[^.;]{0,200}(?:,| y| e| incluy\\w+| que incluye| con) (?:la )?(?:elaboracion|formulacion|diseno) del? ${PLAN}`);

/** ¿Es el servicio de mantenimiento de una vía, o su plan? No lo que solo lo acompaña. */
export function esMantenimientoVial(texto: string): boolean {
  const s = plano(texto);
  // «Alquiler de maquinaria para el mantenimiento de caminos» es un alquiler.
  if (/^(?:contratacion (?:del?|de la|de un) )?(?:servicio de )?(?:alquiler|arrendamiento|transporte|suministro|adquisicion|compra|capacitacion|locacion)\b/.test(s)) return false;
  if (new RegExp(PLAN).test(s.replace(PLAN_DE_REFERENCIA, ' ')) && /\bvial|camino|carretera|\bvias?\b/.test(s)) return true;
  // Ni elaborar su expediente ni contratar a su responsable técnico: eso es
  // una consultoría o una persona, no el mantenimiento.
  if (/\bconsultor|(?:elaboracion|formulacion|actualizacion) (?:del?|de los) (?:expediente|estudio|ficha)|(?:responsable|asistente) tecnic|\b(?:residente|inspector)\b/.test(s)) return false;
  return MANTENIMIENTO_DE_VIA.test(s);
}

/** En el relato: «el contratista elaborará el plan de gestión vial». */
function encargaElPlan(relato: string): boolean {
  return plano(relato.replace(/¿[^?]*\?/g, ' '))
    .split(/[.;\n]/)
    .some((f) => new RegExp(`\\b(?:elabor|formul|disen|prepar|inclu|comprend)\\w*[^.;]{0,50}${PLAN}`).test(f) && !/\bya\b|\bcontamos\b|cuenta con|\bno (?:se )?(?:inclu|comprend|elabor|requier)|aprobado (?:con|mediante|por)|existente/.test(f));
}

/** Qué se encarga, si se sabe. La supervisión del mantenimiento no es ninguno de los tres. */
export function detectarEncargoVial(denominacion: string, relato = ''): EncargoVial | null {
  const s = plano(denominacion).replace(PLAN_DE_REFERENCIA, ' ');
  if (/supervis|inspeccion del/.test(s)) return null;
  if (LOS_DOS.test(s)) return 'plan_y_ejecucion';
  if (new RegExp(PLAN).test(s)) return 'plan';
  // «Gestión y conservación por niveles de servicio» suele incluir el plan,
  // pero el nombre no lo dice: se pregunta.
  const porNiveles = /\bgestion\b[^.;]{0,40}conservacion|\bmejoramiento y conservacion|conservacion[^.;]{0,20} por niveles de servicio/.test(s);
  if (encargaElPlan(relato)) return 'plan_y_ejecucion';
  return !porNiveles && esMantenimientoVial(denominacion) ? 'ejecucion' : null;
}

/** «Rutinario», «Periódico» o los dos, si se dijo. */
export function tipoDeMantenimiento(texto: string): string | null {
  const s = plano(texto);
  const cual = (p: string) => new RegExp(`\\b${CUIDAR}\\b[^.;:]{0,40}\\b${p}`).test(s);
  const [rutinario, periodico] = [cual('rutinari'), cual('periodic')];
  return rutinario && periodico ? 'Rutinario y periódico' : rutinario ? 'Rutinario' : periodico ? 'Periódico' : null;
}

/** «L=12.852 km», «longitud = 18+500 km», «de 12.5 km». Con dos longitudes distintas, ninguna. */
export function longitudEn(texto: string): string | null {
  const t = texto.replace(/\s+/g, ' ');
  const N = '(\\d{1,4}(?:[.,+]\\d{1,3})?)';
  const re = new RegExp(`(?:\\bL(?:ong(?:itud)?)?(?:\\s+total)?(?:\\s+de)?\\s*[.:=-]*\\s*|\\bde\\s+)${N}\\s*(?:km|kil[oó]metros)\\b|\\b${N}\\s*(?:km|kil[oó]metros)\\s+de\\s+longitud`, 'giu');
  const halladas = new Map<number, string>();
  for (const m of t.matchAll(re)) {
    // «A 5 km de la ciudad» no lleva «de» antes; «18+500» son 18.500 km.
    const crudo = (m[1] ?? m[2]).replace('+', '.');
    const n = Number(crudo.replace(',', '.'));
    if (n > 0) halladas.set(n, crudo);
  }
  return halladas.size === 1 ? `${[...halladas.values()][0]} km` : null;
}

/** La vía que nombra la denominación, con su artículo: «el camino vecinal Uno – Dos». */
export function viaEn(denominacion: string): string | null {
  const t = denominacion.replace(/\s+/g, ' ').trim();
  const m = /(?<!\p{L})(caminos?\s+(?:vecinal|rural|departamental)(?:es)?|carreteras?|trochas?|corredor(?:es)?\s+vial(?:es)?|red(?:es)?\s+vial(?:es)?|v[ií]as?\s+(?:departamental|vecinal|nacional)(?:es)?)(?!\p{L})/iu.exec(t);
  if (!m) return null;
  const via = t
    .slice(m.index)
    .replace(/[,;.\s(–-]*(?:con\s+una?\s+|con\s+)?(?:\bL\s*[.:=-]+\s*|\blong(?:itud)?(?:\s+total)?(?:\s+de)?\s*[.:=-]*\s*)\d+(?:[.,+]\d+)?\s*(?:km|kil[oó]metros)\b\.?(?:\s+de\s+longitud)?\s*\)?/iu, (x) => (x.endsWith(')') && !x.includes('(') ? ')' : ''))
    .replace(/["”»'\s.,;:–-]+$/, '');
  // «Mantenimiento de caminos vecinales» no dice cuál.
  if (via.length < m[0].length + 6) return null;
  const nombre = m[1].toLowerCase();
  const plural = /^(?:caminos|carreteras|trochas|corredores|redes|v[ií]as)\b/.test(nombre);
  const articulo = /^(?:camino|corredor)/.test(nombre) ? (plural ? 'los' : 'el') : plural ? 'las' : 'la';
  return `${articulo} ${nombre}${via.slice(m[1].length)}`;
}

/** Palabras de obra en el nombre de un servicio: conviene descartarla. */
export function podriaSerObra(denominacion: string): string | null {
  const s = plano(denominacion);
  if (/niveles de servicio|gestion\W+(?:de )?mejoramiento/.test(s)) return null;
  return /\b(rehabilitacion|mejoramiento|reconstruccion|construccion|pavimentacion|ampliacion)\b/.exec(s)?.[1] ?? null;
}
