/**
 * El encargo de los dos formatos que cubren varios: consultoría de obra
 * (seis) y mantenimiento vial (tres). Aquí se decide cuál es, para que la
 * generación, la vista previa y lo evidente no lo hagan cada uno a su modo.
 */
import { detectarEncargo, esEncargo, preguntaDelEncargo as preguntaDeObra, type Encargo } from './consultoria-de-obra';
import { CONCURSO, esEncargoDeConcurso, esFormatoDeConcurso } from './concurso-arquitectonico';
import { detectarEncargoVial, ENCARGOS_VIALES, esEncargoVial, type EncargoVial } from './encargo-vial';
import type { PlantillaRequerimiento } from './plantilla-tipos';

export type CualquierEncargo = Encargo | EncargoVial;

type Formato = Pick<PlantillaRequerimiento, 'id' | 'objeto'>;
export const esFormatoVial = (p: Pick<Formato, 'id'>) => /mantenimiento-vial/.test(p.id);

/** La opción del formato donde se elige, si la tiene. */
export function opcionDelEncargo(p: Formato): 'tipo_consultoria' | 'encargo_vial' | null {
  return p.objeto === 'consultoria_obras' ? 'tipo_consultoria' : esFormatoVial(p) ? 'encargo_vial' : null;
}

/** El que eligió la persona o, si no, el que dicen el nombre y el relato. */
export function encargoDe(p: Formato, opciones: Record<string, string>, denominacion: string, relato = ''): CualquierEncargo | null {
  const id = opcionDelEncargo(p);
  if (!id) return null;
  const elegido = opciones[id];
  if (id === 'encargo_vial') return esEncargoVial(elegido) ? elegido : detectarEncargoVial(denominacion, relato);
  if (esEncargo(elegido)) return elegido;
  const e = detectarEncargo(denominacion, relato);
  // El concurso solo admite el diseño, con formulación o sin ella (135.1).
  return esFormatoDeConcurso(p) && !esEncargoDeConcurso(e) ? null : e;
}

/** La pregunta del asistente: la del encargo si ya se sabe cuál es. */
export function preguntaDelEncargo(tipo: { id: string; pregunta: string; control: string }, denominacion: string): { pregunta: string; control: string } {
  if (tipo.id === 'P13') {
    const e = detectarEncargo(denominacion);
    return esEncargoDeConcurso(e) ? { pregunta: CONCURSO[e].pregunta, control: CONCURSO[e].cuidado } : tipo;
  }
  if (tipo.id !== 'P07') return preguntaDeObra(tipo, denominacion);
  const e = detectarEncargoVial(denominacion);
  return e ? { pregunta: ENCARGOS_VIALES[e].pregunta, control: ENCARGOS_VIALES[e].cuidado } : tipo;
}
