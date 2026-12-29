/**
 * El documento 19 de César dentro de la revisión de cada capítulo.
 *
 * César mandó tres documentos «para la funcionalidad de EVALUACIÓN DE
 * BASES» (07/12/2026): el 18 (índice maestro, ya en el Capítulo III), el
 * 19 (los 33 factores de evaluación) y las «Instrucciones del sistema
 * A-LexIA … según tipo y objeto de contratación» (los siete bloques de
 * revisión y los controles de cada formato).
 *
 * POR QUÉ ASÍ, Y NO UN JUEZ MÁS
 *
 * En las bases de obras, la evaluación completa ya usa 284 de los 285
 * segundos de la ruta (prueba del 07/12/2026). Un juez por bloque o por
 * factor no cabe. En cambio, la revisión de cada capítulo ya existe y
 * corre en paralelo: se le dice qué bloques le tocan a ese capítulo, qué
 * controles añade el formato y, en el Capítulo IV, las reglas solo de los
 * factores que las bases eligieron (el cuadro resumen se lee sin modelo,
 * en `reglas-fijas.ts`). Mismo número de llamadas.
 *
 * Lo que ya se comprueba por código (suma del cuadro, tope de la oferta
 * económica, factores obligatorios del Vaso de Leche, mínimos de expertos
 * y de la propuesta arquitectónica, jurado, notas y corchetes) no se repite
 * aquí: el modelo lo vería distinto cada vez.
 *
 * Los topes que el documento 19 da «si la plantilla lo establece» (5
 * puntos, 10 por mejora, 9 350 UIT…) van como condicionales: el modelo
 * los aplica solo si el estándar que tiene delante los fija. César,
 * 10/12/2026 (respuestas 6c a 6f): los umbrales, puntajes y tramos de
 * cada factor «debe[n] evaluarse según lo establecido en las bases
 * estándar y resoluciones del tribunal…, opiniones, pronunciamientos y
 * otros». No ponemos números propios donde el estándar no los da. Las
 * horas de capacitación se comprueban por código (`capacitacion.ts`).
 */
import { MONTOS, lineaDelAnio } from '@/lib/normativa/montos-del-anio';
import type { FactorDelCuadro } from './reglas-fijas';
import { PARA_EL_MODELO } from './personal-y-garantia';
import { REQUISITOS_PARA_EL_MODELO } from './requisitos-de-calificacion';
import { CUENTAS_PARA_EL_MODELO } from './cuentas';

// ───────────── Los siete bloques ─────────────

type Parte = 'generalidades' | 'procedimiento' | 'requerimiento' | 'evaluacion' | 'contrato';

/** Qué parte de las bases es el capítulo, por su título. */
export function parteDelCapitulo(titulo: string): Parte {
  const t = titulo.toUpperCase();
  if (/EVALUACI/.test(t)) return 'evaluacion';
  if (/REQUERIMIENTO|T[ÉE]RMINOS\s+DE\s+REFERENCIA|ESPECIFICACIONES/.test(t)) return 'requerimiento';
  if (/PROCEDIMIENTO/.test(t)) return 'procedimiento';
  if (/PROFORMA|CONTRATO/.test(t)) return 'contrato';
  return 'generalidades';
}

