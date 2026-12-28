/**
 * El índice maestro del requerimiento: los 60 controles de César.
 *
 * POR QUÉ (César, doc 18, 01/12/2026)
 *
 * «Aquí encontrarás los aspectos que se tiene que evaluar, detallado por
 * cada uno del contenido de un requerimiento.» Son 6 capítulos con 58
 * subnumerales y dos numerales sin subnumeral (3.8 y 5.4). Reemplaza a los
 * 11 temas del borrador (`comprobaciones.ts`), que sigue sirviendo a la
 * evaluación de bases.
 *
 * QUÉ NO SE COPIÓ TAL CUAL
 *
 * El documento repite párrafos y algunos no coinciden con la norma vigente.
 * Cada control lleva lo que hay que revisar, y donde había diferencia
 * manda la norma (se le avisó a César el 01/12/2026, a la espera de su
 * respuesta). Buscar «Doc 18:» en este archivo para verlas todas.
 * Tampoco se copian sus citas de resoluciones y pronunciamientos: los
 * precedentes salen siempre de la biblioteca, con su número real.
 *
 * LAS RESPUESTAS DE CÉSAR (diciembre de 2026)
 *
 *   1. «Omitido» es que falta un contenido exigible para el objeto, el
 *      régimen y la etapa, con su norma: `exigibles.ts`.
 *   2. Los contratos menores tienen sus propias reglas, que reemplazan a
 *      lo que se revisa aquí: `contratos-menores.ts`.
 *   3. Dos criterios que se contradicen se muestran los dos, con cuál se
 *      aplica y por qué: `discrepancias.ts`.
 *
 * Las tres se detallan en su documento «Criterios para la evaluación de
 * requerimientos» (01/12/2026), de donde salen también los nombres de los
 * estados.
 *
 * Lo que dice «revisar» en este archivo es para los procedimientos de
 * selección, salvo los controles que `contratos-menores.ts` no cambia.
 */
import { PARA_EL_MODELO } from '@/lib/evaluacion/bases/personal-y-garantia';
import { REQUISITOS_PARA_EL_MODELO } from '@/lib/evaluacion/bases/requisitos-de-calificacion';
import type { ObjetoDeContratacion } from './comprobaciones';
import type { Discrepancia } from './discrepancias';

export type Capitulo = 1 | 2 | 3 | 4 | 5 | 6;

export const CAPITULOS: Array<{ n: Capitulo; nombre: string; corto: string }> = [
  { n: 1, nombre: 'Datos generales y justificación de la contratación', corto: 'Datos y justificación' },
  { n: 2, nombre: 'Descripción general y especificaciones técnicas o términos de referencia', corto: 'Alcance y características' },
  { n: 3, nombre: 'Condiciones contractuales y de contratación', corto: 'Condiciones contractuales' },
  { n: 4, nombre: 'Otras consideraciones y mecanismos para la ejecución', corto: 'Conformidad y pago' },
  { n: 5, nombre: 'Requisitos y recursos provistos por el contratista', corto: 'Recursos del contratista' },
  { n: 6, nombre: 'Requisitos de calificación', corto: 'Requisitos de calificación' },
];

export type IdDeGrupo =
  | 'necesidad'
  | 'alcance'
  | 'inversion'
  | 'bien_y_accesorias'
  | 'calidad_y_seguros'
  | 'modalidad_y_plazos'
  | 'adelantos_y_reajustes'
  | 'penalidades'
  | 'controversias_y_responsabilidad'
  | 'conformidad'
  | 'pago'
  | 'recursos'
  | 'personal'
  | 'calificacion';

/** Los controles que revisa junto un mismo juez (60 llamadas no caben en el tiempo de la ruta). */
export const GRUPOS: Array<{ id: IdDeGrupo; nombre: string; conInicio?: boolean }> = [
  // Primero los que más se observan: si faltara tiempo, se pierden los últimos.
  { id: 'penalidades', nombre: 'Penalidades' },
  { id: 'alcance', nombre: 'Alcance y características' },
  { id: 'personal', nombre: 'Personal' },
  { id: 'calificacion', nombre: 'Habilitación, experiencia del postor y consorcios' },
  { id: 'recursos', nombre: 'Proveedor, equipamiento e infraestructura' },
  { id: 'modalidad_y_plazos', nombre: 'Modalidad, plazos, lugar y entregables' },
  { id: 'conformidad', nombre: 'Obligaciones de la entidad y conformidad' },
  { id: 'pago', nombre: 'Pago' },
  // La denominación suele ir en el encabezado, sin numeral: se le da el inicio del documento.
  { id: 'necesidad', nombre: 'Datos generales y justificación', conInicio: true },
  { id: 'controversias_y_responsabilidad', nombre: 'Controversias, vicios ocultos y cláusulas especiales' },
  { id: 'bien_y_accesorias', nombre: 'Habilitaciones, envase, garantía y prestaciones accesorias' },
  { id: 'calidad_y_seguros', nombre: 'Calidad, seguros, ensayos, muestras y visitas' },
  { id: 'adelantos_y_reajustes', nombre: 'Adelantos, reajustes e incentivos' },
  { id: 'inversion', nombre: 'Inversión pública, terreno y BIM' },
];

export interface ControlDelIndice {
  /** El numeral del índice de César: «3.7.2». */
  id: string;
  nombre: string;
  grupo: IdDeGrupo;
  /** La categoría con que sale el hallazgo (la de la auditoría). */
  categoria: string;
  /** Cómo se reconocen sus cláusulas en el requerimiento. */
  reconocer: RegExp;
  /**
   * Cómo lo nombran los precedentes: cada grupo son palabras que el
   * documento contiene todas a la vez. Sin expresiones, el control usa los
   * precedentes de su grupo y, si observa algo, se buscan después.
   */
  expresiones?: string[][];
  revisar: string[];
  /** Solo corresponde a estos objetos. */
  soloPara?: ObjetoDeContratacion[];
  /** Documentos fuera del requerimiento que hacen falta para comprobarlo. */
  evidencia?: string[];
}

const OBRA: ObjetoDeContratacion[] = ['consultoria_obras', 'obras'];

