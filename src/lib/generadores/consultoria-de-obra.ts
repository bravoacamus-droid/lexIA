/**
 * Qué se encarga en una consultoría de obra, y lo que su nombre ya dice.
 *
 * POR QUÉ EXISTE
 *
 * El formato de César cubre seis encargos —formular, diseñar, formular y
 * diseñar, y supervisar cada cosa— y medio documento depende de cuál sea:
 * el cuadro de la descripción, el sistema de entrega, los incentivos, los
 * anexos, el pago y la responsabilidad. Su v5 (15/12/2026) lo trata como la
 * primera decisión. Aquí se preguntaba siempre, aunque la denominación
 * dijera «Supervisión de la ejecución de la obra…», y mientras tanto el
 * documento salía sin el cuadro del encargo y con apartados de otro.
 *
 * Todo se propone para confirmar. Si el nombre no lo dice o admite dos
 * lecturas, no se elige nada: se pregunta, como antes.
 */
import { clasificarObra, NOMBRE_ESPECIALIDAD, RD_ESPECIALIDADES } from '@/lib/evaluacion/especialidades-de-obra';

export type Encargo =
  | 'formulacion'
  | 'expediente'
  | 'formulacion_diseno'
  | 'supervision_expediente'
  | 'supervision_obra'
  | 'supervision_diseno_construccion';

interface DatosDelEncargo {
  nombre: string;
  /** «Consignar: …», con las palabras del formato. */
  objetoDeLaExperiencia: string;
  /** Lo que hay que preguntar y lo que hay que cuidar (v5 de César, 15/12/2026). */
  pregunta: string;
  cuidado: string;
  pautas: string[];
}

const FORMULAR = 'formulación de inversiones con componente edificación o infraestructura';
const DISENAR = 'elaboración de expedientes técnicos de obras';
const SUPERVISAR_DISENO = 'supervisión de la elaboración de expediente técnico de obra';
const SUPERVISAR_OBRA = 'supervisión de ejecución de obras';

const DE_SUPERVISION =
  'El plazo, el plantel y el presupuesto de la supervisión son propios: no se copian los del ejecutor ni los del proyectista.';

