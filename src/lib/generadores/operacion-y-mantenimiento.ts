/**
 * Los dos contratos que incluyen operar y mantener un activo.
 *
 * 1. La obra que el contratista diseña, construye, opera y mantiene (literal
 *    c del numeral 158.1 del Reglamento; ruta DCOM de la v5 de César). Su
 *    formato de diseño y construcción «solo cubre una parte»: faltaban el
 *    período, los niveles de servicio y el estado en que se devuelve.
 * 2. La gestión de instalaciones (literales d y e del artículo 129; rutas
 *    GPL, GEJ y GMI): solo el diseño, solo la prestación, o los dos. César:
 *    «crear un formato específico. La unidad de análisis es el activo o
 *    sistema de la instalación».
 *
 * No depende de las plantillas: lo usa la pantalla.
 */
import { esMantenimientoVial } from './encargo-vial';
import type { PlantillaRequerimiento } from './plantilla-tipos';

export const ID_OBRA_CON_OPERACION = 'ps-obras-con-operacion';
export const ID_INSTALACIONES = 'ps-gestion-instalaciones';
export const esObraConOperacionFormato = (p: Pick<PlantillaRequerimiento, 'id'>) => p.id === ID_OBRA_CON_OPERACION;
export const esFormatoDeInstalaciones = (p: Pick<PlantillaRequerimiento, 'id'>) => p.id === ID_INSTALACIONES;

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const MEDIBLE =
  'Cada nivel de servicio lleva su indicador con unidad, cómo se mide, cada cuánto y con qué registro. Un nivel sin forma de medirse no se escribe como exigencia: va como [Pendiente: …]. No se deducen cifras ni penalidades de los ejemplos del formato.';
const DEL_DISENO =
  'El diseño de la operación y mantenimiento contiene como mínimo las actividades, la periodicidad, el cronograma y los costos para alcanzar el nivel de servicio (numeral 148.1 del Reglamento).';

// ── La obra con operación y mantenimiento ─────────────────────────────

export const OBRA_CON_OPERACION = {
  pregunta: '¿Durante qué período debe operar el activo y en qué estado se devolverá?',
  pautas: [
    'Son tres componentes: diseño, construcción, y operación y mantenimiento. Cada uno con su alcance, su plazo, su personal, sus entregables y sus pagos.',
    'La operación y mantenimiento la hace el mismo contratista durante el período que fija la Entidad, considerando la vida útil del activo (numeral 158.1 del Reglamento). Si el período no consta, va como [Pendiente: …]: no se propone uno.',
    `${DEL_DISENO} El contratista lo presenta antes de la recepción total de la obra, para que la Entidad lo apruebe (numeral 148.2).`,
    MEDIBLE,
    'Se dice en qué estado se devuelve el activo al terminar: condición, vida útil remanente, repuestos, documentación y capacitación.',
  ],
};

const DISENA_CONSTRUYE_Y_OPERA =
  /\b(?:diseno|expediente tecnico)\b[^.;:]{0,60}?\b(?:construccion|ejecucion)\b(?! de (?:la )?(?:operacion|gestion)| del (?:servicio|mantenimiento))[^.;:]{0,60}?\boperacion\b[^.;:]{0,20}?\bmantenimiento\b/;

/** «Diseño, construcción, operación y mantenimiento del hospital…». */
export function esObraConOperacion(texto: string): boolean {
  const s = plano(texto);
  if (/supervis|^(?:servicio de )?consultoria/.test(s)) return false;
  const m = DISENA_CONSTRUYE_Y_OPERA.exec(s);
  // «…y capacitación en operación y mantenimiento» no es operarla.
  return !!m && !/capacitacion|manual|puesta en|\bplan de/.test(m[0]);
}

// ── La gestión de instalaciones ───────────────────────────────────────

export type EncargoDeInstalaciones = 'diseno_gestion' | 'gestion' | 'diseno_y_gestion';

const SITUACION =
  'Como mínimo se describe la situación actual de la edificación o infraestructura (bases estándar de gestión de instalaciones): por activo o sistema, su ubicación, estado, fallas y criticidad, con la fecha y la fuente. Lo que no conste va como [Pendiente: …].';
const POR_ACTIVO =
  'La prestación se organiza por activo o sistema: actividad, frecuencia, ventana de atención, nivel de servicio y constancia. Se valoriza al finalizar cada mes, salvo que las bases fijen otro periodo (numeral 149.1 del Reglamento).';
const ACCESOS =
  'Se fijan las reglas de acceso, la seguridad física, la ciberseguridad y la custodia de los bienes de la Entidad que usará el contratista.';

