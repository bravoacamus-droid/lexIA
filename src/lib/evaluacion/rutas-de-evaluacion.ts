/**
 * El mapa de rutas de evaluación del prototipo de César (12/12/2026):
 * cuatro familias y la secuencia de cada procedimiento.
 *
 * Cada artículo se contrastó con el Reglamento de la biblioteca (DS
 * 009-2025-EF con el DS 001-2026-EF) el 12/12/2026. Lo que A-LexIA evalúa
 * de cada una lo dice `alcance`: las rutas con precalificación van en dos
 * evaluaciones enlazadas (`precalificacion.ts`).
 */
export interface RutaDeEvaluacion {
  id: string;
  nombre: string;
  articulos: string;
  quien: string;
  pasos: string[];
  nota: string;
  alcance: 'completa' | 'inicial' | 'verificacion';
}
export interface FamiliaDeRutas {
  id: 'sin-precalificacion' | 'con-precalificacion' | 'diferenciadas' | 'no-competitiva';
  nombre: string;
  resumen: string;
  descripcion: string;
  rutas: RutaDeEvaluacion[];
}

const CUATRO_SUBETAPAS = ['Admisión de las ofertas', 'Requisitos de calificación', 'Evaluación técnica', 'Evaluación económica', 'Buena pro'];