export const ENCARGOS: Record<Encargo, DatosDelEncargo> = {
  formulacion: {
    nombre: 'formulación de la inversión',
    objetoDeLaExperiencia: FORMULAR,
    pregunta: '¿Qué instrumento de inversión debe prepararse y qué estudios debe producir el consultor?',
    cuidado: 'No dar por hecha la viabilidad ni pedir un expediente técnico que todavía no existe.',
    pautas: [
      'El encargo termina con la formulación y evaluación de la inversión. No se le pide al consultor el expediente técnico ni se da por obtenida la viabilidad.',
      'Se indican el código de idea o CUI, la brecha, la población, el ámbito, las alternativas por estudiar y la información que falta.',
    ],
  },
  expediente: {
    nombre: 'elaboración del expediente técnico',
    objetoDeLaExperiencia: DISENAR,
    pregunta: '¿Qué estudios faltan o requieren actualización y quién valida los entregables de diseño?',
    cuidado: 'Verificar que la inversión sea viable y que el alcance no se aparte de lo aprobado.',
    pautas: [
      'El punto de partida es la inversión viable (ficha técnica o estudio de preinversión) o, en un saldo de obra, el expediente del contrato resuelto y el estado físico de la obra.',
      'Los entregables son los del expediente técnico: estudios básicos, memorias, planos, especificaciones técnicas, metrados, presupuesto y cronograma; cada uno con su revisión y su plazo de corrección.',
    ],
  },
  formulacion_diseno: {
    nombre: 'formulación y diseño',
    objetoDeLaExperiencia: `${FORMULAR} y ${DISENAR}`,
    pregunta: '¿Qué documento acreditará la viabilidad para autorizar el inicio del diseño?',
    cuidado: 'El diseño no empieza sin la viabilidad: separar las dos etapas, con sus plazos y pagos.',
    pautas: [
      'Son dos etapas vinculadas: la formulación y evaluación, y el expediente técnico. Cada una con sus productos, responsables, plazos, revisiones y pagos.',
      'El diseño solo comienza cuando la inversión obtiene la viabilidad; el documento lo dice expresamente y no anticipa ese resultado.',
    ],
  },
  supervision_expediente: {
    nombre: 'supervisión de la elaboración del expediente técnico',
    objetoDeLaExperiencia: SUPERVISAR_DISENO,
    pregunta: '¿Cómo se distribuirán las revisiones hasta la conformidad y qué entregas requieren coordinación entre especialidades?',
    cuidado: 'El plazo debe alcanzar para revisar también el último entregable del proyectista.',
    pautas: [
      'El expediente técnico es el producto que se supervisa, no un documento ya aprobado.',
      'Cada entregable del proyectista tiene su especialidad revisora, el plazo para observar, la subsanación y el informe del supervisor.',
      DE_SUPERVISION,
    ],
  },
  supervision_obra: {
    nombre: 'supervisión de la ejecución de la obra',
    objetoDeLaExperiencia: SUPERVISAR_OBRA,
    pregunta: '¿La supervisión comprenderá la liquidación y cuál es el calendario de recepción previsto?',
    cuidado: 'La supervisión debe cubrir hasta la recepción de la obra, con su propia estructura de costos.',
    pautas: [
      'Las actividades cubren el control de los frentes, partidas críticas, ensayos, hitos, valorizaciones y la recepción de la obra; la liquidación, solo si el área usuaria la incluye.',
      DE_SUPERVISION,
    ],
  },
  supervision_diseno_construccion: {
    nombre: 'supervisión del diseño y la construcción',
    objetoDeLaExperiencia: `${SUPERVISAR_DISENO} y ${SUPERVISAR_OBRA}`,
    pregunta: '¿Qué componentes se supervisarán y qué aprobación habilita cada frente?',
    cuidado: 'Separar la supervisión del diseño de la de la obra y justificar los equipos que se superpongan.',
    pautas: [
      'Se separan la revisión del diseño, la autorización para iniciar cada frente, el control de la obra y la recepción, con las responsabilidades de cada fase.',
      'No se cita como aprobado un expediente técnico que recién se va a elaborar.',
      DE_SUPERVISION,
    ],
  },
};

export const esEncargo = (v: string | null | undefined): v is Encargo => !!v && v in ENCARGOS;
export const esSupervision = (e: Encargo | null | undefined) => !!e && e.startsWith('supervision');

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Cómo empieza el nombre de una inversión (Invierte.pe): de ahí en adelante es el proyecto, no el encargo. */
const ACCION = '(?:mejoramiento|creaci[oó]n|construcci[oó]n|ampliaci[oó]n|recuperaci[oó]n|rehabilitaci[oó]n|instalaci[oó]n|renovaci[oó]n|remodelaci[oó]n|reparaci[oó]n|optimizaci[oó]n|reconstrucci[oó]n)';

/**
 * Parte la denominación en lo que se encarga y el proyecto.
 * «Supervisión de la ejecución de la obra: Mejoramiento de…» → el proyecto
 * empieza en «Mejoramiento».
 */
