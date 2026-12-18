/**
 * Las secciones de las bases que se eligen en la evaluación (César, doc 26,
 * 18/12/2026): «El botón CAPÍTULO III – REQUERIMIENTO debe dividirse en
 * dos: 1) CAPÍTULO III - requerimiento y 2) CAPÍTULO III - requisitos de
 * calificación, con la finalidad de tener más ordenado y de fácil
 * identificación cada parte de las bases. Asimismo, debe haber otro que no
 * se visualiza aquí: CAPÍTULO II – REQUISITOS DE ADMISIÓN».
 *
 * El modelo dice el capítulo de cada hallazgo; la parte dentro del capítulo
 * la decide el código con el control del índice maestro (los del 6 son los
 * requisitos de calificación, doc 18), el numeral o el título.
 */
import type { HallazgoBases } from './tipos';

export const SECCION_GENERAL = 'Sección General';
export const CAP_II_PROCEDIMIENTO = 'CAPÍTULO II — DEL PROCEDIMIENTO DE SELECCIÓN';
export const CAP_II_ADMISION = 'CAPÍTULO II — REQUISITOS DE ADMISIÓN';
export const CAP_III_REQUERIMIENTO = 'CAPÍTULO III — REQUERIMIENTO';
export const CAP_III_CALIFICACION = 'CAPÍTULO III — REQUISITOS DE CALIFICACIÓN';

const plano = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const romano = (cap: string): string | null => plano(cap).match(/capitulo\s+([ivx]+)\b/)?.[1] ?? null;

const esCapIII = (cap: string) => romano(cap) === 'iii' || (!romano(cap) && /requerimiento|requisitos de calificacion/.test(plano(cap)));
const esCapII = (cap: string) => romano(cap) === 'ii' || (!romano(cap) && /del procedimiento|requisitos de admision/.test(plano(cap)));

const CALIFICACION = /requisitos? de calificacion|capacidad legal|habilitacion|experiencia del postor|calificaciones del personal|formacion academica|experiencia del personal clave|capacitacion del personal clave|equipamiento estrategico|infraestructura estrategica|participacion (?:en|de) consorci/;
const ADMISION = /admision|presentacion obligatoria|documentos? para la admision|requisitos? de admision/;

function esDeCalificacion(h: Pick<HallazgoBases, 'capitulo' | 'control' | 'numeral' | 'titulo'>): boolean {
  if (/requisitos de calificacion/.test(plano(h.capitulo ?? ''))) return true;
  if (h.control?.trim().startsWith('6.')) return true;
  if (h.control?.trim()) return false;
  if (/^\s*3\.2(?:\.|\s|$)/.test(h.numeral ?? '')) return true;
  return CALIFICACION.test(plano(h.titulo ?? ''));
}

function esDeAdmision(h: Pick<HallazgoBases, 'capitulo' | 'numeral' | 'titulo'>): boolean {
  if (/requisitos de admision/.test(plano(h.capitulo ?? ''))) return true;
  if (/^\s*2\.2\.1(?:\.|\s|$)/.test(h.numeral ?? '')) return true;
  return ADMISION.test(plano(h.titulo ?? ''));
}

/** La sección donde cae el hallazgo: la General, o la parte del capítulo de la Específica. */
export function seccionDelHallazgo(h: Pick<HallazgoBases, 'seccion' | 'capitulo' | 'control' | 'numeral' | 'titulo'>): string {
  if (h.seccion === 'General') return SECCION_GENERAL;
  const cap = h.capitulo?.trim() || 'Sección Específica';
  if (esCapIII(cap)) return esDeCalificacion(h) ? CAP_III_CALIFICACION : CAP_III_REQUERIMIENTO;
  if (esCapII(cap)) return esDeAdmision(h) ? CAP_II_ADMISION : CAP_II_PROCEDIMIENTO;
  return cap;
}

/** Un capítulo revisado, en las secciones que le tocan: el II y el III se ven en dos partes. */
export function seccionesDelCapitulo(cap: string): string[] {
  if (esCapIII(cap)) return [CAP_III_REQUERIMIENTO, CAP_III_CALIFICACION];
  if (esCapII(cap)) return [CAP_II_PROCEDIMIENTO, CAP_II_ADMISION];
  return [cap];
}

const ROMANOS: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };

/** En el orden de las bases: la General, y luego cada capítulo y sus partes. */
export function ordenarSecciones(secciones: string[]): string[] {
  const clave = (s: string) => {
    if (s === SECCION_GENERAL) return 0;
    const n = ROMANOS[romano(s) ?? ''] ?? 50;
    const parte = s === CAP_II_ADMISION || s === CAP_III_CALIFICACION ? 0.5 : 0;
    return n + parte;
  };
  return [...new Set(secciones)].map((s, i) => ({ s, i })).sort((a, b) => clave(a.s) - clave(b.s) || a.i - b.i).map((x) => x.s);
}
