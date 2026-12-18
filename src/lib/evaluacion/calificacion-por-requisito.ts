/**
 * La calificación ordenada por requisito, y lo que no se califica según el
 * objeto (César, doc 26, 18/12/2026).
 *
 * POR REQUISITO
 *
 * «Dentro del botón de requisitos de calificación debe dividirse de acuerdo
 * a los requisitos de calificación (capacidad legal, experiencia del postor
 * en la especialidad, formación académica, experiencia del personal clave,
 * capacitación del personal clave, equipamiento estratégico,
 * infraestructura estratégica y participación de consorcio), dentro de cada
 * uno de estos requisitos recién deben analizarse a cada postor». La
 * pantalla mostraba un postor a la vez con todos sus requisitos.
 *
 * El grupo sale del nombre del requisito, que copia el de las Bases. El
 * orden de las reglas importa: «Experiencia efectiva mínima de 24 meses,
 * computados desde la colegiatura» es experiencia y no formación, aunque
 * diga «colegiatura».
 *
 * LO QUE NO SE CALIFICA EN OBRAS
 *
 * «En ejecución de obras y consultoría de obras no se evalúa el
 * equipamiento estratégico ni la infraestructura estratégica; solo se
 * evalúa en bienes, servicios y consultoría en general». En obras se
 * acredita para perfeccionar el contrato (Resolución N° 7757-2025-TCP-S1).
 * En la LP Abreviada de Obras 06-2026-MDM/CS-1 quedaba «Por decidir» el
 * equipamiento mínimo obligatorio de un postor que no lo adjuntó, y se le
 * pedía al comité decidir algo que no corresponde a esta etapa.
 */
import type { ClaseDeProcedimiento } from './procedimiento';

export type GrupoDeCalificacion =
  | 'capacidad_legal'
  | 'experiencia_postor'
  | 'formacion_academica'
  | 'experiencia_personal_clave'
  | 'capacitacion_personal_clave'
  | 'equipamiento'
  | 'infraestructura'
  | 'consorcio'
  | 'otros';

/** En el orden en que César los enumera. */
export const GRUPOS_DE_CALIFICACION: Array<{ id: GrupoDeCalificacion; titulo: string }> = [
  { id: 'capacidad_legal', titulo: 'Capacidad legal' },
  { id: 'experiencia_postor', titulo: 'Experiencia del postor en la especialidad' },
  { id: 'formacion_academica', titulo: 'Formación académica del personal clave' },
  { id: 'experiencia_personal_clave', titulo: 'Experiencia del personal clave' },
  { id: 'capacitacion_personal_clave', titulo: 'Capacitación del personal clave' },
  { id: 'equipamiento', titulo: 'Equipamiento estratégico' },
  { id: 'infraestructura', titulo: 'Infraestructura estratégica' },
  { id: 'consorcio', titulo: 'Participación en consorcio' },
  { id: 'otros', titulo: 'Otros requisitos de las Bases' },
];

const plano = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

const REGLAS: Array<[GrupoDeCalificacion, RegExp, RegExp?]> = [
  ['consorcio', /consorci/, /experiencia|capacidad legal|habilitacion/],
  ['capacitacion_personal_clave', /capacitacion/],
  ['experiencia_postor', /experiencia (?:\w+ ){0,3}postor|monto facturado|facturacion|facturado acumulado/],
  ['experiencia_personal_clave', /experiencia/],
  ['formacion_academica', /formacion|titulo profesional|grado academico|colegiatura|\btitulad|\bbachiller/],
  ['equipamiento', /equipamiento|maquinaria|\bequipos?\b|excavadora|volquete|vehiculos?\b/],
  ['infraestructura', /infraestructura|\blocal(?:es)?\b|almacen|instalaciones/],
  ['capacidad_legal', /habilitacion|capacidad legal|autorizacion|licencia|registro|inscripcion|\brnp\b|constancia de/],
];

export function grupoDeCalificacion(requisito: string): GrupoDeCalificacion {
  const t = plano(requisito);
  return REGLAS.find(([, si, no]) => si.test(t) && !no?.test(t))?.[0] ?? 'otros';
}

/** Ejecución de obras y consultoría de obras (César, doc 26). */
export function sinEquipamientoNiInfraestructura(clase: ClaseDeProcedimiento): boolean {
  return clase === 'obra' || clase === 'consultoria_obra';
}

export const MOTIVO_EN_OBRAS =
  'En ejecución de obras y consultoría de obras no se califica: se acredita para perfeccionar el contrato (Resolución N° 7757-2025-TCP-S1).';

/**
 * Separa de las exigencias de calificación las que no se califican por el
 * objeto. No van al modelo: su ficha no tendría nada que decidir.
 */
export function apartarPorObjeto<T extends { requisito: string }>(clase: ClaseDeProcedimiento, exigencias: T[]): { exigencias: T[]; apartadas: T[] } {
  if (!sinEquipamientoNiInfraestructura(clase)) return { exigencias, apartadas: [] };
  const fuera = (e: T) => {
    const g = grupoDeCalificacion(e.requisito);
    return g === 'equipamiento' || g === 'infraestructura';
  };
  return { exigencias: exigencias.filter((e) => !fuera(e)), apartadas: exigencias.filter(fuera) };
}