/** Los bloques de las «Instrucciones» (punto 2) que tocan a cada parte. */
const BLOQUES: Record<Parte, string> = {
  generalidades: `Bloque «Datos del procedimiento»: cruza nomenclatura, objeto, cuantía, moneda, ítems, sistema de contratación, plazo y financiamiento con el resto de las bases. Comprueba que la modalidad proceda por la cuantía, la convocatoria de origen, la ficha o el sistema de entrega, según corresponda.`,
  procedimiento: `Bloque «Admisión»: identifica cada documento, anexo, firmante, oportunidad y consecuencia. Todo documento agregado debe tener respaldo en el estándar; distingue lo subsanable de lo que altera la oferta.
Bloque «Datos del procedimiento»: cronograma, hitos e integración coherentes con el resto de las bases.
Bloque «Perfeccionamiento»: documentos y plazos de suscripción, garantías y sus excepciones, y lo que se acredita recién al suscribir. Diplomas, CV o títulos del personal no clave y la posesión de equipos no estratégicos no se piden en la oferta: solo para el perfeccionamiento o la ejecución.`,
  requerimiento: `Bloque «Requerimiento»: finalidad, alcance, cantidades, unidades, lugares, plazo y evento de inicio, entregables, obligaciones, conformidad, pago y riesgos asignados. Detecta marcas sin sustento, exigencias desproporcionadas y prestaciones que no puedan definirse con la información publicada.
Bloque «Calificación»: requisitos obligatorios y facultativos y qué condición activa cada uno; habilitación, experiencia y similares, topes, moneda, cómputo y medios de prueba; personal, equipamiento y capacidad económica por separado, con su oportunidad de acreditación; reglas MYPE, consorcios y atribución de experiencia cuando correspondan.
Bloque «Personal y garantía comercial» (documento 32 de César): ${PARA_EL_MODELO.afines} ${PARA_EL_MODELO.noClave} ${PARA_EL_MODELO.funciones} ${PARA_EL_MODELO.garantia} ${PARA_EL_MODELO.duracion}
Bloque «Requisitos de calificación» (documento 32 de César, fase 3): capacidad legal: ${REQUISITOS_PARA_EL_MODELO.capacidad} Experiencia del postor: ${REQUISITOS_PARA_EL_MODELO.postor} Experiencia del personal clave: ${REQUISITOS_PARA_EL_MODELO.personal} Capacitación: ${REQUISITOS_PARA_EL_MODELO.capacitacion} Equipamiento: ${REQUISITOS_PARA_EL_MODELO.equipamiento} Infraestructura: ${REQUISITOS_PARA_EL_MODELO.infraestructura} Consorcio: ${REQUISITOS_PARA_EL_MODELO.consorcio}`,
  evaluacion: `Bloque «Cuentas» (documento 32 de César, fase 4): ${CUENTAS_PARA_EL_MODELO}
Bloque «Evaluación y puntaje»: para cada factor, habilitación en el estándar, evaluador, evidencia, oportunidad, fórmula o guía, tramos, topes y efecto de no acreditarlo. Prueba mentalmente los límites, los valores intermedios y la ausencia de evidencia: cada valor posible debe dar un único puntaje. La oferta igual al mínimo exigido recibe 0 puntos; el mismo mérito se puntúa una sola vez; un factor facultativo no acreditado solo pierde su puntaje, no excluye. Distingue factores, bonificaciones y desempates. Detecta subjetividad («a criterio del evaluador», «mejor propuesta») y puntaje por cumplir un mínimo obligatorio. Compara cada factor con lo que el requerimiento fija de lo mismo (horas y temas de la capacitación, plazo de la garantía comercial, mantenimiento, plazo de entrega; César, documento 32): una mejora sobre el mínimo es normal; se observa si el factor mide otra cosa, si no hay un mínimo desde donde contar o si el tramo más bajo no lo supera.`,
  contrato: `Bloque «Contrato»: cruza la proforma con el plazo, el reajuste, los pagos, los seguros, las penalidades, la conformidad y la liquidación del requerimiento. Los compromisos que dieron puntaje deben quedar exigibles, y las sustituciones de personal deben preservar las condiciones que lo dieron (art. 189 del Reglamento).`,
};

// ───────────── Los controles de cada formato ─────────────

/**
 * Lo propio de cada formato (punto II del documento de instrucciones y
 * punto 3 de las «Instrucciones»). La numeración be-N es la de la serie
 * vigente (7614342-N): be-1 es el formato 01.
 */
