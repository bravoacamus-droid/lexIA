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
    definicion: 'Puede llevar a la nulidad o a la suspensión del procedimiento, o restringe la concurrencia.',
  },
  alto: {
    nombre: 'Alto',
    icono: AlertTriangle,
    pastilla: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
    borde: 'border-l-orange-500',
    activa: 'ring-2 ring-orange-500/60',
    definicion: 'Falta algo sustantivo o es ambiguo de forma que generará consultas u observaciones.',
  },
  medio: {
    nombre: 'Medio',
    icono: AlertCircle,
    pastilla: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    borde: 'border-l-amber-500',
    activa: 'ring-2 ring-amber-500/60',
    definicion: 'Detalle insuficiente o una ambigüedad menor que conviene precisar.',
  },
  bajo: {
    nombre: 'Bajo',
    icono: Info,
    pastilla: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
    borde: 'border-l-sky-500',
    activa: 'ring-2 ring-sky-500/60',
    definicion: 'Claridad, consistencia o redacción.',
  },
};

/** Los seis capítulos del índice maestro (César, doc 18, 01/12/2026). */
export type IdDeBloque = Capitulo;

const DETALLE: Record<Capitulo, { pregunta: string; icono: LucideIcon }> = {
  1: { pregunta: '¿Qué se contrata, para qué y por qué?', icono: FileSearch },
  2: { pregunta: '¿Se describe con claridad y sin dirigirlo?', icono: ClipboardList },
  3: { pregunta: 'Plazos, entregables, adelantos, penalidades y responsabilidad.', icono: CalendarClock },
  4: { pregunta: '¿Cómo se verifica y se paga?', icono: Scale },
  5: { pregunta: '¿Lo que pone el contratista es necesario y proporcional?', icono: Wrench },
  6: { pregunta: 'Habilitación, experiencia, personal, equipamiento y consorcios.', icono: UserCheck },
};

export const BLOQUES: Array<{ id: IdDeBloque; nombre: string; pregunta: string; icono: LucideIcon }> = CAPITULOS.map((k) => ({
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
