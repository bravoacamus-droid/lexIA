import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  ClipboardList,
  FileSearch,
  Info,
  Scale,
  ShieldAlert,
  UserCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { CAPITULOS, capituloDelHallazgo, type Capitulo } from '@/lib/evaluacion/requerimiento/indice-maestro';

/**
 * Cómo se presenta la revisión de un requerimiento: niveles de prioridad y
 * los seis capítulos del índice maestro de César (doc 18, 01/12/2026), que
 * reemplazan a los cinco bloques de su prototipo. Una sola fuente para la
 * pantalla y sus filtros.
 */

export type Severidad = 'critico' | 'alto' | 'medio' | 'bajo';

export const SEVERIDADES: Severidad[] = ['critico', 'alto', 'medio', 'bajo'];

export const SEVERIDAD: Record<
  Severidad,
  { nombre: string; icono: LucideIcon; pastilla: string; borde: string; activa: string; definicion: string }
> = {
  critico: {
    nombre: 'Crítico',
    icono: ShieldAlert,
    pastilla: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    borde: 'border-l-red-500',
    activa: 'ring-2 ring-red-500/60',
    definicion:
      'Evidencia directa de un defecto que puede impedir un paso esencial o afectar de manera determinante la participación, la comparación de ofertas o la ejecución.',
  },
  alto: {
    nombre: 'Alto',
    icono: AlertTriangle,
    pastilla: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
    borde: 'border-l-orange-500',
    activa: 'ring-2 ring-orange-500/60',
    definicion: 'Riesgo material de restricción, incumplimiento o controversia que requiere corrección o sustento antes de continuar.',
  },
  medio: {
    nombre: 'Medio',
    icono: AlertCircle,
    pastilla: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    borde: 'border-l-amber-500',
    activa: 'ring-2 ring-amber-500/60',
    definicion: 'Omisión o ambigüedad que puede producir interpretaciones distintas, con impacto acotado.',
  },
  bajo: {
    nombre: 'Bajo',
    icono: Info,
    pastilla: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
    borde: 'border-l-sky-500',
    activa: 'ring-2 ring-sky-500/60',
    definicion: 'Mejora de claridad o presentación que no cambia lo que debe acreditarse, cotizarse o ejecutarse.',
  },
};

/** Los seis capítulos del índice maestro (César, doc 18, 01/12/2026). */
export type IdDeBloque = Capitulo;

/**
 * La pregunta y el alcance de cada capítulo, como el recuadro que abre el
 * prototipo de César al elegir un bloque («¿Qué se está contratando?»). El
 * alcance resume los controles del capítulo en el documento 18.
 */
const DETALLE: Record<Capitulo, { pregunta: string; alcance: string; icono: LucideIcon }> = {
  1: {
    pregunta: '¿Qué se contrata, para qué y por qué?',
    alcance: 'Área usuaria, POI y Cuadro Multianual de Necesidades, denominación, finalidad pública, objetivos, justificación de la necesidad y antecedentes.',
    icono: FileSearch,
  },
  2: {
    pregunta: '¿Se describe con claridad y sin dirigirlo?',
    alcance:
      'Ítems, datos de la inversión, especificaciones o términos de referencia, actividades, metas, terreno, habilitaciones, garantía comercial, prestaciones accesorias, calidad, seguros, ensayos y anexos técnicos.',
    icono: ClipboardList,
  },
  3: {
    pregunta: '¿Cómo, cuándo y dónde se ejecuta, y con qué reglas?',
    alcance:
      'Modalidad de pago, sistema de entrega, plazos y cronograma, lugar, entregables, adelantos, penalidades, reajustes, incentivos, controversias, vicios ocultos, liquidación y cláusulas del contrato.',
    icono: CalendarClock,
  },
  4: {
    pregunta: '¿Cómo se comprueba el cumplimiento y cuándo corresponde pagar?',
    alcance: 'Obligaciones de la entidad, quién otorga la conformidad y en qué plazo, pruebas y protocolos, plazo de pago e intereses, y documentos para el pago.',
    icono: Scale,
  },
  5: {
    pregunta: '¿Lo que pone el contratista es necesario y proporcional?',
    alcance: 'RUC, RNP y CCI, infraestructura, herramientas y otras obligaciones, personal clave y no clave, y equipamiento no estratégico.',
    icono: Wrench,
  },
  6: {
    pregunta: '¿Qué debe acreditar el postor para calificar?',
    alcance:
      'Habilitación, experiencia del postor, calificaciones, experiencia y capacitación del personal clave, equipamiento e infraestructura estratégicos y consorcios. Vinculación con el objeto, proporcionalidad y forma de acreditarlo.',
    icono: UserCheck,
  },
};

export const BLOQUES: Array<{ id: IdDeBloque; nombre: string; pregunta: string; alcance: string; icono: LucideIcon }> = CAPITULOS.map((k) => ({
  id: k.n,
  nombre: `${k.n}. ${k.corto}`,
  ...DETALLE[k.n],
}));

/**
 * El capítulo de un hallazgo. Los de evaluaciones anteriores y los que
 * añade el usuario no traen control: van por su categoría.
 */
export const bloqueDe = capituloDelHallazgo;

export const NOMBRE_CATEGORIA: Record<string, string> = {
  direccionamiento_marca: 'Direccionamiento a marca',
  personal_desproporcionado: 'Personal desproporcionado',
  especificaciones_ambiguas: 'Especificaciones ambiguas',
  plazos_insustentables: 'Plazos insustentables',
  entregables_incompletos: 'Entregables incompletos',
  equipamiento_restrictivo: 'Equipamiento restrictivo',
  experiencia_restrictiva: 'Experiencia restrictiva',
  finalidad_publica_debil: 'Finalidad pública débil',
  requisito_no_previsto: 'Requisito no previsto',
  conformidad: 'Conformidad',
  forma_de_pago: 'Forma de pago',
  penalidades: 'Penalidades',
  garantias: 'Garantías',
  incoherencia: 'Incoherencia interna',
  otro: 'Otra condición',
};

export const NOMBRE_SOLICITUD = {
  modificar: 'Modificar',
  suprimir: 'Suprimir',
  ampliar: 'Ampliar',
  precisar: 'Precisar',
  incorporar: 'Incorporar',
} as const;

/** Sin tildes ni mayúsculas, para buscar. */
export const plegar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
