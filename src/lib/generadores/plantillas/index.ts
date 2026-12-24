/**
 * Registro de plantillas de requerimiento.
 *
 * César entregó 18 plantillas en dos familias: 3 para contrataciones
 * menores a 8 UIT y 15 para procedimientos de selección (de las cuales
 * llegaron 12; faltan tres de consultoría de obras). Aquí se van
 * incorporando conforme se codifican.
 *
 * El resto de la aplicación no debe importar las plantillas una por una:
 * pide por id o lista lo disponible, para que sumar una plantilla nueva
 * no obligue a tocar la interfaz ni las rutas.
 */
import type { PlantillaRequerimiento } from '../plantilla-tipos';
import { PLANTILLA_BIENES_GENERAL } from './bienes-general';
import { PLANTILLA_BIENES_ESTANDARIZADOS } from './bienes-estandarizados';
import { PLANTILLA_BIENES_COMPARACION_PRECIOS } from './bienes-comparacion-precios';
import { PLANTILLA_VASO_DE_LECHE } from './vaso-de-leche';
import { PLANTILLA_SERVICIOS_GENERAL } from './servicios-general';
import { PLANTILLA_SERVICIOS_COMPARACION_PRECIOS } from './servicios-comparacion-precios';
import { PLANTILLA_EXPERTOS_GERENTES } from './expertos-gerentes';
import { PLANTILLA_SERVICIOS_CONSULTORIA } from './servicios-consultoria';
import { PLANTILLA_MANTENIMIENTO_VIAL } from './mantenimiento-vial';
import { PLANTILLA_OBRAS_SOLO_CONSTRUCCION } from './obras-solo-construccion';
import { PLANTILLA_OBRAS_DISENO_CONSTRUCCION } from './obras-diseno-construccion';
import { PLANTILLA_CONSULTORIA_OBRAS } from './consultoria-obras';
import { PLANTILLA_UIT_EETT } from './uit-eett';
import { PLANTILLA_UIT_TDR } from './uit-tdr';
import { PLANTILLA_UIT_LOCADORES } from './uit-locadores';
import { PLANTILLA_CATALOGO_BIENES, PLANTILLA_CATALOGO_SERVICIOS } from './catalogo';
import { PLANTILLA_CONSULTORIA_MENOR } from './consultoria-menor';
import { PLANTILLA_OBRAS_CON_OPERACION } from './obras-con-operacion';
import { PLANTILLA_GESTION_INSTALACIONES } from './gestion-instalaciones';
import { PLANTILLA_CONCURSO_DISENO, PLANTILLA_CONCURSO_OBRA } from './concurso-arquitectonico';

const REGISTRO: PlantillaRequerimiento[] = [
  PLANTILLA_UIT_EETT,
  PLANTILLA_UIT_TDR,
  PLANTILLA_CONSULTORIA_MENOR,
  PLANTILLA_UIT_LOCADORES,
  PLANTILLA_BIENES_GENERAL,
  PLANTILLA_BIENES_ESTANDARIZADOS,
  PLANTILLA_VASO_DE_LECHE,
  PLANTILLA_BIENES_COMPARACION_PRECIOS,
  PLANTILLA_SERVICIOS_GENERAL,
  PLANTILLA_SERVICIOS_COMPARACION_PRECIOS,
  PLANTILLA_SERVICIOS_CONSULTORIA,
  PLANTILLA_MANTENIMIENTO_VIAL,
  PLANTILLA_EXPERTOS_GERENTES,
  PLANTILLA_CONSULTORIA_OBRAS,
  PLANTILLA_OBRAS_DISENO_CONSTRUCCION,
  PLANTILLA_OBRAS_SOLO_CONSTRUCCION,
  PLANTILLA_CONCURSO_DISENO,
  PLANTILLA_CONCURSO_OBRA,
  PLANTILLA_OBRAS_CON_OPERACION,
  PLANTILLA_GESTION_INSTALACIONES,
  PLANTILLA_CATALOGO_BIENES,
  PLANTILLA_CATALOGO_SERVICIOS,
];

/** Todas las plantillas disponibles hoy. */
export function listarPlantillas(): PlantillaRequerimiento[] {
  return REGISTRO;
}

export function obtenerPlantilla(id: string): PlantillaRequerimiento | null {
  return REGISTRO.find((p) => p.id === id) ?? null;
}

/** Etiquetas para la interfaz, sin cargar la plantilla entera. */
export function catalogoPlantillas(): Array<{
  id: string;
  familia: PlantillaRequerimiento['familia'];
  objeto: PlantillaRequerimiento['objeto'];
  titulo: string;
}> {
  return REGISTRO.map((p) => ({
    id: p.id,
    familia: p.familia,
    objeto: p.objeto,
    titulo: p.subtitulo,
  }));
}

export {
  PLANTILLA_UIT_EETT,
  PLANTILLA_UIT_TDR,
  PLANTILLA_UIT_LOCADORES,
  PLANTILLA_BIENES_GENERAL,
  PLANTILLA_BIENES_ESTANDARIZADOS,
  PLANTILLA_VASO_DE_LECHE,
  PLANTILLA_BIENES_COMPARACION_PRECIOS,
  PLANTILLA_SERVICIOS_GENERAL,
  PLANTILLA_SERVICIOS_COMPARACION_PRECIOS,
  PLANTILLA_SERVICIOS_CONSULTORIA,
  PLANTILLA_MANTENIMIENTO_VIAL,
  PLANTILLA_EXPERTOS_GERENTES,
  PLANTILLA_CONSULTORIA_OBRAS,
  PLANTILLA_OBRAS_DISENO_CONSTRUCCION,
  PLANTILLA_OBRAS_SOLO_CONSTRUCCION,
};