const DEL_FORMATO: Record<string, Partial<Record<Parte, string[]>>> = {
  'be-1': {
    procedimiento: ['Cronograma de la licitación pública: consultas y observaciones en no menos de 7 días hábiles; presentación de ofertas en no menos de 7 días hábiles desde la integración.'],
    evaluacion: ['Rechazo de ofertas por debajo de la cuantía: debe pedirse la estructura de costos con un plazo mínimo de dos días hábiles para responder, antes de la decisión motivada (numerales 132.5 y 132.6 del Reglamento).'],
    requerimiento: ['Entrega única o periódica, instalación y mantenimiento en llave en mano, protocolo de muestras, garantía y repuestos.'],
  },
  'be-2': {
    procedimiento: ['Cronograma de la abreviada: consultas y observaciones en no menos de 3 días hábiles; presentación de ofertas en no menos de 3 días hábiles.'],
    evaluacion: [
      'Rechazo de ofertas por debajo de la cuantía: estructura de costos con un plazo mínimo de dos días hábiles para responder (numerales 132.5 y 132.6 del Reglamento).',
      'Si la oferta económica tiene más de 40 puntos, que el bien esté homologado y la homologación comprenda el objeto.',
    ],
    generalidades: ['Procedencia de la abreviada, alcance de la homologación y reglas diferenciadas para MYPE.'],
  },
  'be-3': {
    requerimiento: ['Cuadro de entregas periódicas con plazos, cantidades y lugares definidos. Ración, composición, valores nutricionales, procesamiento, origen de los insumos y prueba de aceptabilidad; distingue el mínimo obligatorio del mérito que se puntúa.'],
    evaluacion: ['Preferencia de los consumidores: debe exigirse el certificado de aceptabilidad conforme a la ISO 4121 o la NTP-ISO 4121; su omisión es posible vicio de nulidad (Ley N° 27470, art. 4.1).'],
  },
  'be-4': {
    requerimiento: ['Cuadro de entregas periódicas con plazos, cantidades y lugares definidos. Ración, composición, procesamiento, origen y prueba de aceptabilidad (antes de las ofertas y a cargo del participante: lo ordena el Anexo N° 18, no se observa); tratamiento del producto 100 % nacional cuando proceda.'],
    evaluacion: ['Preferencia de los consumidores: certificado de aceptabilidad conforme a la ISO 4121 o la NTP-ISO 4121 (Ley N° 27470, art. 4.1). Tramos de puntaje de la abreviada.'],
  },
  'be-5': {
    generalidades: ['En solo construcción: que conste el expediente técnico aprobado y la disponibilidad física del terreno. CUI, sistema de entrega y presupuesto por componente.'],
    evaluacion: [
      'Solo construcción: oferta limitada entre el 95 % y el 110 % de la cuantía, o fija al 100 %. Diseño y construcción: ejecución fija al 100 % y diseño con piso no menor al 90 % de su cuantía.',
      'En diseño y construcción, si se negocia por superar la cuantía, solo se reduce el componente de diseño; el monto de ejecución no se toca.',
    ],
    requerimiento: ['BIM y EIR, reajustes, adelantos y Junta de Prevención y Resolución de Disputas cuando correspondan.'],
  },
  'be-6': {
    generalidades: ['En solo construcción: expediente técnico aprobado y disponibilidad física del terreno. Cuantía o convocatoria de origen que habilita la abreviada.'],
    evaluacion: [
      'Solo construcción: oferta limitada entre el 95 % y el 110 % de la cuantía, o fija al 100 %. Diseño y construcción: ejecución fija al 100 % y diseño con piso no menor al 90 %.',
      'Factores con guía de puntuación: el evaluador debe estar habilitado para ellos.',
    ],
    requerimiento: ['Etapa en que se acreditan el personal y el equipamiento (oferta o suscripción del contrato). BIM, reajustes, adelantos.'],
  },
  'be-7': {
    generalidades: ['Programa arquitectónico, terreno, parámetros urbanísticos y nivel de desarrollo exigido.'],
    evaluacion: ['La evaluación técnica la conduce obligatoriamente un jurado (art. 135 del Reglamento), con guía e informe.'],
  },
  'be-8': {
    evaluacion: ['La oferta económica se evalúa después de la técnica y solo para quienes alcancen el puntaje técnico mínimo de 70 puntos.'],
    procedimiento: ['Subcontratación: debe elegirse una de las dos opciones del estándar: permitirla hasta el 40 % indicando las prestaciones esenciales que no se subcontratan, o prohibirla. Permitirla con las prestaciones esenciales en blanco es un defecto.'],
    requerimiento: ['Dotación, turnos, frecuencias, insumos, niveles de servicio, continuidad y reemplazos.'],
  },
  'be-9': {
    evaluacion: ['La oferta económica se evalúa después de la técnica y solo para quienes alcancen el puntaje técnico mínimo de 70 puntos.'],
    procedimiento: ['Subcontratación: una de las dos opciones del estándar (hasta el 40 % con las prestaciones esenciales no subcontratables indicadas, o prohibición).'],
    requerimiento: ['Topes de experiencia de la abreviada, reglas MYPE y medios de acreditación del personal o su capacitación.'],
  },
  'be-10': {
    procedimiento: ['Si evalúa un jurado, la recepción, la admisión y la calificación son de la DEC; el jurado solo hace la evaluación técnica.'],
    evaluacion: ['Puntaje técnico mínimo de 70 puntos para abrir la oferta económica.'],
    requerimiento: ['Insumos, etapas, entregables y criterios de aceptación.'],
  },
  'be-11': {
    procedimiento: ['Si evalúa un jurado, la recepción, la admisión y la calificación son de la DEC; el jurado solo hace la evaluación técnica.'],
    evaluacion: ['Puntaje técnico mínimo de 70 puntos para abrir la oferta económica. La formación adicional del líder se evalúa aparte de la del resto del equipo cuando el estándar lo prevé.'],
    requerimiento: ['Cuantía, topes y reglas MYPE de la abreviada.'],
  },
  'be-12': {
    evaluacion: [
      'Oferta económica limitada: descalificación expresa de las ofertas inferiores al 90 % de la cuantía, con la regla de decimales (si el límite tiene más de dos decimales, se aumenta en un dígito el segundo decimal, sin redondear).',
      'Si en las actuaciones preparatorias consta que la consultoría usa BIM, debe estar el factor Plan de Ejecución BIM (BEP).',
    ],
    requerimiento: ['Distingue formulación, diseño, revisión y supervisión; especialidad, subespecialidad, personal y equipamiento.'],
  },
  'be-13': {
    evaluacion: [
      'Oferta económica limitada: descalificación expresa bajo el 90 % de la cuantía, con la regla de decimales sin redondeo.',
      'BEP si consta BIM; monitoreo y demás factores solo si el estándar los habilita para la prestación.',
    ],
    requerimiento: ['Procedencia de la abreviada y oportunidad para acreditar los recursos.'],
  },
  'be-14': {
    evaluacion: ['Oferta limitada: banda del 95 % al 110 % de la cuantía, con la regla de decimales sin redondeo para el límite inferior. Oferta fija al 100 %: sin puntaje económico y evaluación técnica sobre 100.'],
    procedimiento: ['La estructura de costos la notifica la DEC por indicación del jurado y se la traslada para su análisis.'],
    requerimiento: ['Inventario, tramos, niveles de servicio, medición y método económico aplicable.'],
  },
  'be-15': {
    evaluacion: ['Oferta limitada: banda del 95 % al 110 % con la regla de decimales sin redondeo; oferta fija al 100 %: sin puntaje económico.'],
    requerimiento: ['Movilización, frecuencias, precios, deducciones y conformidad.'],
  },
  'be-16': {
    evaluacion: ['Oferta económica fija al 100 % de la cuantía, sin puntaje (art. 134 del Reglamento).'],
    requerimiento: ['Funciones, cuantía y credenciales mínimas según el cargo.'],
  },
  'be-17': {
    procedimiento: ['Período de lances en línea de una hora como mínimo.'],
    requerimiento: ['Ficha técnica y documentos complementarios vigentes; ninguna condición incompatible con la ficha ni requisitos de calificación adicionales a ella.'],
  },
  'be-18': {
    procedimiento: [
      'Invitación a no menos de tres proveedores.',
      'Debe constar la advertencia: «Para proceder a la evaluación de la oferta económica se debe contar con al menos dos (2) ofertas que cumplan los requisitos de calificación».',
    ],
    generalidades: ['Causal o supuesto habilitante y cuantía.'],
  },
  'be-19': {
    generalidades: ['Causal, sustento, autoridad competente y aprobación.'],
  },
};