export const CONTROLES: ControlDelIndice[] = [
  // ───────────── I. Datos generales y justificación ─────────────
  {
    id: '1.1.1',
    nombre: 'Órgano o dirección (área usuaria)',
    grupo: 'necesidad',
    categoria: 'finalidad_publica_debil',
    reconocer: /[áa]rea usuaria|unidad (?:de organizaci[óo]n|org[áa]nica)|dependencia (?:usuaria|solicitante)|[óo]rgano (?:solicitante|y\/o direcci[óo]n)/i,
    revisar: ['El área usuaria consignada es una unidad de organización de la entidad contratante.'],
  },
  {
    id: '1.1.2',
    nombre: 'Actividad del Plan Operativo Institucional (POI)',
    grupo: 'necesidad',
    categoria: 'finalidad_publica_debil',
    reconocer: /\bPOI\b|plan operativo/i,
    revisar: ['La contratación está vinculada a una actividad del POI.'],
    evidencia: ['el POI aprobado'],
  },
  {
    id: '1.1.3',
    nombre: 'Cuadro Multianual de Necesidades (CMN / SIGA)',
    grupo: 'necesidad',
    categoria: 'finalidad_publica_debil',
    reconocer: /\bCMN\b|cuadro multianual|\bSIGA\b/i,
    revisar: ['La contratación está programada en el Cuadro Multianual de Necesidades.'],
    evidencia: ['el Cuadro Multianual de Necesidades (CMN)'],
  },
  {
    id: '1.2.1',
    nombre: 'Denominación de la contratación',
    grupo: 'necesidad',
    categoria: 'especificaciones_ambiguas',
    reconocer: /denominaci[óo]n (?:de la contrataci[óo]n|del (?:servicio|bien|requerimiento|objeto))|objeto de la contrataci[óo]n/i,
    revisar: [
      'Es clara, neutral y coincide con la prestación principal, las características, los ítems y el alcance.',
      'No incorpora marcas ni condiciones restrictivas. Una referencia comercial que solo identifica un activo existente de la entidad no es direccionamiento.',
      'Si hay diferencia, decir si es solo de redacción o si cambia la comprensión del objeto, la cotización, la calificación o la participación, y proponer la denominación corregida.',
    ],
  },
  {
    id: '1.2.2',
    nombre: 'Finalidad pública',
    grupo: 'necesidad',
    categoria: 'finalidad_publica_debil',
    reconocer: /finalidad p[úu]blica/i,
    revisar: [
      'Identifica la necesidad, los beneficiarios y el beneficio público, y responde a qué propósito institucional contribuye; no es un enunciado genérico.',
      'Es coherente con el objetivo, el alcance, las cantidades, los entregables y la conformidad.',
      'No se usa para justificar exigencias que restringen la competencia.',
    ],
  },
  {
    id: '1.2.3',
    nombre: 'Objetivo general y objetivos específicos',
    grupo: 'necesidad',
    categoria: 'finalidad_publica_debil',
    reconocer: /objetivos?\b(?: (?:general(?:es)?|espec[íi]ficos?|de la contrataci[óo]n))|\bobjetivos?\s*:|objeto de la? ?(?:contrataci[óo]n|convocatoria|servicio)/i,
    revisar: [
      // El CPA 008-2026 lo dice en «1. Objeto de la contratación» y salía omitido.
      'Puede estar con otro título («objeto de la contratación», «objeto del servicio»): si ahí se entiende qué se busca y para qué, no es una omisión. No tener objetivos específicos por separado tampoco lo es.',
      'El objetivo general dice qué se busca obtener, para qué y con qué resultado concreto, y guarda relación con la finalidad pública y la denominación.',
      'Cada objetivo específico es claro y medible, se desarrolla en una actividad del contrato y no agrega obligaciones fuera del alcance.',
      'Los objetivos no incorporan características que solo un proveedor puede cumplir sin una compatibilización aprobada por la autoridad de la gestión administrativa.',
    ],
  },
  {
    id: '1.3.1',
    nombre: 'Justificación de la necesidad',
    grupo: 'necesidad',
    categoria: 'finalidad_publica_debil',
    reconocer: /justificaci[óo]n|sustento de la necesidad|situaci[óo]n actual|necesidad de (?:contar|contratar)/i,
    revisar: [
      'Explica el hecho que origina la contratación, la situación actual y la brecha por atender.',
      // César, doc 31 (22/12/2026).
      'Se entiende por qué nace la necesidad: incremento de personal, reemplazo de lo dado de baja, obsolescencia tecnológica, reparar cuesta más que adquirir, contrato por vencer u otra causa concreta.',
      'Sustenta la cantidad, la cobertura, la frecuencia y el plazo.',
      'No se usa para justificar direccionamientos; si una restricción se apoya en ella, el sustento es proporcional.',
    ],
    evidencia: ['el sustento técnico de la necesidad'],
  },
  {
    id: '1.3.2',
    nombre: 'Antecedentes y documentos fuente',
    grupo: 'necesidad',
    categoria: 'finalidad_publica_debil',
    reconocer: /antecedentes/i,
    revisar: [
      'Los antecedentes son de la contratación y no de la entidad: por ejemplo, el contrato anterior, sus datos, su vencimiento próximo y el riesgo de desabastecimiento.',
      'Los documentos que se citan (fichas, planes, diagnósticos, informes) están identificados.',
    ],
  },

  // ───────────── II. Descripción y características ─────────────
  {
    id: '2.1.1',
    nombre: 'Ítem único, ítems independientes o paquete',
    grupo: 'alcance',
    categoria: 'especificaciones_ambiguas',
    reconocer: /[íi]tem(?:s)?\b|paquete|\blotes?\b|\btramos?\b|descripci[óo]n general|alcance/i,
    expresiones: [['contratación por paquete']],
    revisar: [
      'Cada prestación tiene cantidad, unidad, sede, plazo y resultado.',
      'Si se agrupa por paquete, hay vinculación entre las prestaciones y el agrupamiento es más eficaz y eficiente sin restringir la competencia.',
      'Si va por separado, verificar si por su naturaleza correspondía agrupar. Un posible fraccionamiento se advierte con los hechos que lo indican, sin afirmarlo.',
    ],
    evidencia: ['la estrategia de contratación'],
  },
  {
    id: '2.1.2',
    nombre: 'Datos de la inversión pública (CUI, ubicación, especialidad y tipología)',
    grupo: 'inversion',
    categoria: 'especificaciones_ambiguas',
    reconocer: /\bCUI\b|c[óo]digo [úu]nico de inversi[óo]n|\bIOARR\b|subespecialidad|tipolog[íi]a/i,
    expresiones: [['especialidad', 'subespecialidad', 'tipología']],
    soloPara: OBRA,
    revisar: [
      'El nombre, el tipo de inversión, el CUI y la ubicación coinciden en todo el documento.',
      'La especialidad, la subespecialidad y la tipología corresponden al alcance real y al listado de la DGA.',
      'La clasificación no se usa para restringir la experiencia dentro de la misma subespecialidad.',
    ],
    evidencia: ['el Banco de Inversiones', 'el expediente técnico', 'el listado de especialidades de la DGA'],
  },
  {
    id: '2.1.3',
    nombre: 'Estudios de preinversión o expediente técnico de origen',
    grupo: 'inversion',
    categoria: 'especificaciones_ambiguas',
    reconocer: /preinversi[óo]n|expediente t[ée]cnico|ficha t[ée]cnica|perfil (?:viable|de inversi[óo]n)|viabilidad/i,
    expresiones: [['expediente técnico', 'publicación', 'SEACE']],
    soloPara: OBRA,
    revisar: [
      'Queda claro el origen, la versión y la aprobación o viabilidad del documento técnico, según la etapa y el sistema de entrega.',
      'En obras de solo construcción, contar con el expediente técnico aprobado es requisito para convocar (163.1). Si no se tiene, es «no verificable».',
      'No se equiparan fases distintas del ciclo de inversión (p. ej., un perfil con un expediente técnico).',
      'La información necesaria para ofertar está disponible para todos por igual y no en enlaces externos que reemplacen su registro en el SEACE.',
    ],
    evidencia: ['el expediente técnico o estudio de origen y su aprobación'],
  },
  {
    id: '2.2.1',
    nombre: 'Especificaciones técnicas o características de la prestación',
    grupo: 'alcance',
    categoria: 'direccionamiento_marca',
    reconocer: /caracter[íi]sticas|especificaciones t[ée]cnicas|\bmarca\b|\bmodelo\b|fabricante|o equivalente|original de f[áa]brica|procedencia|\bISO\b|certificaci[óo]n|certificado de|homologaci[óo]n/i,
    expresiones: [['características técnicas', 'marca'], ['certificación ISO']],
    revisar: [
      'No se hace referencia a fabricante, marca, patente, procedencia, origen o tipo de producción, ni hay descripciones que orienten a uno de ellos, salvo compatibilización aprobada por la autoridad de la gestión administrativa.',
      'Las características, juntas, no coinciden con las de un solo producto ni excluyen soluciones funcionalmente aptas.',
      'Cada exigencia es necesaria, proporcional, medible y preferentemente de desempeño; no hay términos subjetivos.',
      'No se mezclan características del objeto con requisitos de calificación del proveedor (experiencia, habilitaciones, equipamiento estratégico).',
      // César, doc 31 (22/12/2026): el 44.5 completo, con sus cuatro condiciones.
      'Incluye las leyes, los reglamentos y las normas metrológicas y técnicas OBLIGATORIAS vinculadas con el objeto (44.5). Si parece faltar una, nombra la materia y no des su número de memoria.',
      'Una norma técnica VOLUNTARIA (NTP, ISO, ASTM…) solo se puede exigir con sustento en la estrategia de contratación, y si: i) asegura los requisitos funcionales o técnicos; ii) existe en el mercado quien acredite su cumplimiento; iii) se basa en normas internacionales, cuando existen; y iv) no contraviene las obligatorias. Di cuál de las cuatro no se ve en el texto. También dice en qué etapa se acredita.',
      'En bienes y en servicios, una marca, un modelo o un origen sin mención de la compatibilización aprobada se observa, aunque diga «o equivalente» o esté en un anexo, un repuesto o un insumo.',
    ],
    evidencia: ['la estrategia de contratación', 'la compatibilización aprobada, si se invoca'],
  },
  {
    id: '2.2.2',
    nombre: 'Partidas, actividades y procedimientos de ejecución',
    grupo: 'alcance',
    categoria: 'especificaciones_ambiguas',
    reconocer: /actividades|partidas|procedimientos? (?:de ejecuci[óo]n|constructivo)|metrados?|mantenimiento correctivo/i,
    revisar: [
      'Cada actividad tiene un alcance identificable, información suficiente para cotizar y un criterio objetivo de verificación.',
      'En un mantenimiento correctivo se dice qué parte se corrige y qué se reemplaza: «dejarlo operativo» no basta para cotizar.',
      'No hay omisiones, duplicidades, cantidades distintas ni obligaciones abiertas. En obras, las partidas guardan relación con el expediente técnico.',
      'Un método obligatorio tiene sustento y no excluye alternativas con el mismo desempeño y seguridad.',
    ],
    evidencia: ['los planos, metrados y anexos técnicos'],
  },
  {
    id: '2.2.3',
    nombre: 'Metas físicas, objetivos funcionales y desempeño',
    grupo: 'alcance',
    categoria: 'especificaciones_ambiguas',
    reconocer: /metas? f[íi]sicas?|objetivos? funcional(?:es)?|rendimiento|desempe[ñn]o|niveles? de servicio|\bSLA\b/i,
    revisar: [
      'De cada indicador se sabe qué se mide, cuál es el umbral, en qué condiciones, quién lo verifica y con qué evidencia se acepta.',
      'Los valores exigidos no excluyen soluciones aptas sin sustento. En obras de solo construcción, las metas son las del expediente técnico.',
      'En obras con otro sistema de entrega, el requerimiento se plasma en objetivos funcionales, con los requerimientos de rendimiento o desempeño (154.3).',
    ],
    evidencia: ['el expediente técnico o documento técnico de origen'],
  },
  {
    id: '2.2.4',
    nombre: 'Disponibilidad del terreno y saneamiento físico-legal',
    grupo: 'inversion',
    categoria: 'otro',
    reconocer: /terreno|saneamiento f[íi]sico|libre disponibilidad|servidumbre|\bpredios?\b/i,
    expresiones: [['disponibilidad', 'terreno']],
    soloPara: OBRA,
    revisar: [
      'Se identifica cada predio, acceso o frente indispensable, el documento que habilita su uso y cuándo estará disponible.',
      'Las restricciones pendientes y su responsable son conocidos por todos los postores.',
      'El requerimiento sustenta la disponibilidad física del terreno, según el sistema de entrega (literal e del 154.1). En obras de solo construcción es requisito para convocar (163.1). Si no se tienen sus documentos, es «no verificable».',
    ],
    evidencia: ['los documentos de disponibilidad del terreno', 'el expediente técnico'],
  },
  {
    id: '2.2.5',
    nombre: 'Documentación técnica y habilitaciones por norma especial',
    grupo: 'bien_y_accesorias',
    categoria: 'requisito_no_previsto',
    // La licencia de funcionamiento se revisa solo en 6.1.1: aquí salía
    // «conforme» y allá observada (CPA 008-2026, 01/12/2026).
    reconocer: /registro sanitario|\bHACCP\b|\bBPM\b|\bBPA\b|licencias?\b(?!\s+(?:municipal\s+)?de\s+(?:apertura|funcionamiento|conducir))|autorizaci[óo]n sanitaria|\bDIGESA\b|\bDIGEMID\b|\bSENASA\b|\bSUCAMEC\b/i,
    expresiones: [['registro sanitario', 'admisión'], ['autorización sanitaria', 'capacidad legal']],
    revisar: [
      'Cada registro, certificado o licencia del producto o de la actividad regulada tiene una norma que lo exige y guarda relación con el objeto. La licencia de funcionamiento no se revisa aquí, sino en 6.1.1.',
      'Se exige a quien está obligado, con el alcance necesario y en la etapa que corresponde (admisión, capacidad legal, contrato o ejecución), según la base estándar.',
      'Si un documento se pide para la admisión, dice qué característica técnica acredita.',
      // La revisa `acreditacion-de-distribuidor.ts` (César, 14/12/2026).
      'La carta del fabricante y la acreditación como distribuidor, reseller o partner las revisa un control aparte: no las observes aquí. Pueden exigirse, con sustento, para perfeccionar el contrato o durante la ejecución.',
    ],
    evidencia: ['la norma sectorial aplicable', 'la base estándar aplicable'],
  },
  {
    id: '2.2.6',
    nombre: 'Envase, embalaje, rotulado y transporte',
    grupo: 'bien_y_accesorias',
    categoria: 'especificaciones_ambiguas',
    reconocer: /envases?\b|embalaje|rotulad[oa]|r[óo]tulo|etiquetad[oa]|condiciones de transporte|cadena de fr[íi]o/i,
    expresiones: [['envase', 'embalaje'], ['rotulado']],
    soloPara: ['bienes'],
    revisar: [
      'Envase: dice el nivel (primario, secundario o terciario), el material, el contenido y el cierre, con criterios comprobables; «bolsa resistente y bien sellada» no lo es. No se confunde con el embalaje.',
      'Embalaje: define agrupación, protección e inspección de los bultos sin restringir la competencia.',
      'Rotulado: dice qué datos van y dónde, conforme a la norma sectorial, sin exigir términos comerciales innecesarios.',
      'Transporte: el vehículo y la conservación son adecuados al bien; no se piden certificados especializados para bienes comunes ni la propiedad del vehículo.',
    ],
  },
  {
    id: '2.2.7',
    nombre: 'Operación, mantenimiento, garantía comercial y repuestos',
    grupo: 'bien_y_accesorias',
    categoria: 'garantias',
    reconocer: /garant[íi]a (?:comercial|del (?:bien|equipo|fabricante|servicio)|t[ée]cnica)|repuestos?|condiciones de operaci[óo]n|mantenimiento (?:preventivo|correctivo)|vida [úu]til/i,
    expresiones: [['garantía comercial'], ['disponibilidad', 'repuestos']],
    revisar: [
      'Operación: los parámetros, el ambiente y las pruebas son medibles y tienen sustento.',
      'Mantenimiento: dice si es preventivo o correctivo, principal o accesorio, su alcance, frecuencia, plazos de atención y repuestos incluidos.',
      `${PARA_EL_MODELO.garantia} No se confunde con la vida útil ni con el vencimiento del bien.`,
      'Repuestos y servicios: qué piezas, por cuánto tiempo, desde cuándo y en qué plazo. La acreditación de talleres se reserva, por regla general, para la suscripción del contrato.',
    ],
  },
  {
    id: '2.2.8',
    nombre: 'Prestaciones accesorias',
    grupo: 'bien_y_accesorias',
    categoria: 'entregables_incompletos',
    reconocer: /prestaci[óo]n(?:es)? accesorias?|puesta en (?:funcionamiento|marcha)|instalaci[óo]n|soporte t[ée]cnico|capacitaci[óo]n al personal|entrenamiento/i,
    expresiones: [['prestaciones accesorias']],
    revisar: [
      'Se distinguen de la prestación principal y tienen alcance, inicio, plazo, costo, evidencia y conformidad propios.',
      'En bienes y obras que son un activo por mantener u operar, se evaluó si hacen falta el mantenimiento y la operación, según su ciclo de vida.',
      'No esconden requisitos de calificación ni repiten obligaciones de la garantía de fábrica.',
    ],
  },
  {
    id: '2.2.9',
    nombre: 'Metodologías colaborativas (BIM / CDE)',
    grupo: 'inversion',
    categoria: 'especificaciones_ambiguas',
    reconocer: /\bBIM\b|entorno (?:com[úu]n de datos|de datos comunes)|\bCDE\b/,
    expresiones: [['BIM', 'Plan de Ejecución BIM']],
    revisar: [
      'Cada uso BIM tiene un objetivo, un entregable, un responsable y un criterio de aceptación; están definidos los requisitos de información, el plan de ejecución BIM y el flujo en el CDE.',
      'Su exigencia es proporcional, tiene sustento y su costo está previsto; lo exigido coincide con los anexos.',
    ],
    evidencia: ['la estrategia de contratación', 'los requisitos de intercambio de información (EIR)'],
  },
  {
    id: '2.2.10',
    nombre: 'Gestión de la calidad, plan de trabajo y PAC',
    grupo: 'calidad_y_seguros',
    categoria: 'entregables_incompletos',
    reconocer: /plan de trabajo|aseguramiento de (?:la )?calidad|\bPAC\b|gesti[óo]n de (?:la )?calidad|control de calidad/i,
    expresiones: [['plan de trabajo', 'contenido mínimo']],
    revisar: [
      'Si se piden, dicen contenido mínimo, plazo y medio de entrega, plazo de revisión y subsanación; si su entrega se penaliza, está en otras penalidades.',
      'Calidad y PAC: criterios, métodos, frecuencia, responsables, registros y tratamiento de no conformidades, vinculados al objeto, sin esconder requisitos de personal o equipo.',
      // Doc 18: dice cinco componentes con memoria descriptiva. El Anexo I trae cuatro y solo para obra.
      'Solo en obras y consultoría de obras, el contenido mínimo del plan de trabajo es el del Anexo I del Reglamento: i) alcance, ii) plantel técnico con roles, iii) supuestos y riesgos, y iv) programa de ejecución y calendarios. No incluye memoria descriptiva. En bienes y servicios no observes la falta de ese contenido.',
    ],
  },
  {
    id: '2.2.11',
    nombre: 'Seguros (SCTR, póliza CAR y responsabilidad civil)',
    grupo: 'calidad_y_seguros',
    categoria: 'otro',
    reconocer: /\bSCTR\b|seguro complementario|p[óo]lizas?\b|^seguros?\b|contar con (?:un |los )?seguros?\b|seguros?\s+(?:contra|complementario|vehicular|de (?:vida|salud|accidentes|responsabilidad|transporte|incendio|todo riesgo|deshonestidad))|responsabilidad civil/i,
    expresiones: [['SCTR'], ['póliza', 'responsabilidad civil']],
    revisar: [
      'SCTR: se exige solo si las tareas lo requieren; incluye salud y pensión, dice a quién cubre, su vigencia, renovación y acreditación. No se confunde con responsabilidad civil o accidentes personales.',
      'CAR (obras): coberturas, sumas, deducibles y vigencia congruentes con el presupuesto y el plazo.',
      'Responsabilidad civil: congruente con los riesgos del objeto, con montos sustentados.',
      'Ningún seguro es requisito de admisión: se acredita para el contrato o en la ejecución.',
    ],
    evidencia: ['el sustento del riesgo y de las sumas aseguradas'],
  },
  {
    id: '2.2.12',
    nombre: 'Ensayos, muestreo, muestras y visitas',
    grupo: 'calidad_y_seguros',
    categoria: 'requisito_no_previsto',
    reconocer: /ensayos?\b|muestreo|\bmuestras?\b|visitas?\b (?:t[ée]cnica|al (?:lugar|terreno)|previa|facultativa|de campo)|constancia de visita|laboratorio/i,
    expresiones: [['presentación de muestras', 'metodología'], ['constancia de visita']],
    revisar: [
      'Ensayos: característica, método, muestra, frecuencia, momento, criterio de aceptación, responsable y costo, con normas técnicas y sin métodos subjetivos u organolépticos.',
      'Muestras: son excepcionales; dicen qué característica comprueban, cantidad, lugar, método objetivo y quién las evalúa. Si no hay un método objetivo, proponer acreditación documental.',
      'Visitas: son facultativas; ni la visita ni su constancia es requisito para admitir o calificar la oferta, y todos acceden a la misma información.',
    ],
  },
  {
    id: '2.2.13',
    nombre: 'Anexos técnicos y documentación adjunta',
    grupo: 'alcance',
    categoria: 'incoherencia',
    reconocer: /\banexos?\b|se adjunta|documentaci[óo]n adjunta|google drive|https?:\/\//i,
    revisar: [
      'Los anexos que se citan están en el documento, son legibles y coinciden con el requerimiento. Si un anexo citado no está en lo recibido, es «no verificable», no una omisión.',
      'La información técnica no se reemplaza con enlaces externos.',
      'No se piden declaraciones juradas redundantes; si se pide un folleto o ficha técnica, se dice qué característica acredita.',
    ],
    evidencia: ['los anexos que el requerimiento cita'],
  },

  // ───────────── III. Condiciones contractuales ─────────────
  {
    id: '3.1.1',
    nombre: 'Modalidad de pago',
    grupo: 'modalidad_y_plazos',
    categoria: 'forma_de_pago',
    reconocer: /modalidad de pago|suma alzada|precios unitarios|esquema mixto|costos? reembolsables?|sistema de contrataci[óo]n/i,
    expresiones: [['modalidad de pago', 'suma alzada']],
    revisar: [
      // Doc 18: lista cinco modalidades para todo. El Reglamento las separa por objeto.
      'Bienes y servicios (art. 130 del Reglamento): suma alzada, precios unitarios, esquema mixto, tarifas, en base a porcentajes, honorario fijo y comisión de éxito, o pago por consumo.',
      'Obras y consultoría de obras que no sea supervisión (161.1): suma alzada, precios unitarios, esquema mixto o costo reembolsable. Supervisión (161.2): tarifas o esquema mixto.',
      'La modalidad es coherente con la certeza del alcance y las cantidades, y no se confunde con los pagos parciales ni con el sistema de entrega.',
      'En suma alzada no se exige la estructura de costos en la oferta; en un esquema mixto se distingue qué va en cada modalidad.',
      'En consultoría de obras, el requerimiento incluye una estructura de costos (literal h del 154.1). Puede estar en un anexo: si no se tiene, es «no verificable».',
    ],
    evidencia: ['la estrategia de contratación', 'la estructura de costos, en consultoría de obras'],
  },
  {
    id: '3.2.1',
    nombre: 'Sistema de entrega',
    grupo: 'modalidad_y_plazos',
    categoria: 'especificaciones_ambiguas',
    reconocer: /sistema de entrega|llave en mano|comodato|dise[ñn]o y construcci[óo]n|solo construcci[óo]n|gesti[óo]n de instalaciones/i,
    expresiones: [['sistema de entrega', 'llave en mano']],
    revisar: [
      'El sistema es uno de los previstos para el objeto (arts. 129, 158 o 159 del Reglamento) y no se confunde con la modalidad de pago.',
      'El alcance, las responsabilidades, los hitos y la aceptación son coherentes con el sistema; en llave en mano se indican la instalación y la puesta en funcionamiento.',
      'No se usa para exigir personal o condiciones que la prestación no necesita.',
    ],
    evidencia: ['la estrategia de contratación'],
  },
  {
    id: '3.3.1',
    nombre: 'Plazo total e inicio del cómputo',
    grupo: 'modalidad_y_plazos',
    categoria: 'plazos_insustentables',
    reconocer: /plazo (?:de|total|m[áa]ximo)|d[ií]as calendario|vigencia del contrato/i,
    expresiones: [['plazo de ejecución', 'inicio del plazo'], ['plazo de entrega']],
    revisar: [
      'Dice la duración, la unidad, el hecho que inicia el cómputo y qué debe estar cumplido al vencer; el inicio es objetivo y cierto.',
      'El plazo es coherente con el cronograma, las prestaciones accesorias, la conformidad y las penalidades.',
      'El plazo es viable y no favorece a quien ya cuenta con información o recursos.',
    ],
  },
  {
    id: '3.3.2',
    nombre: 'Cronogramas, hitos y ejecución rápida (fast track)',
    grupo: 'modalidad_y_plazos',
    categoria: 'plazos_insustentables',
    reconocer: /cronograma|\bhitos?\b|fast track|ejecuci[óo]n r[áa]pida/i,
    revisar: [
      'Las cantidades e hitos parciales cuadran con el total y con el plazo, los pagos y las penalidades.',
      'No se piden cronogramas (Gantt, CPM) para admitir o calificar si la base estándar no los prevé.',
      'El fast track solo aplica a obras de diseño y construcción y con las condiciones del art. 204: sustento en la estrategia, adjunto al requerimiento, y al menos dos contratos previos de la entidad en la especialidad. Si falta la evidencia, es «no verificable».',
    ],
    evidencia: ['la estrategia de contratación', 'los contratos previos de la entidad, si hay fast track'],
  },
  {
    id: '3.4.1',
    nombre: 'Lugar de entrega o prestación',
    grupo: 'modalidad_y_plazos',
    categoria: 'otro',
    reconocer: /lugar de (?:entrega|prestaci[óo]n|ejecuci[óo]n)|almac[ée]n|taller|local (?:propio|en la ciudad)|radio (?:de|no mayor)|kil[óo]metros|\bkm\b|domicilio en|ubicad[oa] en la (?:ciudad|provincia|regi[óo]n)/i,
    expresiones: [['ubicación del taller'], ['taller', 'kilómetros']],
    revisar: [
      'El lugar, los horarios, los accesos y las cantidades por sede permiten cotizar.',
      'Exigir taller, local, almacén o una distancia tiene sustento técnico, es proporcional, no restringe la concurrencia y no es requisito para ofertar.',
    ],
    evidencia: ['el sustento técnico de la exigencia geográfica'],
  },
  {
    id: '3.4.2',
    nombre: 'Lugar de las prestaciones accesorias',
    grupo: 'modalidad_y_plazos',
    categoria: 'otro',
    reconocer: /lugar[^.]{0,60}(?:mantenimiento|capacitaci[óo]n|soporte|instalaci[óo]n|accesorias?)|(?:mantenimiento|capacitaci[óo]n|soporte)[^.]{0,60}(?:se realizar[áa]|se brindar[áa]) en/i,
    revisar: [
      'Dice dónde y cómo se atienden, quién asume los traslados y los costos.',
      'Una exigencia geográfica o de infraestructura tiene sustento y no favorece a una marca o proveedor.',
    ],
  },
  {
    id: '3.5.1',
    nombre: 'Entregables',
    grupo: 'modalidad_y_plazos',
    categoria: 'entregables_incompletos',
    reconocer: /entregables?|informe (?:final|mensual|parcial|t[ée]cnico)|productos? a entregar|mesa de partes/i,
    expresiones: [['entregables', 'contenido mínimo']],
    revisar: [
      'Cada entregable tiene contenido mínimo, plazo cierto, forma y medio de presentación y criterio de aceptación.',
      'Es coherente con el cronograma, la conformidad, el pago y las penalidades.',
      'No pide como entregable documentos de capacidad legal o de experiencia del proveedor.',
    ],
  },
  {
    id: '3.6.1',
    nombre: 'Adelantos y sus garantías',
    grupo: 'adelantos_y_reajustes',
    categoria: 'garantias',
    reconocer: /adelantos?\b|pagos? anticipados?|pago (?:[íi]ntegro|total|parcial) al inicio/i,
    expresiones: [['adelanto directo'], ['adelanto', 'fideicomiso']],
    revisar: [
      'Bienes y servicios (art. 137): solo adelanto directo, hasta 30 %, y solo en los casos previstos (p. ej., llave en mano de alta complejidad, mantenimiento vial u otros sustentados por condiciones de mercado). No dar adelantos no es una observación.',
      'Consultoría de obras (178.2 y 178.3): solo adelanto directo, hasta 30 %.',
      'Obras de solo construcción (178.3): directo hasta 10 %, materiales hasta 20 % y por avance hasta 10 %. En diseño y construcción, hasta 30 % del componente de diseño; para la obra, 10 %, 20 % y 10 %.',
      'Dice el plazo para solicitarlo y entregarlo; la garantía se presenta al solicitarlo, nunca para admitir la oferta.',
      // Doc 18: deja elegir el fideicomiso siempre. Los arts. 137.3 y 178.2 lo excluyen.
      'Garantía: no procede el fideicomiso en consultoría de obras (178.2) ni en bienes y servicios (137.3), salvo la excepción de gestión de instalaciones. En esos casos no observes que falte la opción de fideicomiso.',
    ],
    evidencia: ['la estrategia de contratación'],
  },
  {
    id: '3.7.1',
    nombre: 'Penalidad por mora',
    grupo: 'penalidades',
    categoria: 'penalidades',
    reconocer: /\bmora\b|retraso injustificado|penalidad diaria|penalidad/i,
    expresiones: [['penalidad por mora']],
    revisar: [
      'Sigue la fórmula del art. 120 del Reglamento: (0.10 × monto) / (F × plazo). F es 0.40 en bienes y servicios; en obras 0.40, 0.25 o 0.15 según el plazo; en consultoría de obras 0.40 o 0.25. No es un monto fijo.',
      'Con entregables cuantificables en monto y plazo, se calcula sobre el entregable con retraso.',
      // Doc 18: pone el tope en el art. 120; está en el 119.2.
      'La mora y las otras penalidades, sumadas, no exceden el 10 % del monto vigente del contrato o ítem (119.2).',
    ],
  },
  {
    id: '3.7.2',
    nombre: 'Otras penalidades',
    grupo: 'penalidades',
    categoria: 'penalidades',
    reconocer: /otras penalidades|penalidad(?:es)?\b|penalizaci[óo]n/i,
    expresiones: [['otras penalidades']],
    revisar: [
      'Cada una tiene un supuesto objetivo, razonable y congruente con el objeto, forma de cálculo y procedimiento de verificación.',
      'El monto es proporcional a la falta y no castiga lo mismo que la mora u otra penalidad.',
      // César, 14/12/2026; Pronunciamiento N° 195-2026/OECE-DSAT.
      'Un porcentaje de la UIT es una base de cálculo válida y objetiva: no se observa que no se calcule sobre el monto del contrato.',
      'De cada una se entiende qué hecho se penaliza, cuánto y cómo se comprueba; el medio de verificación sirve para ese hecho.',
      // César, doc 31 (22/12/2026), después del doc 25: la notificación para el
      // descargo y su evaluación «debe cumplirse». Hasta entonces su sola
      // ausencia no se observaba, porque los formatos dicen «de corresponder».
      'Si establece otras penalidades, dice el plazo y la forma de notificar al contratista, el plazo para sus descargos y el plazo para evaluarlos y decidir (bases estándar). Si falta alguno, se observa. Los días los elige la entidad: un plazo distinto del usual no es un vicio.',
      'Si el requerimiento no establece otras penalidades, no es una omisión: son facultativas. Sí lo es anunciarlas sin desarrollarlas.',
    ],
  },
  {
    id: '3.8',
    nombre: 'Reajuste de pagos y fórmulas polinómicas',
    grupo: 'adelantos_y_reajustes',
    categoria: 'forma_de_pago',
    reconocer: /reajustes?\b|f[óo]rmulas? (?:polin[óo]mica|monómica|monomica)|[íi]ndice de precios/i,
    expresiones: [['reajuste', 'fórmula']],
    revisar: [
      'Bienes y servicios (art. 136): puede preverse en contratos periódicos o continuados, con el índice de precios del INEI. No preverlo no es una observación.',
      'Obras y consultoría de obras: se rige por el art. 209. La fórmula, los índices, el periodo base y los coeficientes están definidos; los coeficientes suman 1.000 y están por cada componente.',
      'No es discrecional ni reconoce dos veces lo mismo.',
    ],
    evidencia: ['el presupuesto y la fórmula polinómica del expediente técnico, en obras'],
  },
  {
    id: '3.9.1',
    nombre: 'Propuestas de cambio de ingeniería de valor (PCIV)',
    grupo: 'adelantos_y_reajustes',
    categoria: 'otro',
    reconocer: /\bPCIV\b|ingenier[íi]a de valor/i,
    expresiones: [['ingeniería de valor']],
    revisar: [
      'Son voluntarias y propias de obras y consultoría de obras (art. 205).',
      'Los porcentajes de reparto del ahorro suman 100 %, tienen sustento y se dice cuándo se presentan y cómo se revisan.',
    ],
  },
  {
    id: '3.9.2',
    nombre: 'Incentivo por cumplimiento anticipado',
    grupo: 'adelantos_y_reajustes',
    categoria: 'otro',
    reconocer: /incentivos?\b|cumplimiento anticipado|culminaci[óo]n anticipada/i,
    expresiones: [['incentivo', 'cumplimiento anticipado']],
    revisar: [
      'En obras y consultoría de obras (art. 162), las bases pueden preverlo; en el sistema de solo construcción es obligatorio. Si no se ven las bases, su ausencia es «no verificable».',
      'Se calcula con el gasto general variable diario por los días de adelanto, sobre un plazo razonable y no inflado.',
    ],
    evidencia: ['las bases del procedimiento'],
  },
  {
    id: '3.10.1',
    nombre: 'JPRD e instituciones arbitrales',
    grupo: 'controversias_y_responsabilidad',
    categoria: 'otro',
    reconocer: /\bJPRD\b|junta de (?:prevenci[óo]n|resoluci[óo]n)|arbitra(?:je|l(?:es)?)\b|conciliaci[óo]n|controversias/i,
    expresiones: [['instituciones arbitrales'], ['JPRD', 'centro de administración']],
    revisar: [
      'JPRD en obras (art. 346): obligatoria desde S/ 10 000 000; facultativa por debajo, y no procede en menos de S/ 5 000 000. En suministros es facultativa si supera S/ 10 000 000. Si no se conoce el monto, es «no verificable».',
      // Doc 18: «de dos a cinco centros». El D.S. 001-2026-EF cambió el 346.3 a tres.
      'En las bases se proponen tres centros de administración de JPRD (346.3) y tres instituciones arbitrales (332.2), según el D.S. 001-2026-EF. No se confunden entre sí ni se impone una sola. Como esto va en las bases, no observes su ausencia en el requerimiento.',
    ],
    evidencia: ['la cuantía de la contratación', 'las bases del procedimiento'],
  },
  {
    id: '3.11.1',
    nombre: 'Responsabilidad por vicios ocultos, errores u omisiones',
    grupo: 'controversias_y_responsabilidad',
    categoria: 'garantias',
    reconocer: /vicios ocultos|responsabilidad del contratista|errores u omisiones/i,
    expresiones: [['vicios ocultos', 'plazo de responsabilidad']],
    revisar: [
      // Doc 18: el cierre generaliza un año. El mínimo depende del objeto (Ley, 69.2).
      'Plazo mínimo del art. 69.2 de la Ley: bienes y servicios, 1 año desde la conformidad (con excepciones sustentadas para fungibles o perecibles); obras, 7 años desde la conformidad de la recepción; expediente técnico, 3 años después de la conformidad de obra; supervisión, no menos que el ejecutor supervisado.',
      'Las bases estándar de bienes y servicios dicen «El plazo máximo de responsabilidad del contratista es de [no menor de un año]»: un «plazo máximo de un (1) año» sigue esa fórmula y NO se observa.',
      'El plazo es determinado, con su fecha de inicio, y no se contradice con otras partes del documento.',
    ],
  },
  {
    id: '3.11.2',
    nombre: 'Liquidación del contrato',
    grupo: 'controversias_y_responsabilidad',
    categoria: 'forma_de_pago',
    reconocer: /liquidaci[óo]n/i,
    expresiones: [['liquidación', 'supervisión', 'tarifas']],
    soloPara: OBRA,
    revisar: [
      'Los plazos, responsables y trámite de observaciones se ajustan a los arts. 213 y 215 del Reglamento, según corresponda.',
      'En la supervisión se distinguen los costos de supervisión y de liquidación, sin porcentajes arbitrarios.',
    ],
    evidencia: ['el desagregado de costos'],
  },
  {
    id: '3.11.3',
    nombre: 'Anticorrupción, subcontratación y terminación anticipada',
    grupo: 'controversias_y_responsabilidad',
    categoria: 'otro',
    reconocer: /anticorrupci[óo]n|antisoborno|subcontrat|terminaci[óo]n anticipada|resoluci[óo]n (?:del?|por)|causales de resoluci[óo]n|resolver (?:el|la)|integridad/i,
    expresiones: [['subcontratación'], ['anticorrupción', 'bases estándar']],
    revisar: [
      'La cláusula anticorrupción y antisoborno no se aparta del texto de las bases estándar ni agrega declaraciones o certificados no previstos.',
      'Lo que se dice de la subcontratación y de la terminación anticipada (art. 121) se ajusta a la norma.',
      'Si la cláusula va en la proforma del contrato y no se tiene, es «no verificable».',
    ],
    evidencia: ['la proforma del contrato'],
  },

  // ───────────── IV. Mecanismos para la ejecución ─────────────
  {
    id: '4.1.1',
    nombre: 'Recursos y obligaciones a cargo de la entidad',
    grupo: 'conformidad',
    categoria: 'otro',
    reconocer: /(?:recursos|facilidades|obligaciones)[^.]{0,40}(?:de|por) la entidad|la entidad (?:brindar[áa]|proporcionar[áa]|facilitar[áa]|otorgar[áa] (?:las )?facilidades)|coordinador (?:de|del) (?:contrato|obra)|permisos/i,
    revisar: [
      'Dice qué aporta o gestiona la entidad, quién responde, cuándo y qué actividad depende de ello.',
      'La información necesaria para cotizar está disponible para todos por igual.',
    ],
  },
  {
    id: '4.2.1',
    nombre: 'Conformidad: quién la otorga y en qué plazo',
    grupo: 'conformidad',
    categoria: 'conformidad',
    reconocer: /conformidad/i,
    expresiones: [['otorgamiento de la conformidad'], ['conformidad', 'área usuaria']],
    revisar: [
      'Si dice qué órgano la otorga, es el área usuaria: es su responsabilidad (144.1).',
      'Si fija el plazo, en bienes y servicios (144.3) es de máximo 7 días desde el día siguiente de recibido el entregable, o 20 si hay pruebas o es una consultoría. Si usa 20 por pruebas, se entiende cuáles.',
      'Si regula las observaciones, el plazo para subsanar no excede el 30 % del plazo del entregable (144.4). Que no las regule NO se observa: su detalle va en la proforma del contrato.',
      'No depende de órganos ajenos ni de requisitos que no están en el requerimiento.',
    ],
  },
  {
    id: '4.2.2',
    nombre: 'Pruebas y protocolos para la conformidad',
    grupo: 'conformidad',
    categoria: 'conformidad',
    reconocer: /pruebas?\b|protocolos?\b|verificaci[óo]n t[ée]cnica|ensayos?\b|muestreo/i,
    revisar: [
      'Cada prueba se vincula con la obligación que verifica: método, muestra, criterio de aceptación, responsable, costo y qué pasa si no cumple.',
      'Ante un resultado cercano al límite, el protocolo permite decidir si cumple. No usa solo métodos subjetivos.',
    ],
    evidencia: ['el protocolo de pruebas, si se cita'],
  },
  {
    id: '4.3.1',
    nombre: 'Plazo de pago e intereses',
    grupo: 'pago',
    categoria: 'forma_de_pago',
    reconocer: /forma de pago|condiciones de pago|plazo (?:de|del|para el) pago|\bpagos?\s+(?:[úu]nico|parcial|parciales|a cuenta|mensual)|se pagar[áa]|el pago se|intereses legales/i,
    expresiones: [['forma de pago'], ['plazo de pago', 'intereses legales']],
    revisar: [
      'Si dice la oportunidad del pago (único o parciales), se entiende y es coherente con los entregables. Que no desarrolle el pago NO se observa: se completa en las bases y la proforma del contrato.',
      'Si fija el plazo: máximo 10 días hábiles desde la conformidad, prorrogable 5 días hábiles con justificación (Ley, 67.3). Las valorizaciones de obra tienen su propio plazo en el Reglamento.',
      'Los trámites internos no retrasan el inicio del plazo, y no se excluyen los intereses legales por demora (67.5).',
    ],
  },
  {
    id: '4.3.2',
    nombre: 'Documentos para el pago',
    grupo: 'pago',
    categoria: 'forma_de_pago',
    // «factura» sin límite de palabra también reconocía «monto facturado».
    reconocer: /comprobantes? de pago|\bfacturas?\b|gu[íi]as? de remisi[óo]n|valorizaci[óo]n|(?:para (?:efectos d)?el pago|documentos?[^.]{0,30}pago)/i,
    expresiones: [['documentación', 'para el pago', 'comprobante de pago']],
    revisar: [
      'Si dice qué documentos presenta el contratista, se entiende qué acredita cada uno. Que no los liste NO se observa.',
      'No se le piden documentos internos de la entidad (p. ej., el acta de conformidad) ni los que la entidad ya tiene (contrato, orden de servicio).',
      'No hay fórmulas abiertas («documentación necesaria») ni condiciones ajenas al contrato.',
    ],
  },
  {
    id: '4.3.3',
    nombre: 'Pago de las prestaciones accesorias',
    grupo: 'pago',
    categoria: 'forma_de_pago',
    reconocer: /prestaci[óo]n(?:es)? accesorias?/i,
    revisar: [
      'Si hay prestaciones accesorias, tienen forma de pago, conformidad y garantía propias o se dice que su precio está incluido.',
      'Su pago no depende de otra prestación con hitos distintos, no duplica cobros ni exige autofinanciarse.',
    ],
  },

  // ───────────── V. Recursos del contratista ─────────────
  {
    id: '5.1.1',
    nombre: 'RUC, RNP, objeto social, CCI y locadores',
    grupo: 'recursos',
    categoria: 'requisito_no_previsto',
    reconocer: /\bRUC\b|\bRNP\b|registro nacional de proveedores|objeto social|\bCCI\b|c[óo]digo de cuenta interbancari[ao]|locaci[óo]n de servicios|locador/i,
    expresiones: [['constancia', 'RNP', 'ficha RUC']],
    revisar: [
      // César, doc 18 (01/12/2026): «solo es una condición que todo proveedor debe contar».
      'RUC, RNP y objeto social son condiciones del proveedor: no se pide acreditarlos ni son requisitos de calificación. El CCI no se pide en la oferta.',
      'En locadores, las obligaciones no contradicen su autonomía (horario, subordinación).',
    ],
  },
  {
    id: '5.2.1',
    nombre: 'Infraestructura, herramientas, software y otras obligaciones',
    grupo: 'recursos',
    categoria: 'equipamiento_restrictivo',
    reconocer: /infraestructura|herramientas|movilidad|software|confidencialidad|obligaciones del (?:contratista|proveedor)/i,
    revisar: [
      'Cada recurso u obligación es necesario, proporcional, neutral y dice quién asume su costo y cuándo se acredita.',
      'No se exige autofinanciar la prestación ni marcas o recursos ajenos a la ejecución.',
      PARA_EL_MODELO.duracion,
    ],
  },
  {
    id: '5.3.1',
    nombre: 'Personal clave: cargos, actividades y formación',
    grupo: 'personal',
    categoria: 'personal_desproporcionado',
    reconocer: /personal (?:clave|propuesto|m[íi]nimo|requerido)|perfil (?:del|profesional)|formaci[óo]n acad[ée]mica|colegiad[oa]|colegiatura/i,
    expresiones: [['personal clave', 'formación académica']],
    revisar: [
      // Doc 18: «requisitos de pago». Son los de calificación: César lo confirmó (01/12/2026).
      'Describe con qué personal clave se ejecuta, sus actividades y su perfil. No es el lugar para establecer requisitos de calificación.',
      'Cada cargo es necesario para el objeto, sin perfiles incompatibles en una misma persona.',
      // César, doc 32 (28/12/2026): «carreras afines» es un término abierto. Antes decía lo contrario.
      PARA_EL_MODELO.afines,
      PARA_EL_MODELO.funciones,
      'La colegiatura y la habilitación se piden solo si la norma las exige para la función y en la etapa que corresponde.',
    ],
  },
  {
    id: '5.3.2',
    nombre: 'Personal no clave',
    grupo: 'personal',
    categoria: 'personal_desproporcionado',
    reconocer: /personal (?:no clave|de apoyo|operativo|t[ée]cnico|administrativo|auxiliar)|operari[oa]s/i,
    expresiones: [['personal no clave']],
    revisar: [
      'La dotación, los turnos y el perfil son razonables para las actividades de apoyo y dicen cómo se reemplaza.',
      PARA_EL_MODELO.noClave,
    ],
  },
  {
    id: '5.4',
    nombre: 'Equipamiento no estratégico',
    grupo: 'recursos',
    categoria: 'equipamiento_restrictivo',
    reconocer: /equipamiento|equipo m[íi]nimo|\bEPP\b|enseres|materiales y herramientas/i,
    revisar: [
      'Tiene función, cantidad y condición claras, y no es requisito de calificación.',
      'Exigir propiedad, marca, ubicación o acreditación anticipada tiene sustento.',
    ],
  },

  // ───────────── VI. Requisitos de calificación ─────────────
  {
    id: '6.1.1',
    nombre: 'Capacidad legal (habilitación)',
    grupo: 'calificacion',
    categoria: 'requisito_no_previsto',
    reconocer: /capacidad legal|habilitaci[óo]n|licencia de funcionamiento|autorizaci[óo]n (?:vigente|para)|registro (?:vigente|de empresas)/i,
    expresiones: [['capacidad legal', 'habilitación']],
    revisar: [
      'Solo se pide la habilitación que una norma exige al postor para la actividad económica objeto de la contratación.',
      'No son habilitación: licencia de funcionamiento genérica, RNP, ficha RUC, documentos del personal o del equipamiento, buenas prácticas ni características del producto, salvo que la norma sectorial lo imponga.',
      'Se pide a quien corresponde y con los documentos que la norma admite.',
      REQUISITOS_PARA_EL_MODELO.capacidad,
    ],
    evidencia: ['la norma sectorial que exige la habilitación'],
  },
  {
    id: '6.1.2',
    nombre: 'Experiencia del postor en la especialidad',
    grupo: 'calificacion',
    categoria: 'experiencia_restrictiva',
    reconocer: /experiencia (?:del (?:postor|proveedor)|en la especialidad|m[íi]nima)|monto facturado|(?:servicios|bienes|obras|contrataciones|consultor[íi]as) similares/i,
    expresiones: [['experiencia del postor', 'monto facturado'], ['servicios similares'], ['bienes similares'], ['obras similares']],
    revisar: [
      // Doc 18 no dice qué tope corresponde a cada objeto: sale de las bases estándar (revisadas el 01/12/2026).
      'En un procedimiento de selección, tope y periodo de las bases estándar: bienes, 3 veces la cuantía y 10 años; servicios en general, 3 veces y 15 años; comparación de precios, 3 veces y 10 años; consultoría en general, 1 vez y 15 años; mantenimiento vial, consultoría de obras y obras (por componente), 1 vez y 25 años. Si no se conoce la cuantía, el tope del monto es «no verificable».',
      'En bienes y servicios en general con procedimiento abreviado, a una micro o pequeña empresa no se le exige más del 25 % de la cuantía (art. 131).',
      'La definición de similares comparte naturaleza, uso y función: no exige componentes cerrados ni denominaciones literales, ni admite prestaciones de otra naturaleza (p. ej., obras como servicios similares). En obras y consultoría de obras se usa la especialidad y subespecialidad.',
      'La forma de acreditación es la de la base estándar, sin cambios.',
      REQUISITOS_PARA_EL_MODELO.postor,
    ],
    evidencia: ['la cuantía de la contratación', 'la base estándar aplicable'],
  },
  {
    id: '6.2.1',
    nombre: 'Calificaciones del personal clave',
    grupo: 'personal',
    categoria: 'personal_desproporcionado',
    reconocer: /t[íi]tulo (?:profesional|t[ée]cnico)|grado acad[ée]mico|bachiller|maestr[íi]a|doctorado|certificaci[óo]n(?:es)? (?:del|de) (?:personal|profesional)/i,
    expresiones: [['calificaciones del personal clave', 'título profesional']],
    revisar: [
      'El grado, título o certificación guarda relación con las funciones y no exige maestrías, doctorados ni certificaciones desproporcionadas.',
      'Se acredita como dice la base estándar, sin cambios. Las carreras que se admiten van por su nombre, sin «afines».',
      // César, doc 31 (22/12/2026): si otras carreras también sirven, «se debe sugerir ampliar».
      'Es un requisito mínimo: si otras carreras también pueden cumplir la función, se propone ampliar la lista para tener más postores.',
    ],
    evidencia: ['la base estándar aplicable'],
  },
  {
    id: '6.2.2',
    nombre: 'Experiencia del personal clave',
    grupo: 'personal',
    categoria: 'personal_desproporcionado',
    reconocer: /a[ñn]os de experiencia|experiencia (?:del personal|m[íi]nima de|no menor|como|espec[íi]fica)|meses de experiencia/i,
    expresiones: [['experiencia del personal clave', 'tiempo']],
    revisar: [
      'El tiempo es proporcional y el mínimo necesario; admite cargos equivalentes por sus funciones y no solo por el nombre del cargo, ni solo experiencia en el sector público. Si otros cargos también servirían, se propone agregarlos.',
      'El inicio del cómputo y los traslapes siguen la base estándar; no se computa desde la colegiatura si la norma no lo exige.',
      REQUISITOS_PARA_EL_MODELO.personal,
      'La forma de acreditación es la de la base estándar, sin cambios.',
    ],
    evidencia: ['la base estándar aplicable'],
  },
  {
    id: '6.2.3',
    nombre: 'Capacitación del personal clave',
    grupo: 'personal',
    categoria: 'personal_desproporcionado',
    reconocer: /capacitaci[óo]n[^.]{0,80}horas|horas (?:lectivas|acad[ée]micas|pedag[óo]gicas)|diplomados?|cursos?\b/i,
    expresiones: [['capacitación', 'personal clave', 'horas']],
    revisar: [
      // Doc 18 pone las 120 horas para todos: solo están en las bases de servicios en general.
      'En servicios en general, la base estándar admite hasta 120 horas. En otros objetos, primero verifica si la base estándar permite pedirla; si no se tiene, es «no verificable».',
      'La materia se vincula con las funciones y admite temas equivalentes; no restringe el tipo de horas ni exige que la dicte un fabricante o una sola institución.',
      REQUISITOS_PARA_EL_MODELO.capacitacion,
      'La forma de acreditación es la de la base estándar, sin cambios.',
    ],
    evidencia: ['la base estándar aplicable'],
  },
  {
    id: '6.3.1',
    nombre: 'Equipamiento estratégico',
    grupo: 'recursos',
    categoria: 'equipamiento_restrictivo',
    reconocer: /equipamiento estrat[ée]gico|maquinaria|antig[üu]edad (?:m[áa]xima|no mayor)|a[ñn]o de fabricaci[óo]n|tarjeta de propiedad/i,
    expresiones: [['equipamiento estratégico']],
    revisar: [
      'Es necesario y preciso en cantidad y capacidad, y coincide con la estructura de costos o el expediente técnico; no incluye oficinas, locales ni software no previsto.',
      'Admite propiedad, posesión, alquiler o compromiso. Una antigüedad o año de fabricación no es requisito de calificación.',
      'La etapa y la forma de acreditación son las de la base estándar, sin agregar tarjetas de propiedad, SOAT, revisión técnica, seguros u otros documentos.',
      REQUISITOS_PARA_EL_MODELO.equipamiento,
    ],
    evidencia: ['la estructura de costos o el expediente técnico', 'la base estándar aplicable'],
  },
  {
    id: '6.3.2',
    nombre: 'Infraestructura estratégica',
    grupo: 'recursos',
    categoria: 'equipamiento_restrictivo',
    reconocer: /infraestructura estrat[ée]gica|planta de (?:operaciones|producci[óo]n)|centro de acopio|contar con (?:un )?(?:taller|local|almac[ée]n)/i,
    expresiones: [['infraestructura estratégica']],
    revisar: [
      'Se justifica en la estrategia de contratación y es para ejecutar el objeto, no para trámites administrativos.',
      'La ubicación no se limita a un distrito o zona reducida sin sustento, y se admiten títulos distintos de la propiedad.',
      REQUISITOS_PARA_EL_MODELO.infraestructura,
      'La etapa y la forma de acreditación son las de la base estándar.',
    ],
    evidencia: ['la estrategia de contratación', 'la base estándar aplicable'],
  },
  {
    id: '6.3.3',
    nombre: 'Participación en consorcios',
    grupo: 'calificacion',
    categoria: 'experiencia_restrictiva',
    reconocer: /consorci/i,
    expresiones: [['participación en consorcio', 'número máximo de consorciados']],
    revisar: [
      'El número máximo de integrantes y los porcentajes mínimos tienen sustento en la estrategia de contratación.',
      'El máximo de integrantes por el porcentaje mínimo de cada uno no supera 100 %, y el mínimo de quien acredita más experiencia no es menor que el de los demás.',
      'La regla es la misma en todo el documento.',
      REQUISITOS_PARA_EL_MODELO.consorcio,
    ],
    evidencia: ['la estrategia de contratación'],
  },
];