export const FAMILIAS: FamiliaDeRutas[] = [
  {
    id: 'sin-precalificacion',
    nombre: 'Sin precalificación',
    resumen: 'Ofertas en una sola etapa',
    descripcion: 'Licitaciones y concursos en los que las Bases no prevén precalificación. Las ofertas se evalúan en una sola etapa con cuatro subetapas.',
    rutas: [
      {
        id: 'licitacion',
        nombre: 'Licitación pública',
        articulos: 'Arts. 70.2 y 74 del Reglamento',
        quien: 'Comité, oficial de compra o jurado, según las Bases',
        pasos: CUATRO_SUBETAPAS,
        nota: 'Confirma si la evaluación económica es simultánea (bienes) o posterior, y en obras si la oferta es limitada (95 % a 110 %) o fija al 100 %.',
        alcance: 'completa',
      },
      {
        id: 'licitacion-abreviada',
        nombre: 'Licitación pública abreviada',
        articulos: 'Arts. 70.2 y 74 del Reglamento',
        quien: 'Comité, oficial de compra o jurado, según las Bases',
        pasos: CUATRO_SUBETAPAS,
        nota: 'En la modalidad abreviada las micro y pequeñas empresas pueden pedir la bonificación del 5 % (art. 75.5).',
        alcance: 'completa',
      },
      {
        id: 'concurso',
        nombre: 'Concurso público',
        articulos: 'Arts. 70.2 y 74 del Reglamento',
        quien: 'Comité, oficial de compra o jurado, según las Bases',
        pasos: CUATRO_SUBETAPAS,
        nota: 'La evaluación económica es posterior: solo accede quien alcanza el puntaje técnico mínimo.',
        alcance: 'completa',
      },
      {
        id: 'concurso-abreviado',
        nombre: 'Concurso público abreviado',
        articulos: 'Arts. 70.2 y 74 del Reglamento',
        quien: 'Comité, oficial de compra o jurado, según las Bases',
        pasos: CUATRO_SUBETAPAS,
        nota: 'Revisa en las Bases el puntaje técnico mínimo, los coeficientes y el método económico.',
        alcance: 'completa',
      },
    ],
  },
  {
    id: 'con-precalificacion',
    nombre: 'Con precalificación',
    resumen: 'Revisión inicial y segunda subetapa',
    descripcion: 'Primero se revisan la admisión y la calificación de las ofertas iniciales; solo los precalificados pasan a la segunda subetapa, que es una sola de estas tres.',
    rutas: [
      {
        id: 'precalificacion',
        nombre: 'Precalificación con ofertas definitivas',
        articulos: 'Art. 70.3, literal b, numeral i) del Reglamento',
        quien: 'Los evaluadores o la DEC, según corresponda',
        pasos: ['Ofertas iniciales', 'Admisión y calificación', 'Lista de precalificados en la Pladicop', 'Ofertas definitivas', 'Evaluación técnica y económica', 'Buena pro'],
        nota: 'Solo los precalificados presentan ofertas definitivas.',
        alcance: 'inicial',
      },
      {
        id: 'negociacion',
        nombre: 'Precalificación con negociación',
        articulos: 'Arts. 70.3, literal b, numeral ii) y 76 del Reglamento',
        quien: 'Los evaluadores',
        pasos: ['Ofertas iniciales', 'Admisión y calificación', 'Ofertas preliminares', 'Rondas de negociación', 'Ofertas definitivas', 'Evaluación y buena pro'],
        nota: 'No es la negociación por superar la cuantía: aquí se mejora el contenido de la oferta. No se negocian los factores de evaluación (art. 76.2).',
        alcance: 'inicial',
      },
      {
        id: 'dialogo',
        nombre: 'Precalificación con diálogo competitivo',
        articulos: 'Arts. 70.3, literal b, numeral iii) y 77 del Reglamento',
        quien: 'Los evaluadores',
        pasos: ['Ofertas iniciales', 'Admisión y calificación', 'Propuestas de solución', 'Rondas de diálogo', 'Requerimiento definitivo', 'Ofertas definitivas y buena pro'],
        nota: 'Para dialogar deben quedar como mínimo dos postores precalificados (art. 77.1).',
        alcance: 'inicial',
      },
    ],
  },
  {
    id: 'diferenciadas',
    nombre: 'Otras modalidades diferenciadas',
    resumen: 'Reglas propias por modalidad',
    descripcion: 'Modalidades que no siguen la evaluación ordinaria (art. 95 del Reglamento).',
    rutas: [
      {
        id: 'subasta',
        nombre: 'Subasta inversa electrónica',
        articulos: 'Arts. 95 y 96 del Reglamento',
        quien: 'Oficial de compra',
        pasos: ['Lances y orden económico', 'Verificación sucesiva de las ofertas', 'Buena pro'],
        nota: 'No hay evaluación técnica. Se revisa en el orden de los lances hasta identificar tres postores que cumplan; no se limita a los tres primeros (art. 96.5).',
        alcance: 'completa',
      },
      {
        id: 'comparacion',
        nombre: 'Comparación de precios',
        articulos: 'Arts. 97 y 98 del Reglamento',
        quien: 'Oficial de compra',
        pasos: ['Invitación a tres proveedores como mínimo', 'Requisitos de calificación', 'Orden por menor precio', 'Buena pro'],
        nota: 'Hacen falta al menos dos ofertas calificadas; si no, se declara desierto (art. 98.1). El empate se resuelve por sorteo (art. 98.3).',
        alcance: 'completa',
      },
      {
        id: 'proyectos',
        nombre: 'Proyectos arquitectónicos y urbanísticos',
        articulos: 'Arts. 95 y 135 del Reglamento',
        quien: 'Jurado',
        pasos: ['Convocatoria e integración', 'Evaluación de la propuesta arquitectónica', 'Evaluación económica según las Bases', 'Buena pro'],
        nota: 'Los criterios son los del jurado y de estas Bases: no traslades umbrales de otro procedimiento.',
        alcance: 'verificacion',
      },
      {
        id: 'precomercial',
        nombre: 'Compra pública precomercial',
        articulos: 'Art. 95 del Reglamento',
        quien: 'Jurado',
        pasos: ['Convocatoria y registro', 'Precalificación con diálogo competitivo', 'Evaluación de ofertas definitivas', 'Buena pro'],
        nota: 'Para soluciones innovadoras con investigación, desarrollo y prototipos. La evaluación económica es posterior.',
        alcance: 'inicial',
      },
      {
        id: 'innovacion',
        nombre: 'Asociación para la innovación',
        articulos: 'Art. 95 del Reglamento',
        quien: 'Jurado',
        pasos: ['Convocatoria y registro', 'Precalificación con diálogo competitivo', 'Evaluación de ofertas definitivas', 'Adjudicación para la innovación', 'Buena pro'],
        nota: 'Comprende la investigación y la contratación de la solución. La evaluación económica es posterior.',
        alcance: 'inicial',
      },
    ],
  },
  {
    id: 'no-competitiva',
    nombre: 'Selección no competitiva',
    resumen: 'Verificación y aprobación',
    descripcion: 'Se verifica al proveedor identificado, sin comparar puntajes.',
    rutas: [
      {
        id: 'no-competitivo',
        nombre: 'Procedimiento de selección no competitivo',
        articulos: 'Art. 55 de la Ley; arts. 100 a 102 del Reglamento',
        quien: 'Dependencia encargada de las contrataciones',
        pasos: ['Sustento de la causal', 'Informes técnico y legal', 'Invitación y verificación de la oferta', 'Aprobación según la causal'],
        nota: 'Confirma la causal y quién la aprueba: la autoridad de la gestión administrativa o el titular de la entidad (arts. 102.1 y 102.2).',
        alcance: 'verificacion',
      },
    ],
  },
];

export const RUTAS: RutaDeEvaluacion[] = FAMILIAS.flatMap((f) => f.rutas);
export const rutaDe = (id?: string | null) => RUTAS.find((r) => r.id === id);

/** Qué hace A-LexIA en cada ruta, dicho al usuario. */
export const ALCANCE: Record<RutaDeEvaluacion['alcance'], string> = {
  completa: 'A-LexIA recorre todas las etapas, desde la admisión hasta la propuesta de buena pro.',
  inicial: 'A-LexIA revisa las ofertas iniciales y propone la lista de precalificados. Desde ese mismo expediente evalúas después las ofertas definitivas, con las Bases ya leídas. Las rondas de negociación o de diálogo se gestionan fuera.',
  verificacion: 'A-LexIA verifica los documentos que exigen las Bases. Lo que depende del criterio del jurado o de la causal lo decide quien evalúa.',
};