// ───────────── Los 33 factores ─────────────

/**
 * Las reglas de cada factor del documento 19, resumidas. Se reconocen por
 * el nombre que les dan las bases en el cuadro resumen.
 */
const FACTORES: Array<{ nombre: RegExp; regla: string }> = [
  {
    nombre: /OFERTA\s+ECON[ÓO]MICA/i,
    regla: 'Oferta económica: fórmula Po = (Mb × Pmax) / Mo con el menor monto válido del mismo ítem. Evaluación posterior: técnica y económica sobre 100 cada una y C1 + C2 = 1 con los coeficientes del estándar. Sin fórmulas alteradas ni coeficientes indefinidos.',
  },
  {
    nombre: /PLAZO\s+DE\s+(?:ENTREGA|PRESTACI)/i,
    regla: 'Plazo: ofertar el plazo máximo del requerimiento da 0 puntos; solo se puntúan mejoras. Sin tramos superpuestos, días sin puntaje ni expresiones abiertas («de inmediato»). Se acredita con declaración jurada; no con cronogramas, cartas del fabricante ni constancias de stock si el estándar no las prevé. Tampoco un desglose del plazo por entregable (Pronunciamiento N° 199-2026/OECE-DSAT). En servicios, debe sustentarse en la estrategia de contratación.',
  },
  {
    nombre: /SOSTENIBILIDAD\s+SOCIAL/i,
    regla: 'Sostenibilidad social: cada práctica debe tener relación con el objeto; tope de 5 puntos si el estándar lo fija. SA 8000 con certificador acreditado ante SAAS, vigente a la presentación de ofertas; el umbral de 9 350 UIT, solo como lo fije el estándar. No acreditar no excluye. En consorcio, no exigir la práctica a todos sin habilitación. Observar «otras certificaciones similares a criterio del evaluador».',
  },
  {
    nombre: /SOSTENIBILIDAD\s+AMBIENTAL/i,
    regla: 'Sostenibilidad ambiental: tope de 5 puntos si el estándar lo fija; ISO 14001 o ISO 50001 con certificador acreditado para ese sistema; titular, alcance, sede y vigencia verificables. No acreditar no excluye.',
  },
  {
    nombre: /INTEGRIDAD/i,
    regla: 'Integridad: copia simple del certificado ISO 37001 o NTP equivalente, con certificador acreditado (INACAL u otro con reconocimiento internacional). Por el Acuerdo de Sala Plena N° 005-2026/TCP, durante la transición (hasta el 28/02/2027) se puntúan la versión 2016 y la 2025 si están vigentes. Las actividades del certificado no tienen que coincidir con el objeto. No pedir legalización, informes de auditoría ni certificadora exclusiva. Tope de 5 puntos si el estándar lo fija; 0 puntos al que no acredita; nunca condición de admisión ni calificación. Es un factor transversal: no exige relación con el objeto (Pronunciamiento N° 245-2026/OECE-DSAT).',
  },
  {
    nombre: /GARANT[ÍI]A\s+COMERCIAL/i,
    regla: 'Garantía comercial: el plazo igual al mínimo del requerimiento da 0 puntos; el primer tramo debe empezar por encima del mínimo. Se acredita con declaración jurada si el estándar la prevé; no con cartas del fabricante, pólizas ni constancias de distribuidor. No confundir con las garantías del contrato ni con la responsabilidad del art. 69 de la Ley N° 32069.',
  },
  {
    nombre: /DISPONIBILIDAD\s+DE\s+SERVICIOS|REPUESTOS/i,
    regla: 'Disponibilidad de servicios y repuestos: localidades de entrega o aledañas identificadas; sin campos en blanco, «otras ciudades del Perú», exclusividad de distrito, taller propio o concesionario. Declaración jurada como medio si el estándar la prevé; no licencias, alquileres, títulos ni stock.',
  },
  {
    nombre: /CAPACITACI[ÓO]N\s+AL\s+PERSONAL\s+DE\s+LA\s+ENTIDAD|^CAPACITACI[ÓO]N$/i,
    regla: 'Capacitación al personal de la entidad: el perfil del capacitador no puede exigir más que bachiller o título y, de corresponder, hasta dos años de experiencia; sin maestrías ni certificaciones de marca. Se acredita con declaración jurada del postor, no con CV ni diplomas. Los tramos empiezan por encima de lo que ya exige el requerimiento. En consultoría en general, una sola opción: personas fijas y horas puntuadas, u horas fijas y personas puntuadas. Compara la materia, el público, las horas y el perfil del capacitador con los del requerimiento: deben coincidir (Pronunciamiento N° 729-2026/OECE-DSAT).',
  },
  {
    nombre: /MEJORAS?\s+(?:AL|A\s+LOS|A\s+LAS)\b/i,
    regla: 'Mejoras: cada mejora debe ser un valor adicional definido, sin costo para la entidad, que preserve el objeto; hasta 10 puntos por mejora si el estándar lo fija. Observar fórmulas abiertas («cualquier mejora tecnológica»). Cada mejora dice qué se ofrece, cuánto y con qué documento se acredita; lo que el requerimiento ya exige no es mejora, y los rangos empiezan por encima de ese mínimo (Pronunciamiento N° 193-2026/OECE-DSAT). Si la opción exige guía, el evaluador es el jurado.',
  },
  {
    nombre: /VALORES?\s+NUTRICIONAL/i,
    regla: 'Valores nutricionales (Vaso de Leche): factor obligatorio e independiente, no dentro de «Mejoras». Ración diaria completa según la RM N° 711-2002-SA/DM: mínimo 207 kcal; energía de 12–15 % proteínas, 20–25 % grasas y 60–68 % carbohidratos. Unidad de comparación clara (100 g, ración, seco o reconstituido) y tramos sin huecos.',
  },
  {
    nombre: /CONDICIONES\s+DE\s+PROCESAMIENTO/i,
    regla: 'Condiciones de procesamiento (Vaso de Leche): factor obligatorio e independiente y desarrollado. Observar planta propia, certificado a nombre exclusivo del postor, certificadora determinada o antigüedad documental fija sin sustento (Pronunciamiento N° 274-2026/OECE-DSAT).',
  },
  {
    nombre: /COMPONENTES?\s+NACIONAL/i,
    regla: 'Componentes nacionales (Vaso de Leche): exactamente 90 % da 0 puntos; más de 90 % y hasta 100 % según la escala; menos de 90 % no cumple. Si el producto se exige 100 % nacional, el factor se omite para ese producto. Tramos sin huecos (p. ej., 90,01–90,99 % si el primer tramo empieza en 91 %). Se acredita con declaración jurada.',
  },
  {
    nombre: /PREFERENCIA\s+DE\s+LOS\s+CONSUMIDORES/i,
    regla: 'Preferencia de los consumidores (Vaso de Leche): factor obligatorio. Puntúa con el certificado de aceptabilidad (ISO 4121:2003 o NTP-ISO 4121), con emisor acreditado; el acta documenta, el certificado acredita. Prueba entre la integración y un día antes de las ofertas, con beneficiarios del programa, anonimato y sin intervención de los proveedores. Que la prueba sea antes de las ofertas y que el participante contrate a la certificadora lo ordena el Anexo N° 18 de las bases estándar: no lo observes.',
  },
  {
    nombre: /EXPERIENCIA\s+(?:ADICIONAL\s+)?DEL\s+POSTOR|EXPERIENCIA\s+EN\s+LA\s+ESPECIALIDAD/i,
    regla: 'Experiencia del postor: premia un acumulado superior al mínimo de calificación; el total válido se ubica en la escala sin restar el mínimo. Tres veces la cuantía, 15 o 25 años y hasta 20 contrataciones solo donde el estándar los fije. En expertos y gerentes, el factor se mide en tiempo, con al menos 25 puntos.',
  },
  {
    nombre: /EXPERIENCIA\s+(?:ESPEC[ÍI]FICA\s+)?ADICIONAL\s+DEL\s+PERSONAL|EXPERIENCIA\s+DEL\s+PERSONAL\s+CLAVE/i,
    regla: 'Experiencia adicional del personal clave: si el estándar pide un año adicional, con 3 años de mínimo cuenta desde 4. En la metodología porcentual, la unidad son personas, no especialidades; respeta «50 % o más» frente a «más del 50 %». Traslapes una sola vez; sin cómputo desde la colegiatura si el estándar no lo dice. La sustitución preserva lo que dio puntaje (art. 189). Los cargos y los trabajos que cuentan se describen igual que en el requerimiento; solo se puntúa lo que supera el mínimo de calificación (Pronunciamiento N° 248-2026/OECE-DSAT).',
  },
  {
    nombre: /GESTI[ÓO]N\s+DE\s+RIESGOS/i,
    regla: 'Gestión de riesgos: si el estándar lo reserva al jurado con guía, la guía debe estar en las bases (Pronunciamiento N° 275-2026/OECE-DSAT). No premiar que el postor asuma riesgos de predios, permisos o interferencias que son de la entidad. La matriz de riesgos de la entidad (arts. 128 y 156) subsiste aunque no haya factor.',
  },
  {
    nombre: /PLANIFICACI[ÓO]N\s+DETALLADA/i,
    regla: 'Planificación detallada: jurado y guía publicada si el estándar lo reserva (Pronunciamiento N° 275-2026/OECE-DSAT). MS Project, Primavera P6 o equivalentes solo si el estándar los admite; nunca un software exclusivo.',
  },
  {
    nombre: /TECNOLOG[ÍI]A\s+Y\s+M[ÉE]TODOS/i,
    regla: 'Tecnología y métodos innovadores: jurado y guía publicada si el estándar lo reserva. Criterios verificables y neutrales; admitir equivalentes de cualquier software; sin costos de licencias para la entidad. Si BIM ya es obligatorio o hay factor BEP, no puntuar dos veces lo mismo.',
  },
  {
    nombre: /GESTI[ÓO]N\s+DE\s+(?:LA\s+)?CALIDAD/i,
    regla: 'Gestión de la calidad: ISO 9001:2015 o NTP-ISO 9001:2015, copia simple, con cobertura efectiva; el domicilio fiscal distinto no quita puntaje. Tope de 5 puntos cuando corresponda. Las certificaciones del personal clave con umbral de cuantía mayor a 9 350 UIT solo si el estándar lo exige. No puntuar el mismo sistema en dos prácticas (Pronunciamiento N° 690-2026/OECE-DSAT).',
  },
  {
    nombre: /PROPUESTA\s+ARQUITECT/i,
    regla: 'Propuesta arquitectónica: jurado de tres o cinco arquitectos (art. 135); se acredita con planos y memoria descriptiva; criterios observables en una guía, no «mejor estética» ni «mayor innovación».',
  },
  {
    nombre: /METODOLOG[ÍI]A/i,
    regla: 'Metodología propuesta: en el formato abreviado de consultoría, puntaje íntegro si se desarrolla el contenido mínimo (enfoque, instrumentos, fases y recursos, seguimiento, aplicación de resultados) o 0 puntos; observar el reparto por apartados sin habilitación. En supervisión de obra no procede si el estándar no lo habilita (Pronunciamiento N° 208-2026/OECE-DSAT).',
  },
  {
    nombre: /CALIFICACIONES\s+ADICIONALES\s+DEL\s+PERSONAL|FORMACI[ÓO]N\s+ACAD[ÉE]MICA\s+ADICIONAL/i,
    regla: 'Calificaciones adicionales del personal clave: no puntuar la credencial que ya basta para calificar. En el formato abreviado de consultoría, el líder se evalúa aparte y el resto suma un punto por profesional con una formación superior al mínimo (dos grados de la misma persona son un profesional). Grados verificables en SUNEDU o MINEDU.',
  },
  {
    nombre: /CAPACITACI[ÓO]N\s+DEL\s+PERSONAL\s+CLAVE/i,
    regla: 'Capacitación del personal clave: no puntuar el mínimo exacto; las horas, dentro del tope que fija el corchete del estándar; conversiones (16 horas por crédito, antigüedad de 10 años) solo si el estándar las prevé.',
  },
  {
    nombre: /SEGURIDAD\s+Y\s+SALUD/i,
    regla: 'Seguridad y salud: ISO 45001:2018 o NTP-ISO 45001:2018 o equivalente; 15 puntos o el umbral de 9 350 UIT solo si el estándar los fija. No se puntúa lo que ya es obligatorio por la Ley N° 29783 o el D.S. N° 011-2019-TR (EPP, inducción, plan de SST, SCTR).',
  },
  {
    nombre: /MONITOREO\s+Y\s+CONTROL/i,
    regla: 'Monitoreo y control: propio de la supervisión de obra (numeral 187.3). Con guía, el evaluador es el jurado y la guía se publica (Pronunciamiento N° 294-2026/OECE-DSAT). EVA o un software se dan como ejemplo, no como exigencia.',
  },
  {
    nombre: /\bBEP\b|EJECUCI[ÓO]N\s+BIM/i,
    regla: 'Plan de Ejecución BIM (BEP): los EIR deben estar publicados (Guía Nacional BIM, Formatos 04 y 05). Si BIM es obligatorio, el factor no se omite; sin habilitación, se suprime y se redistribuye. La falta del BEP no excluye salvo disposición que lo autorice.',
  },
  {
    nombre: /GESTI[ÓO]N\s+DE\s+PROCURA/i,
    regla: 'Gestión de procura: jurado si el estándar reserva la guía. En la licitación pública abreviada de obras, si el formato exige que derive de una licitación pública con jurado, verifica el procedimiento de origen. Observar compras anticipadas, stock previo, órdenes firmes o cartas de proveedores exclusivos.',
  },
  {
    nombre: /CASOS?\s+PR[ÁA]CTICOS?/i,
    regla: 'Casos prácticos por escrito (expertos y gerentes): criterios de calificación publicados y observables; la entrevista no completa ni recalifica el escrito.',
  },
  {
    nombre: /\bENTREVISTA\b/i,
    regla: 'Entrevista (expertos y gerentes): rubros de dominio temático y habilidades con criterios y puntajes publicados; observar «buena presencia» o «genera confianza».',
  },
  {
    nombre: /CALIFICACIONES\s+ADICIONALES\s+DEL\s+POSTOR|^FORMACI[ÓO]N\s+ACAD[ÉE]MICA$/i,
    regla: 'Formación académica del postor (expertos y gerentes): no puntuar el grado que basta para calificar.',
  },
  {
    nombre: /CERTIFICACIONES\s+(?:ADICIONALES\s+DEL\s+POSTOR|OFICIALES)/i,
    regla: 'Certificaciones oficiales (expertos y gerentes): una o más certificaciones admitidas dan un único puntaje y ninguna da 0; observar puntajes por certificado. No puntuar la certificación que ya se exige para calificar.',
  },
  {
    nombre: /CAPACITACIONES(?:\s+DEL\s+POSTOR)?$/i,
    regla: 'Capacitaciones del postor (expertos y gerentes): cada capacitación de al menos 80 horas y con aprobación, no solo asistencia; los módulos de un mismo programa son una capacitación.',
  },
];