const POR_ID = new Map(CONTROLES.map((c) => [c.id, c]));

export const controlPorId = (id: string | undefined | null): ControlDelIndice | undefined => (id ? POR_ID.get(id.trim()) : undefined);

export const capituloDelControl = (id: string): Capitulo => Number(id.split('.')[0]) as Capitulo;

/** ¿Corresponde a este objeto? Sin objeto indicado se revisan todos. */
export function aplicaAlObjeto(c: ControlDelIndice, objeto: ObjetoDeContratacion | null | undefined): boolean {
  return !c.soloPara || !objeto || c.soloPara.includes(objeto);
}

/**
 * El capítulo de un hallazgo sin control (uno propio del usuario, o de una
 * evaluación anterior al índice): por su categoría.
 */
const CAPITULO_DE_CATEGORIA: Record<string, Capitulo> = {
  finalidad_publica_debil: 1,
  direccionamiento_marca: 2,
  especificaciones_ambiguas: 2,
  incoherencia: 2,
  plazos_insustentables: 3,
  entregables_incompletos: 3,
  penalidades: 3,
  garantias: 3,
  otro: 3,
  conformidad: 4,
  forma_de_pago: 4,
  equipamiento_restrictivo: 5,
  personal_desproporcionado: 5,
  experiencia_restrictiva: 6,
  requisito_no_previsto: 6,
};

