/**
 * El proyecto de bases estándar 2027 (serie 8666162, 28 formatos,
 * vinculado a la RM N° 443-2026-EF/54) en la evaluación de bases.
 *
 * POR QUÉ
 *
 * César, 10/12/2026: «las bases que te enviaré a la fecha se encuentran
 * en proyecto, por lo que seguramente para el 2027 serán aprobadas con
 * unos pequeños cambios». Con ese proyecto trabajó el documento 19, que
 * pide usarlo «solo como referencia comparativa» mientras no se apruebe.
 *
 * Medido el mismo día: en los formatos 1 a 19 coinciden entre el 68 y el
 * 89 % de los párrafos con la serie vigente (7614342). Cotejar contra el
 * proyecto unas bases hechas con la vigente daría por faltas lo que la
 * Entidad tenía que poner. Por eso:
 *
 *   · Formatos 1 a 19: manda la vigente. Lo nuevo del proyecto se muestra
 *     aparte, como información, sin contarlo como observación
 *     (`novedades-proyecto.generado.json`).
 *   · Formatos 20 a 28 (bienes especializados, precalificación, gestión de
 *     instalaciones, contratos estandarizados): la vigente no los tiene.
 *     Antes salían cotejados con el formato más parecido. Ahora se cotejan
 *     con el proyecto, avisando que no está aprobado, y las reglas fijas
 *     son las del formato vigente equivalente.
 *
 * Cuando se apruebe, se genera la serie nueva como vigente
 * (`scripts/generar-bases-estandar.ts`) y este archivo sobra.
 */
import proyectoJson from './proyecto.generado.json';
import novedadesJson from './novedades-proyecto.generado.json';
import type { BasesEstandar } from './cotejo';

export const PROYECTO_2027 = {
  serie: '8666162',
  norma: 'RM N° 443-2026-EF/54',
  aviso:
    'Proyecto de bases estándar 2027 (serie 8666162, RM N° 443-2026-EF/54), aún no aprobado. La serie vigente no tiene este formato: el cotejo con el proyecto es referencial.',
};

export const FORMATOS_DEL_PROYECTO = proyectoJson as unknown as BasesEstandar[];

/** El formato vigente con las mismas reglas: objeto, topes del cuadro, doc 19. */
const EQUIVALENTE_VIGENTE: Record<string, string> = {
  'pe-20': 'be-1', // bienes especializados → LP para bienes
  'pe-21': 'be-5', // LP de obras con precalificación → LP de obras
  'pe-22': 'be-12', // consultoría de obra con precalificación
  'pe-23': 'be-14', // mantenimiento vial con precalificación
  'pe-24': 'be-8', // gestión de instalaciones → CP de servicios
  'pe-25': 'be-5',
  'pe-26': 'be-12',
  'pe-27': 'be-14',
  'pe-28': 'be-8',
};

export const esDelProyecto = (id: string) => id in EQUIVALENTE_VIGENTE;

/** El id con que se aplican las reglas que dependen del formato. */
export const idParaLasReglas = (id: string) => EQUIVALENTE_VIGENTE[id] ?? id;

/** Sin tildes, pero con mayúsculas: el nombre del procedimiento va en mayúsculas en la portada. */
const sinTildes = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ');

/**
 * El formato del proyecto que nombra la portada, si nombra uno que la
 * vigente no tiene. Solo por la portada: los textos de estos formatos se
 * parecen mucho a los vigentes (la LP de Obras con Precalificación a la LP
 * de Obras) y medirlos junto con ellos cambiaría cómo se identifican las
 * bases de siempre.
 *
 * En mayúsculas: las bases vigentes de bienes de ANIN (LP 2026) dicen en
 * una nota «en tanto se implemente el procedimiento de selección de
 * Licitación Pública para bienes especializados», y eso no las hace de
 * ese formato.
 */
export function formatoDelProyectoEnLaPortada(texto: string): string | null {
  const p = sinTildes(texto.slice(0, 3_000));
  const estandarizado = /CONTRATO ESTANDARIZADO|\bNEC\b|\bFIDIC\b/.test(p);
  const sufijo = (n: number) => `pe-${estandarizado ? n + 4 : n}`;
  if (/BIENES ESPECIALIZADOS/.test(p)) return 'pe-20';
  if (!/PRECALIFICACION|GESTION DE INSTALACIONES/.test(p)) return null;
  if (/GESTION DE INSTALACIONES/.test(p)) return sufijo(24);
  if (/MANTENIMIENTO VIAL/.test(p)) return sufijo(23);
  if (/CONSULTORIA DE OBRA/.test(p)) return sufijo(22);
  if (/OBRAS?\b/.test(p)) return sufijo(21);
  return null;
}

export interface NovedadesDelProyecto {
  /** Párrafos que el proyecto retoca (redacción, numeración). */
  cambiados: number;
  /** Párrafos que el proyecto trae y la vigente no. */
  nuevos: Array<{ apartado: string; texto: string }>;
}

const NOVEDADES = novedadesJson as unknown as Record<string, NovedadesDelProyecto>;

/** Lo que el proyecto 2027 cambia en ese formato vigente, si lo tiene. */
export const novedadesDelProyecto = (idVigente: string): NovedadesDelProyecto | undefined => NOVEDADES[idVigente];
