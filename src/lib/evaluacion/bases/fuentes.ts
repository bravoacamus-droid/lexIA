/**
 * Las fuentes que cita una observación y su orden.
 *
 * Aparte de `biblioteca.ts` porque la pantalla también las usa, y aquella
 * trae consigo la búsqueda y el modelo, que no van al navegador.
 */

export type TipoDeFuente =
  | 'ley'
  | 'reglamento'
  | 'bases_estandar'
  | 'resolucion_tce'
  | 'acuerdo_sala_plena'
  | 'opinion'
  | 'pronunciamiento'
  | 'informe_vicio_nulidad'
  | 'dictamen'
  | 'directiva';

/**
 * El número con que se cita un documento. Varias directivas se guardaron con
 * el nombre de su archivo («directiva0001_2025ef5401», «Directiva del PAC»)
 * y así salían en la columna de la norma: su número oficial está en el
 * título (14/12/2026).
 */
export function numeroQueSeCita(numero: string | null | undefined, titulo: string | null | undefined, tipo?: string): string {
  const n = (numero || titulo || '').replace(/\s+\(Tribunal de Contrataciones\)$/, '').trim();
  if (tipo !== 'directiva') return n;
  const oficial = /Directiva\s+N\s*[.°ºo]*\s*\d{2,4}-\d{4}-(?:PER[ÚU]\s+COMPRAS|[\w./-]*\w)/i;
  return (oficial.exec(titulo ?? '') ?? oficial.exec(n))?.[0] ?? n;
}

/** El orden de César. Una fuente inferior no deja sin efecto a una superior. */
export const JERARQUIA: TipoDeFuente[] = [
  'ley',
  'reglamento',
  'bases_estandar',
  'resolucion_tce',
  'acuerdo_sala_plena',
  'opinion',
  'pronunciamiento',
  'informe_vicio_nulidad',
  'dictamen',
  'directiva',
];

export const NOMBRE_DE_FUENTE: Record<TipoDeFuente, string> = {
  ley: 'Ley',
  reglamento: 'Reglamento',
  bases_estandar: 'Bases estándar',
  resolucion_tce: 'Resolución del Tribunal',
  acuerdo_sala_plena: 'Acuerdo de Sala Plena',
  opinion: 'Opinión del OECE',
  pronunciamiento: 'Pronunciamiento del OECE',
  informe_vicio_nulidad: 'Informe de vicio de nulidad del OECE',
  dictamen: 'Dictamen del OECE',
  directiva: 'Directiva',
};

/** Una fuente de la biblioteca citada en una observación. */
export interface FuenteCitada {
  tipo: TipoDeFuente;
  /** «Resolución N° 5325-2026-TCP-S6», «numeral 55.3 del artículo 55 del Reglamento…». */
  numero: string;
  /** El documento de la biblioteca, para poder abrirlo. */
  documentId: string;
  /** Qué establece, aplicado al problema. */
  criterio: string;
}

export function ordenar(fuentes: FuenteCitada[]): FuenteCitada[] {
  return [...fuentes].sort((a, b) => JERARQUIA.indexOf(a.tipo) - JERARQUIA.indexOf(b.tipo));
}

/** De qué rango es un trozo de la norma que escribió el modelo. */
export function rangoDe(trozo: string): number {
  if (/reglamento|decreto supremo n[°º]?\s*0?09-2025/i.test(trozo)) return JERARQUIA.indexOf('reglamento');
  if (/\bley\b/i.test(trozo)) return JERARQUIA.indexOf('ley');
  if (/bases? est[áa]ndar/i.test(trozo)) return JERARQUIA.indexOf('bases_estandar');
  if (/resoluci[óo]n/i.test(trozo)) return JERARQUIA.indexOf('resolucion_tce');
  if (/sala plena/i.test(trozo)) return JERARQUIA.indexOf('acuerdo_sala_plena');
  if (/opini[óo]n/i.test(trozo)) return JERARQUIA.indexOf('opinion');
  if (/pronunciamiento/i.test(trozo)) return JERARQUIA.indexOf('pronunciamiento');
  if (/\bIVN\b|vicio de nulidad/i.test(trozo)) return JERARQUIA.indexOf('informe_vicio_nulidad');
  if (/dictamen/i.test(trozo)) return JERARQUIA.indexOf('dictamen');
  if (/directiva/i.test(trozo)) return JERARQUIA.indexOf('directiva');
  return JERARQUIA.indexOf('bases_estandar');
}