export function partirDenominacion(denominacion: string): { encargo: string; proyecto: string | null } {
  const t = denominacion.replace(/\s+/g, ' ').trim();
  // «Diseño y construcción» es el encargo, no el nombre de una obra.
  const re = new RegExp(`(?<![\\p{L}])${ACCION}(?![\\p{L}])`, 'giu');
  for (const m of t.matchAll(re)) {
    const antes = plano(t.slice(0, m.index));
    if (/(?:diseno|expediente tecnico|elaboracion|formulacion|ejecucion)(?: de obra)?\s*(?:,|y|e|\/)\s*(?:la )?$/.test(antes)) continue;
    // «Supervisión de la construcción del puente»: la obra, pero sin nombre propio.
    const suelta = /^construccion/.test(plano(m[0])) && /supervision (?:de )?la $/.test(`${antes} `);
    const proyecto = t
      .slice(m.index)
      .replace(/[,;.\s–-]*(?:\(?\s*(?:con\s+)?(?:c[oó]digo [uú]nico de inversi[oó]n(?:es)?|CUI)\b.*)$/i, '')
      .replace(/["”»'\s.,;:–-]+$/, '')
      .trim();
    return { encargo: t.slice(0, m.index), proyecto: suelta || proyecto.length < 20 ? null : proyecto };
  }
  return { encargo: t, proyecto: null };
}

// «Estudio definitivo» es como se llamaba al expediente técnico en proyectos viales.
const EXPEDIENTE = '(?:expedientes? tecnicos?|estudios? definitivos?)';

/** El encargo que nombra un texto corto, o null si no lo dice o caben dos. */
function leerEncargo(t: string): Encargo | null {
  const supervisa = /supervis/.test(t);
  if (supervisa) {
    const diseno = new RegExp(`supervis\\w*\\s+(?:de\\s+|del\\s+)?(?:la\\s+|el\\s+|los\\s+)?(?:servicio\\s+de\\s+)?(?:elaboracion|diseno|desarrollo|formulacion|${EXPEDIENTE})`).test(t);
    const ademasObra = new RegExp(`(?:diseno|${EXPEDIENTE})[^:;,]{0,30}?(?:\\s+(?:y|e)\\s+|\\s*[,/]\\s*)(?:de\\s+)?(?:la\\s+)?(?:supervision\\s+de\\s+)?(?:la\\s+)?(?:ejecucion|construccion|obra)`).test(t);
    if (diseno && ademasObra) return 'supervision_diseno_construccion';
    if (diseno) return /formulacion/.test(t) && !new RegExp(EXPEDIENTE).test(t) ? null : 'supervision_expediente';
    // Lo demás que se supervisa en este formato es una obra, si se la nombra.
    return /\bobras?\b|ejecucion|construccion/.test(t) ? 'supervision_obra' : null;
  }
  // «Formulación del expediente técnico» es como muchas entidades llaman a elaborarlo.
  const formula = new RegExp(`(?:formulacion|evaluacion)(?!\\s+(?:de|del)\\s+(?:el\\s+|los\\s+)?${EXPEDIENTE})|estudios? de pre-?inversion|\\bperfil(?:es)?\\b|fichas? tecnicas?\\b`).test(t);
  const disena = new RegExp(`${EXPEDIENTE}|\\bdiseno`).test(t);
  // Diseñar y además ejecutar no es una consultoría: es una obra.
  if (new RegExp(`(?:${EXPEDIENTE}|diseno)(?:\\s+de\\s+(?:la\\s+)?obra)?\\s*(?:,|y|e)\\s*(?:la\\s+)?(?:ejecucion|construccion)`).test(t)) return null;
  if (formula && disena) return 'formulacion_diseno';
  if (disena) return 'expediente';
  return formula ? 'formulacion' : null;
}

/**
 * El encargo, por la denominación; si no lo dice, por lo que se contó.
 *
 * En el relato solo valen las frases que piden hacerlo («elaborar el
 * expediente», «supervisar la obra»): «contamos con el expediente aprobado»
 * no encarga un expediente.
 */
export function detectarEncargo(denominacion: string, relato = ''): Encargo | null {
  const { encargo } = partirDenominacion(denominacion);
  const cabeza = plano(encargo);
  const porNombre = leerEncargo(cabeza);
  if (porNombre) return porNombre;
  // «Supervisión del mejoramiento de la I.E. …»: lo que sigue es la obra.
  if (/supervis\w*(?:\s+(?:de|del|de la|de obra|para|para la))?[\s:«"“]*$/.test(cabeza) && encargo.length < denominacion.trim().length) return 'supervision_obra';
  if (/supervis|expediente|diseno|formulacion/.test(cabeza)) return null;
  const r = plano(relato.replace(/¿[^?]*\?/g, ' '));
  const revisaDiseno = /supervis\w+\s+(?:de\s+)?(?:la\s+)?(?:elaboracion|diseno)/.test(r);
  const revisaObra = /supervis\w+\s+(?:de\s+)?(?:la\s+)?(?:ejecucion|obra|construccion)/.test(r);
  if (revisaDiseno || revisaObra) return !revisaObra ? 'supervision_expediente' : !revisaDiseno ? 'supervision_obra' : 'supervision_diseno_construccion';
  const disena = new RegExp(`\\b(?:elabor|desarroll|formul)\\w+\\s+(?:de\\s+|del\\s+)?(?:el\\s+|un\\s+|los\\s+)?${EXPEDIENTE}`).test(r);
  const formula = /\b(?:elabor|formul)\w+\s+(?:de\s+|del\s+)?(?:el\s+|la\s+|un\s+|una\s+)?(?:perfil|ficha tecnica|estudio de pre-?inversion|proyecto de inversion)/.test(r);
  return disena && formula ? 'formulacion_diseno' : disena ? 'expediente' : formula ? 'formulacion' : null;
}

// ── Lo que se escribe del proyecto ────────────────────────────────────

/** El CUI, si aparece uno solo. */
export function cuiEn(texto: string): string | null {
  const hallados = new Set([...texto.matchAll(/(?:\bCUI\b|c[oó]digo [uú]nico de inversi[oó]n(?:es)?)[^\d\n]{0,25}(\d{6,7})(?!\d)/gi)].map((m) => m[1]));
  return hallados.size === 1 ? [...hallados][0] : null;
}

/** «distrito de X, provincia de Y, departamento de Z», si se dice completa y una sola vez. */
export function ubicacionEn(texto: string): string | null {
  const N = "((?:(?:del?|la|las|los|el|y)\\s+){0,2}[\\p{Lu}][\\p{L}']*(?:\\s+(?:(?:del?|la|las|los|el|y)\\s+){0,2}[\\p{Lu}][\\p{L}']*){0,4})";
  const sep = '\\s*[,–-]?\\s*(?:y\\s+)?(?:de\\s+la\\s+|en\\s+la\\s+|del\\s+)?';
  const dep = '(?:[Dd]epartamento|DEPARTAMENTO|[Rr]egi[oó]n|REGI[OÓ]N)(?:\\s+(?:de|DE))?';
  const di = '(?:[Dd]istrito|DISTRITO)(?:\\s+(?:de|DE))?';
  const pr = '(?:[Pp]rovincia|PROVINCIA)(?:\\s+(?:de|DE))?';
  const limpio = texto.replace(/\s+/g, ' ');
  const hallados = new Set<string>();
  for (const m of limpio.matchAll(new RegExp(`${di}\\s*[,–-]?\\s*(?:y\\s+)?${pr}\\s*[,–-]?\\s*(?:y\\s+)?${dep}\\s+${N}`, 'gu'))) {
    hallados.add(`distrito, provincia y departamento de ${m[1]}`);
  }
  if (hallados.size === 0) {
    // Perezoso en los nombres: «Santa Rosa – PROVINCIA DE…» no se traga lo que sigue.
    const corto = N.replace('{0,4})', '{0,4}?)');
    for (const m of limpio.matchAll(new RegExp(`${di}\\s+${corto}${sep}${pr}\\s+${corto}${sep}${dep}\\s+${N}`, 'gu'))) {
      hallados.add(`distrito de ${m[1]}, provincia de ${m[2]}, departamento de ${m[3]}`);
    }
  }
  return hallados.size === 1 ? [...hallados][0].replace(/\s+CUI\b.*$/i, '').replace(/[.,;\s]+$/, '') : null;
}

/**
 * Las tipologías del listado, donde el nombre de la obra no deja duda. Con
 * las palabras de la RD. Las que dependen de un dato técnico (la categoría
 * de un hospital, el IMD de un camino) no están: las dice el área técnica.
 */
const TIPOLOGIAS: Array<[subespecialidad: string, obra: RegExp, tipologia: string]> = [
  ['Edificación educativa', /\b(?:inicial|primari[ao]|secundari[ao]|basica)\b/, 'Edificación para educación básica'],
  ['Edificación educativa', /universidad|universitari/, 'Edificación para educación superior'],
  ['Establecimientos de salud', /puesto de salud|posta medica|centro de salud/, 'Establecimiento de salud del primer nivel de atención'],
  ['Establecimientos o espacios deportivos', /estadio|coliseo/, 'Estadios deportivos y coliseos'],
  ['Establecimientos de seguridad y vigilancia', /comisaria/, 'Comisarías'],
  ['Establecimientos de seguridad y vigilancia', /bomberos/, 'Compañía de Bomberos'],
  ['Espacios públicos y recreacionales', /mercado/, 'Mercados'],
  ['Espacios públicos y recreacionales', /biblioteca/, 'Bibliotecas públicas'],
  ['Espacios públicos y recreacionales', /museo/, 'Museos'],
  ['Espacios públicos y recreacionales', /cementerio/, 'Cementerios'],
  ['Obras viales', /carretera/, 'Carreteras nacionales, departamentales y provinciales'],
  ['Obras viales', /\bpuentes?\b/, 'Puentes'],
  ['Vías urbanas', /\bpistas?\b|veredas?|ciclovia|carreteras? vecinal/, 'Pistas, veredas, ciclovías, puentes peatonales, puentes vehiculares urbanos, pasajes peatonales y carreteras vecinales'],
  ['Obras rurales (viales)', /adoquin|empedrado/, 'Pavimentación de calles con adoquín o empedrado'],
  ['Infraestructura para alcantarillado', /./, 'Infraestructura para sistemas de alcantarillado sanitario'],
  ['Infraestructura para drenaje pluvial', /./, 'Infraestructura para sistema de drenaje pluvial'],
  ['Infraestructura para encauzamiento', /defensas? ribere/, 'Defensas ribereñas'],
  ['Obras rurales (riego)', /riego tecnificado/, 'Sistemas de riego tecnificado'],
];

export interface ClaseDeLaObra {
  especialidad: string;
  /** null si el nombre toca varias de la misma especialidad. */
  subespecialidad: string | null;
  tipologia: string | null;
  motivo: string;
}

/**
 * La clasificación del artículo 157 que sale del nombre de la obra. Si toca
 * dos especialidades («agua potable y pistas») no se elige: decide la Entidad.
 */
export function claseDeLaObra(nombre: string): ClaseDeLaObra | null {
  const clases = clasificarObra(nombre);
  if (new Set(clases.map((c) => c.especialidad)).size !== 1) return null;
  const subs = new Set(clases.map((c) => c.subespecialidad));
  const t = plano(nombre);
  // El listado separa los caminos vecinales por su tráfico y los puentes por
  // su largo: eso no está en el nombre.
  const porTrafico = /caminos? vecinal/.test(t);
  const unica = subs.size === 1 && !porTrafico ? clases[0] : null;
  const nota = porTrafico
    ? ' La subespecialidad depende del tráfico: hasta 50 vehículos por día es «Obras rurales».'
    : unica && /^puente/.test(unica.por)
      ? ' Si el puente mide hasta 10 metros, es «Obras rurales».'
      : '';
  const tipos = unica ? new Set(TIPOLOGIAS.filter(([s, re]) => s === unica.subespecialidad && re.test(t)).map((x) => x[2])) : new Set<string>();
  return {
    especialidad: NOMBRE_ESPECIALIDAD[clases[0].especialidad],
    // El paréntesis es nuestro: el listado repite «Obras rurales» en cada especialidad.
    subespecialidad: unica ? unica.subespecialidad.replace(/\s*\(.*\)$/, '') : null,
    tipologia: tipos.size === 1 ? [...tipos][0] : null,
    motivo: `Por «${[...new Set(clases.map((c) => c.por))].join('», «')}» en el nombre de la obra, según el listado de la ${RD_ESPECIALIDADES}. Confírmala con el área técnica.${nota}`,
  };
}

/** La pregunta del asistente: la del encargo si ya se sabe cuál es. */
export function preguntaDelEncargo(tipo: { id: string; pregunta: string; control: string }, denominacion: string): { pregunta: string; control: string } {
  const e = tipo.id === 'P10' ? detectarEncargo(denominacion) : null;
  return e ? { pregunta: ENCARGOS[e].pregunta, control: ENCARGOS[e].cuidado } : tipo;
}