export function capituloDelHallazgo(h: { control?: string; categoria: string }): Capitulo {
  return controlPorId(h.control) ? capituloDelControl(h.control!) : (CAPITULO_DE_CATEGORIA[h.categoria] ?? 3);
}

// ───────────── El resultado de cada control ─────────────

/**
 * Los cinco estados de César («Criterios para la evaluación de
 * requerimientos», 01/12/2026) y uno técnico, «No evaluado»: sin él no se
 * distingue «cumple» de «no se pudo revisar».
 */
export type EstadoDelControl =
  /** Cumple: está incorporado y satisface la regla aplicable. */
  | 'conforme'
  /** Observado: existe, pero es incompleto, ambiguo, contradictorio, desproporcionado o contrario a la regla. */
  | 'con_observacion'
  /** Omitido: es exigible y se confirma su ausencia en los documentos pertinentes. */
  | 'omitido'
  /** No verificable: falta un documento o dato decisivo, y se dice cuál. */
  | 'no_verificable'
  /** No aplica: fuera del objeto, régimen o etapa, o no se activa. */
  | 'no_corresponde'
  /** Falló o no alcanzó el tiempo: nunca se muestra como «Cumple». */
  | 'no_evaluado'
  /** Ya no se asigna: solo está en evaluaciones del 01/12/2026. */
  | 'no_previsto';

