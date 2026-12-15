/**
 * Plantilla: TÉRMINOS DE REFERENCIA de una consultoría menor a 8 UIT.
 *
 * POR QUÉ (César, 14/12/2026, respuesta 2)
 *
 * El formato de contratos menores tiene un solo Anexo 2 para todo servicio,
 * y una consultoría no es un mantenimiento: entrega un producto intelectual
 * (un estudio, un diagnóstico, un diseño) que se revisa y se valida. César
 * pidió usar el Anexo 2 «adecuado, pudiendo extraer algunas condiciones de la
 * estructura de procedimientos de selección». Se toman de la consultoría en
 * general solo las condiciones propias de una consultoría:
 *   · el entregable siempre va, porque es el producto mismo;
 *   · las accesorias son asistencia técnica y soporte metodológico, no
 *     mantenimiento preventivo ni soporte de equipos;
 *   · la conformidad se verifica con validaciones o revisiones del servicio
 *     de consultoría, no con pruebas «del bien»;
 *   · el plazo para respuestas entre las partes, de corresponder.
 *
 * Lo demás es el Anexo 2 tal cual. Se deriva en vez de copiarse: lo que César
 * corrija en el Anexo 2 o en la consultoría en general llega también aquí.
 * Sigue siendo contrato menor: se cobra y se revisa como tal.
 */
import type { PlantillaRequerimiento, Seccion } from '../plantilla-tipos';
import { PLANTILLA_UIT_TDR } from './uit-tdr';
import { PLANTILLA_SERVICIOS_CONSULTORIA } from './servicios-consultoria';

const copia = <T>(x: T): T => structuredClone(x);

function buscar(ss: Seccion[], id: string): Seccion {
  for (const s of ss) {
    if (s.id === id) return s;
    const hallada = s.subsecciones && buscarSiHay(s.subsecciones, id);
    if (hallada) return hallada;
  }
  throw new Error(`consultoria-menor: falta el apartado «${id}»`);
}
function buscarSiHay(ss: Seccion[], id: string): Seccion | undefined {
  try {
    return buscar(ss, id);
  } catch {
    return undefined;
  }
}
/** Un apartado de la consultoría en general, copiado para no tocar el original. */
const deLaConsultoria = (id: string) => copia(buscar(PLANTILLA_SERVICIOS_CONSULTORIA.secciones, id));

function adecuar(): Seccion[] {
  const secciones = copia(PLANTILLA_UIT_TDR.secciones);
  const reemplazar = (madre: Seccion, id: string, nueva: Seccion) => {
    const lista = madre.subsecciones ?? [];
    const i = lista.findIndex((s) => s.id === id);
    if (i < 0) throw new Error(`consultoria-menor: falta «${id}» en «${madre.id}»`);
    lista[i] = nueva;
  };

  // Accesorias de una consultoría.
  const accesorias = buscar(secciones, 'prestaciones_accesorias');
  reemplazar(accesorias, 'mantenimiento', deLaConsultoria('asistencia_tecnica'));
  reemplazar(accesorias, 'soporte_tecnico', deLaConsultoria('soporte_metodologico'));

  // El entregable es el producto: no se apaga. Se queda el medio de
  // presentación del Anexo 2 y se toma la instrucción de la consultoría.
  const entregables = buscar(secciones, 'entregables');
  entregables.condicion = undefined;
  const tabla = entregables.bloques.find((b) => b.clase === 'tabla' && b.id === 'entregables');
  const suya = deLaConsultoria('entregables').bloques.find((b) => b.clase === 'tabla' && b.id === 'entregables');
  if (tabla?.clase === 'tabla' && suya?.clase === 'tabla') tabla.instruccion = suya.instruccion;

  // Validaciones o revisiones del servicio de consultoría.
  const otras = buscar(secciones, 'otras_consideraciones');
  reemplazar(otras, 'verificaciones', deLaConsultoria('verificaciones'));

  // Plazo para respuestas entre las partes, de corresponder.
  const condiciones = buscar(secciones, 'condiciones_contratacion');
  const lista = condiciones.subsecciones ?? [];
  const i = lista.findIndex((s) => s.id === 'controversias');
  lista.splice(i < 0 ? lista.length : i + 1, 0, { ...deLaConsultoria('plazo_respuestas'), condicion: 'fija_plazo_respuestas' });

  return secciones;
}

export const PLANTILLA_CONSULTORIA_MENOR: PlantillaRequerimiento = {
  ...copia(PLANTILLA_UIT_TDR),
  id: 'uit-consultoria',
  objeto: 'consultoria_general',
  subtitulo: 'CONTRATACIÓN DE SERVICIOS DE CONSULTORÍA MENOR A 8 UIT',
  secciones: adecuar(),
};