/** Las reglas de los factores que las bases eligieron, sin repetir. */
export function reglasDeLosFactores(factores: Pick<FactorDelCuadro, 'nombre' | 'puntos'>[]): string[] {
  const reglas = new Set<string>();
  for (const f of factores) {
    if (f.puntos === null) continue; // «NO CORRESPONDE»: ya lo observa la regla fija.
    const nombre = f.nombre.replace(/\s+/g, ' ').trim();
    const r = FACTORES.find((x) => x.nombre.test(nombre));
    if (r) reglas.add(r.regla);
  }
  return [...reglas];
}

/**
 * Lo que el documento 19 añade a la lista de comprobación de un capítulo:
 * sus bloques, los controles del formato y, en el Capítulo IV, las reglas
 * de los factores elegidos.
 */
export function comprobacionesDelDoc19(titulo: string, estandarId?: string, factores?: Pick<FactorDelCuadro, 'nombre' | 'puntos'>[]): string {
  const parte = parteDelCapitulo(titulo);
  const lineas = [BLOQUES[parte]];
  // Los topes de cada año, con su norma: sin ellos la revisión comparaba la
  // cuantía con el monto que recordaba.
  if (parte === 'generalidades')
    lineas.push(
      `Topes de los procedimientos, según el AÑO DE LA CONVOCATORIA (el de la nomenclatura):\n${Object.keys(MONTOS)
        .map((a) => `· ${a}: ${lineaDelAnio(Number(a))}.`)
        .join('\n')}\nLa abreviada también procede por otras causas (ficha de homologación, un procedimiento que quedó desierto…): si la cuantía no calza, revisa esas causas antes de observar, y si las bases no las dicen, formúlalo como consulta. No uses montos de un año que no figure aquí.`,
    );
  const delFormato = (estandarId && DEL_FORMATO[estandarId]?.[parte]) || [];
  if (delFormato.length) lineas.push(`Propio de este formato:\n${delFormato.map((l) => `· ${l}`).join('\n')}`);
  if (parte === 'evaluacion' && factores?.length) {
    const reglas = reglasDeLosFactores(factores);
    // César, 10/12/2026 (respuestas 6c a 6f).
    if (reglas.length)
      lineas.push(
        `Reglas de los factores que eligieron las bases:\n${reglas.map((l) => `· ${l}`).join('\n')}\nPuntajes, tramos, umbrales y topes de cada factor: los del ESTÁNDAR (sus corchetes) y los criterios del Tribunal, las opiniones y los pronunciamientos del SUSTENTO. Donde ninguno fija un número, no lo pongas tú: observa solo lo que el estándar o esas fuentes respalden.`,
      );
  }
  return lineas.join('\n\n');
}
