/**
 * El concurso de proyectos arquitectónicos y urbanísticos (artículo 135 del
 * Reglamento): se elige por la propuesta arquitectónica, que califica un
 * jurado de arquitectos.
 *
 * César, v5 (15/12/2026): tres variantes sobre una misma base estándar. Solo
 * diseño, y formulación y diseño, van con el formato de consultoría de obra;
 * diseño y construcción, con el de obras. A los dos se les suman los
 * lineamientos de diseño, el programa de necesidades y las restricciones del
 * predio (`plantillas/concurso-arquitectonico.ts`). Las preguntas y los
 * cuidados son los suyos (rutas ARQSD, ARQFD y ARQDC).
 *
 * No depende de las plantillas: lo usa la pantalla.
 */
import type { PlantillaRequerimiento } from './plantilla-tipos';

export const ID_CONCURSO_DISENO = 'ps-concurso-arquitectonico';
export const ID_CONCURSO_OBRA = 'ps-concurso-arquitectonico-obra';

export const esFormatoDeConcurso = (p: Pick<PlantillaRequerimiento, 'id'>) => p.id === ID_CONCURSO_DISENO || p.id === ID_CONCURSO_OBRA;

export type VarianteDeConcurso = 'expediente' | 'formulacion_diseno' | 'diseno_construccion';

/** Los encargos de consultoría de obra que admite el concurso (numeral 135.1). */
export const esEncargoDeConcurso = (e: string | null | undefined): e is 'expediente' | 'formulacion_diseno' => e === 'expediente' || e === 'formulacion_diseno';

export const CONCURSO: Record<VarianteDeConcurso, { pregunta: string; cuidado: string; pautas: string[] }> = {
  expediente: {
    pregunta: '¿Qué restricciones son obligatorias y qué decisiones quedan abiertas al proyectista?',
    cuidado: 'Es un encargo de diseño: no trasladar el personal ni las obligaciones de la obra.',
    pautas: ['Solo se contrata el diseño: el documento no pide construir ni incluye personal, plazos o pagos de la ejecución de la obra.'],
  },
  formulacion_diseno: {
    pregunta: '¿Quién valida la etapa de formulación y qué habilita el desarrollo del diseño?',
    cuidado: 'El expediente técnico no empieza solo: requiere la viabilidad de la inversión.',
    pautas: ['La formulación compara alternativas de inversión; el diseño se desarrolla después, sobre la que obtuvo la viabilidad. No se anticipa cuál será.'],
  },
  diseno_construccion: {
    pregunta: '¿Qué resultados medibles debe conseguir el proyecto y cómo se verifican en obra?',
    cuidado: 'Solo para obras urbanas, edificaciones y afines. Separar los hitos del diseño y los de la obra.',
    pautas: ['Se separan las restricciones del diseño, los entregables del proyecto, la construcción, las pruebas y la puesta en servicio, si corresponde.'],
  },
};

/** Lo que vale para las tres. */
export const PAUTAS_DEL_CONCURSO = [
  'El concurso elige la propuesta arquitectónica: el requerimiento dice qué debe lograr el proyecto (funciones, usuarios, desempeño), no cómo se ve ni qué solución se espera.',
  'Se distingue lo obligatorio (parámetros urbanísticos, linderos, patrimonio, normas del sector) de lo que decide el proyectista. Cada condición obligatoria lleva su sustento.',
  'No se escriben puntajes ni criterios de evaluación: la propuesta la califica el jurado con los factores de las bases (artículo 135 del Reglamento).',
];

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const NOMBRE = /concurso (?:publico )?(?:nacional |internacional )?(?:para (?:el |la )?)?(?:de |del )?(?:(?:ante)?proyectos? |ideas? |disenos? |propuestas? )?(?:de )?(?:arquitectonic|arquitectura|urbanistic)/;
/** Lo que se contrata alrededor de un concurso no es el concurso: su jurado, su organización, sus premios. */
const ALREDEDOR = /jurados?\b|organiza|asesor|difusion|adquisicion|compra|premi|supervis|secretari/;

/** ¿Lo que se contrata es un concurso arquitectónico? Solo si se lo nombra. */
export function esConcursoArquitectonico(texto: string): boolean {
  const t = plano(texto);
  const m = NOMBRE.exec(t);
  return !!m && !ALREDEDOR.test(t.slice(0, m.index));
}