export const ENCARGOS_DE_INSTALACIONES: Record<EncargoDeInstalaciones, { nombre: string; pregunta: string; cuidado: string; pautas: string[] }> = {
  diseno_gestion: {
    nombre: 'diseño de la gestión de instalaciones',
    pregunta: '¿Qué debe resolver el diseño y qué información levantará el consultor del servicio?',
    cuidado: 'Es un encargo de diseño: no solicitar la operación efectiva de las instalaciones.',
    pautas: [
      'El producto es el diseño de la gestión. No se le pide al contratista operar ni mantener, ni valorizaciones mensuales. Los plazos y los pagos van por entregable.',
      DEL_DISENO,
      SITUACION,
      'Se distingue la información que entrega la Entidad (inventario, planos, historial de fallas) de la que debe levantar el contratista, y se dice con qué criterios se aprueba el diseño.',
    ],
  },
  gestion: {
    nombre: 'gestión de instalaciones',
    pregunta: '¿Qué indisponibilidad se admite y con qué registro se acredita la atención?',
    cuidado: 'Cada indicador lleva unidad, fuente, periodicidad y responsable. Precisar si es operación, mantenimiento o ambos.',
    pautas: ['El servicio se presta según un diseño de la gestión que ya existe y se adjunta. No se le pide al contratista elaborarlo.', POR_ACTIVO, MEDIBLE, SITUACION, ACCESOS],
  },
  diseno_y_gestion: {
    nombre: 'diseño y ejecución de la gestión de instalaciones',
    pregunta: '¿Qué servicio debe continuar durante la transición y cuándo empieza la medición?',
    cuidado: 'Separar plazos y pagos del diseño y de la prestación, sin pagar dos veces la etapa inicial.',
    pautas: [
      'Son dos componentes: el diseño de la gestión y su ejecución. Cada uno con sus entregables, su plazo, su personal y sus pagos.',
      'Se dice cómo se pasa del diseño a la prestación, qué servicio no puede interrumpirse y desde cuándo se exige cada indicador. No se cita como aprobado un diseño que recién se va a elaborar.',
      DEL_DISENO,
      POR_ACTIVO,
      MEDIBLE,
      SITUACION,
      ACCESOS,
    ],
  },
};

export const esEncargoDeInstalaciones = (v: string | null | undefined): v is EncargoDeInstalaciones => !!v && Object.hasOwn(ENCARGOS_DE_INSTALACIONES, v);

const OPERAR = 'operacion (?:y(?:/o)?|e|,) ?(?:el )?mantenimiento';
const GESTION = '(?:gestion (?:integral |especializada |tecnica )*de (?:las |sus )?instalaciones|facilit(?:y|ies) management)';
/** El activo que se opera es una edificación o una infraestructura (129.e), no un equipo suelto. */
const ACTIVO =
  '(?:infraestructura|instalaciones|edifici|edificacion|sedes?\\b|locales?\\b|hospital|centros?\\b|plantas?\\b|aeropuerto|aerodromo|terminal|estadio|coliseo|complejo|colegio|institucion educativa|museo|teatro|biblioteca|tuneles?\\b|puentes?\\b|puerto|muelle|penal|establecimiento|sistemas? de (?:agua|alcantarillado|saneamiento|riego)|represa|presa\\b)';
const OPERAR_UN_ACTIVO = `${OPERAR} (?:integral )?(?:de |del )(?:la |las |los |el )?${ACTIVO}`;
const DISENO = `(?:diseno|plan|manual) (?:de |del )(?:la |el )?(?:servicio (?:especializado )?de )?(?:${GESTION}|${OPERAR})`;
const LOS_DOS = new RegExp(
  `\\bdiseno (?:y|e) (?:la )?(?:ejecucion|prestacion|implementacion) |${DISENO}[^.;]{0,120}?(?:,| y| e) (?:la |su )?(?:ejecucion|prestacion|implementacion|puesta en marcha)|(?:${GESTION}|${OPERAR})[^.;]{0,160}?\\b(?:inclu\\w+|con) (?:el |su |la elaboracion de su |la elaboracion del )?diseno`,
);
const DISENO_DE_REFERENCIA = new RegExp(`\\b(?:conforme|segun|de acuerdo|en base)\\b[^.;,]{0,30}${DISENO}(?:[^.;,]{0,20}(?:aprobad|vigente)\\w*)?`, 'g');

/** ¿Es la gestión de una edificación o infraestructura, o su diseño? */
export function esGestionDeInstalaciones(texto: string): boolean {
  const s = plano(texto);
  if (/supervis|capacitacion|\bcursos?\b|expediente tecnico|software/.test(s)) return false;
  if (/^(?:contratacion (?:del?|de la|de un) )?(?:servicio de )?(?:alquiler|arrendamiento|transporte|suministro|adquisicion|compra|locacion)\b/.test(s)) return false;
  if (esObraConOperacion(texto) || esMantenimientoVial(texto)) return false;
  return new RegExp(`${GESTION}|${OPERAR_UN_ACTIVO}`).test(s);
}

/** Qué se encarga, si se sabe. */
export function detectarEncargoDeInstalaciones(denominacion: string, relato = ''): EncargoDeInstalaciones | null {
  if (!esGestionDeInstalaciones(denominacion)) return null;
  const s = plano(denominacion).replace(DISENO_DE_REFERENCIA, ' ');
  if (LOS_DOS.test(s)) return 'diseno_y_gestion';
  if (new RegExp(DISENO).test(s)) return 'diseno_gestion';
  // En el relato: «el contratista elaborará primero el diseño de la gestión».
  const loDisena = plano(relato.replace(/¿[^?]*\?/g, ' '))
    .split(/[.;\n]/)
    .some((f) => new RegExp(`\\b(?:elabor|formul|prepar|inclu|comprend)\\w*[^.;]{0,50}${DISENO}`).test(f) && !/\bya\b|contamos|cuenta con|\bno (?:se )?(?:inclu|comprend|elabor|requier)|aprobado/.test(f));
  return loDisena ? 'diseno_y_gestion' : 'gestion';
}

/** ¿Operar, mantener o las dos cosas? Solo si se dijo. */
export function alcanceDeLaGestion(texto: string): 'operacion' | 'mantenimiento' | 'operacion_y_mantenimiento' | null {
  const s = plano(texto);
  const [opera, mantiene] = [/\boperacion\b/.test(s), /\bmantenimiento\b/.test(s)];
  if (/operacion (?:y\/o|o) (?:el )?mantenimiento/.test(s)) return null;
  return opera && mantiene ? 'operacion_y_mantenimiento' : opera ? 'operacion' : mantiene ? 'mantenimiento' : null;
}