export const NOMBRE_ESTADO: Record<EstadoDelControl, string> = {
  conforme: 'Cumple',
  con_observacion: 'Observado',
  omitido: 'Omitido',
  no_verificable: 'No verificable',
  no_corresponde: 'No aplica',
  no_evaluado: 'No evaluado',
  no_previsto: 'No previsto',
};

export interface ResultadoDelControl {
  id: string;
  estado: EstadoDelControl;
  /** Por qué, en una oración. */
  motivo: string;
  /** En «No verificable»: el documento que permitiría comprobarlo. */
  falta?: string;
  /** Cláusulas del requerimiento que lo tratan. */
  clausulas: number;
  /** Criterios que se contradicen sobre este control (César, respuesta 3). */
  discrepancias?: Discrepancia[];
}

/** ¿El hallazgo es de este control? Uno repetido en varios se junta y los conserva (`tambien`). */
export const esDelControl = (h: { control?: string; tambien?: string[] }, id: string): boolean =>
  h.control === id || !!h.tambien?.includes(id);

/**
 * Cierra los estados con la lista FINAL de hallazgos. El auditor general y
 * los controles propios también observan: sin esto, un control podía salir
 * «Conforme» con una observación al lado. Si falta un contenido exigible
 * queda «Omitido», aunque tenga otras observaciones.
 */
export function cerrarEstados(
  controles: ResultadoDelControl[],
  hallazgos: Array<{ control?: string; tambien?: string[]; omision?: unknown }>,
): ResultadoDelControl[] {
  return controles.map((r) => {
    const suyos = hallazgos.filter((h) => esDelControl(h, r.id));
    if (suyos.length === 0) return r;
    const estado: EstadoDelControl = suyos.some((h) => h.omision) ? 'omitido' : 'con_observacion';
    const { falta: _falta, ...resto } = r;
    return { ...resto, estado, motivo: r.estado === estado ? r.motivo : `${suyos.length} ${suyos.length === 1 ? 'observación' : 'observaciones'}.` };
  });
}
