/**
 * Lo que el usuario cambia o añade en una evaluación de bases: «Editar
 * propuesta» y «Añadir consulta» del prototipo de César (pantalla de
 * bases, 05/12/2026).
 *
 * Mismo criterio que en la evaluación del requerimiento
 * (`requerimiento/guardar-observaciones.ts`): el hallazgo de la IA no se
 * pisa; su edición se guarda aparte (`result.ediciones`) y se puede volver
 * al original. Lo que añade el usuario va en `result.propias`. La
 * pantalla, el Word y el pliego de consultas leen la lista ya combinada
 * (`conLoDelUsuario`).
 *
 * Las funciones `aplicar…` son puras: se prueban sin base.
 */
import type { CamposEditablesDeBases, HallazgoBases, ResultadoBases } from './tipos';

/** Los hallazgos con las ediciones aplicadas y, al final, los del usuario. */
export function conLoDelUsuario(r: Pick<ResultadoBases, 'hallazgos' | 'ediciones' | 'propias'>): HallazgoBases[] {
  const editados = r.hallazgos.map((h) => {
    const e = r.ediciones?.[h.id];
    return e ? conCampos(h, e.campos) : h;
  });
  return [...editados, ...(r.propias ?? [])];
}

/** El resultado tal como lo ven la pantalla y el Word. */
export function resultadoConLoDelUsuario<R extends ResultadoBases>(r: R): R {
  return { ...r, hallazgos: conLoDelUsuario(r) };
}

function conCampos(h: HallazgoBases, c: Partial<CamposEditablesDeBases>): HallazgoBases {
  return {
    ...h,
    ...(c.titulo !== undefined ? { titulo: c.titulo } : {}),
    ...(c.severidad !== undefined ? { severidad: c.severidad } : {}),
    ...(c.analisis !== undefined ? { analisis: c.analisis } : {}),
    ...(c.paraLaEntidad !== undefined ? { paraLaEntidad: c.paraLaEntidad } : {}),
    paraElProveedor: {
      tipo: c.tipoDeSolicitud ?? h.paraElProveedor.tipo,
      solicitud: c.solicitud ?? h.paraElProveedor.solicitud,
    },
    editado: true,
  };
}

/** Lo que pide la pantalla para añadir una consulta u observación. */
export interface DatosDePropia extends CamposEditablesDeBases {
  /** «Sección General» o el capítulo, como lo muestra la pantalla. */
  seccion: string;
  numeral: string;
  pagina: string;
  enLasBases: string;
  norma: string;
}

export function crearPropia(d: DatosDePropia, id: string): HallazgoBases {
  const general = d.seccion === 'Sección General';
  return {
    id,
    tipo: d.tipoDeSolicitud === 'consulta' ? 'inconsistencia' : 'exigencia_no_prevista',
    severidad: d.severidad,
    titulo: d.titulo.trim(),
    seccion: general ? 'General' : 'Específica',
    capitulo: general ? '' : d.seccion,
    numeral: d.numeral.trim(),
    ...(d.pagina.trim() ? { pagina: d.pagina.trim() } : {}),
    enLasBases: d.enLasBases.trim(),
    analisis: d.analisis.trim(),
    norma: d.norma.trim(),
    paraElProveedor: { tipo: d.tipoDeSolicitud, solicitud: d.solicitud.trim() },
    paraLaEntidad: d.paraLaEntidad.trim(),
    origen: 'usuario',
    avisos: [],
  };
}

export function aplicarPropiaNueva(r: ResultadoBases, h: HallazgoBases): ResultadoBases {
  return { ...r, propias: [...(r.propias ?? []), h] };
}

/**
 * Cambia un hallazgo: si es de la IA, guarda la edición (el original
 * queda); si lo añadió el usuario, lo cambia. `null` si el id no existe.
 */
export function aplicarEdicion(
  r: ResultadoBases,
  hid: string,
  campos: Partial<CamposEditablesDeBases>,
  ahora = new Date(),
): ResultadoBases | null {
  if ((r.propias ?? []).some((h) => h.id === hid)) {
    return { ...r, propias: (r.propias ?? []).map((h) => (h.id === hid ? { ...conCampos(h, campos), editado: undefined } : h)) };
  }
  if (!r.hallazgos.some((h) => h.id === hid)) return null;
  const previa = r.ediciones?.[hid]?.campos ?? {};
  return { ...r, ediciones: { ...(r.ediciones ?? {}), [hid]: { campos: { ...previa, ...campos }, editadoEn: ahora.toISOString() } } };
}

/** Borra lo añadido por el usuario, o la edición de un hallazgo de la IA (vuelve al original). */
export function aplicarBorrado(r: ResultadoBases, hid: string): ResultadoBases | null {
  if ((r.propias ?? []).some((h) => h.id === hid)) return { ...r, propias: (r.propias ?? []).filter((h) => h.id !== hid) };
  if (r.ediciones?.[hid]) {
    const { [hid]: _quitada, ...resto } = r.ediciones;
    return { ...r, ediciones: resto };
  }
  return null;
}
