/**
 * Las prestaciones: los tipos de requerimiento tal como los nombra César.
 *
 * Prototipo v5 (15/12/2026): treinta y ocho, por vía y objeto. Detrás hay
 * menos formatos (`rutas.ts`): «Llave en mano» y «Bienes de entrega única» se
 * escriben en el mismo. Aquí va lo que cambia entre ellas: qué insumos hacen
 * falta, qué se pregunta primero, qué datos se piden, qué hay que cuidar y qué
 * se valida antes de aprobar. Los textos son los suyos, sin los códigos
 * internos de sus proyectos de bases. **Agrega aquí cada prestación nueva.**
 *
 * No depende de las plantillas: lo usa la pantalla. Que cada `opciones` exista
 * en su formato lo comprueba `scripts/pruebas/prestaciones.ts`.
 */
import { detectarEncargo } from './consultoria-de-obra';
import { detectarEncargoVial } from './encargo-vial';
import { esEquipamientoMedico } from './equipamiento-medico';
import { detectarEncargoDeInstalaciones } from './operacion-y-mantenimiento';
import type { PlantillaRequerimiento, Seccion } from './plantilla-tipos';
import { objetosDe, tipoPorId, type Objeto, type Via } from './rutas';

export interface Prestacion {
  id: string;
  /** El tipo de `rutas.ts`, y con él su formato. */
  tipo: string;
  nombre: string;
  /** Se parte de documentos técnicos: primero se adjuntan y se habla de «encargo». */
  tecnica?: true;
  /** Lo que ya queda elegido en el formato al escogerla. */
  opciones?: Record<string, string>;
  /** Los apartados «de corresponder» que el tipo ya decide, con su motivo. */
  apartados?: Record<string, { valor: boolean; razon: string }>;
  insumos: string;
  pregunta: string;
  /** Sin ellas van las tres generales. */
  respuestas?: string[];
  datos: string[];
  detalle?: string;
  cuidado: string;
  validaciones: string[];
}

export const PRESTACIONES: Prestacion[] = [
  {
    id: 'M1',
    tipo: 'M01',
    nombre: 'Adquisición o suministro de bienes',
    insumos: 'Necesidad, cantidades, instrumentos y datos de entrega.',
    pregunta: '¿Cómo se determina la cantidad a adquirir?',
    datos: ['Uso previsto y condiciones de operación', 'Demanda y existencias disponibles', 'Características funcionales necesarias', 'Pruebas de recepción'],
    cuidado: 'No usar un capítulo competitivo por defecto ni omitir la revisión de instrumentos por la cuantía.',
    validaciones: ['Sustentar demanda, cantidades, instrumentos, uso y recepción.'],
  },
  {
    id: 'M2',
    tipo: 'M02',
    nombre: 'Servicios en general',
    insumos: 'Alcance, destinatarios, lugar, plazo, insumos y resultado.',
    pregunta: '¿Cómo se comprobará cada prestación?',
    datos: ['Actividades y límites del servicio', 'Insumos disponibles', 'Productos o hitos', 'Criterio de aceptación'],
    cuidado: 'No adaptar por analogía para obra o consultoría de obra sin validar régimen y formato.',
    validaciones: ['Confirmar cobertura o resultados, plazos, aceptación y pagos.'],
  },
  {
    id: 'M3',
    tipo: 'M03',
    nombre: 'Servicio autónomo de persona natural',
    insumos: 'Necesidad temporal, alcance autónomo, entregables y perfil sustentado.',
    pregunta: '¿Qué producto verificable entregará de manera autónoma?',
    datos: ['Servicio autónomo requerido', 'Resultados verificables', 'Plazo de cada entrega', 'Perfil relacionado con el encargo'],
    cuidado: 'Indicios de subordinación o uso como puesto permanente. Escalar a revisión competente.',
    validaciones: ['Confirmar habilitación, responsabilidades, perfil y autonomía según prestación.'],
  },
  // César no trae la consultoría como contrato menor: van los datos de la general.
  {
    id: 'M4',
    tipo: 'M04',
    nombre: 'Consultoría o estudio',
    insumos: 'Problema de decisión, fuentes disponibles, estudios, objetivos y actores destinatarios.',
    pregunta: '¿Qué producto se utilizará para decidir?',
    respuestas: ['Diagnóstico', 'Estudio', 'Propuesta técnica', 'Otra alternativa'],
    datos: ['Problema que debe resolver el estudio', 'Fuentes de información disponibles', 'Productos y metodología', 'Criterios de revisión y aceptación'],
    detalle: '¿Qué decisión tomará la entidad con el informe y con qué criterios lo aceptará?',
    cuidado: 'Describir los datos de entrada, las revisiones y cómo se acepta el producto.',
    validaciones: ['Confirmar habilitación, responsabilidades, perfil y autonomía según prestación.'],
  },
  {
    id: 'BU',
    tipo: 'P01',
    nombre: 'Bienes de entrega única',
    insumos: 'Necesidad, beneficiarios, existencia en almacén, compatibilidad, mercado e instrumentos aplicables.',
    pregunta: '¿Qué origina la adquisición?',
    respuestas: ['Primera adquisición', 'Reposición', 'Ampliar capacidad', 'Otro motivo'],
    datos: ['Uso previsto y condiciones de operación', 'Demanda y existencias disponibles', 'Características funcionales necesarias', 'Pruebas de recepción'],
    detalle: '¿Qué tarea requiere el bien y cómo se comprobará el resultado?',
    cuidado: 'Cifras o atributos restrictivos sin sustento, marca, ficha incompatible o instrumento pendiente de validación.',
    validaciones: ['Sustentar demanda, cantidades, instrumentos, uso y recepción.'],
  },
  {
    id: 'BS',
    tipo: 'P01',
    nombre: 'Suministro periódico de bienes',
    insumos: 'Consumos o proyección, existencias útiles, demanda, cobertura y capacidad de almacén.',
    pregunta: '¿Qué demanda justifica cada entrega y con qué margen de almacenamiento se cuenta?',
    datos: ['Demanda y stock disponible', 'Entregas parciales y destinos', 'Cantidad total y unidad de medida', 'Condiciones de recepción'],
    cuidado: 'El total no coincide con las entregas o confunde una entrega única con suministro recurrente.',
    validaciones: ['Sustentar demanda, cantidades, instrumentos, uso y recepción.'],
  },
  {
    id: 'BL',
    tipo: 'P01',
    nombre: 'Llave en mano',
    opciones: { sistema_entrega: 'llave_en_mano' },
    apartados: { sistema_entrega_especial: { valor: true, razon: 'Es llave en mano: hay que detallar la instalación, las pruebas y la puesta en funcionamiento.' } },
    insumos: 'Necesidad funcional, sitio, infraestructura, preinstalación, compatibilidad y asistencia requerida.',
    pregunta: '¿Quién adecúa el sitio y qué protocolo acredita la puesta en funcionamiento?',
    datos: ['Sitio y condiciones de instalación', 'Interfaces y compatibilidad', 'Pruebas de puesta en marcha', 'Soporte y garantía'],
    cuidado: 'Se fija la conformidad solo con la entrega física. Revisar si se exige mantenimiento por norma.',
    validaciones: ['Sustentar demanda, cantidades, instrumentos, uso y recepción.', 'Asegurar instalación, pruebas y soporte. Verificar si corresponde mantenimiento.'],
  },
  {
    id: 'BLM',
    tipo: 'P01',
    nombre: 'Llave en mano con mantenimiento',
    opciones: { sistema_entrega: 'llave_en_mano_mantenimiento' },
    apartados: { sistema_entrega_especial: { valor: true, razon: 'Es llave en mano con mantenimiento: hay que detallar la instalación, las pruebas y el mantenimiento.' } },
    insumos: 'Datos del equipo, instalación, criticidad, vida útil, entorno, soporte y mantenimiento requerido.',
    pregunta: '¿Qué disponibilidad se necesita, desde cuándo y quién verificará las intervenciones?',
    datos: ['Sitio y condiciones de instalación', 'Protocolo de puesta en marcha', 'Cronograma de mantenimiento', 'Repuestos y garantía'],
    cuidado: 'Doble pago de prestaciones en garantía o ausencia de cronograma. Comprobar tratamiento del equipamiento médico.',
    validaciones: ['Sustentar demanda, cantidades, instrumentos, uso y recepción.', 'Asegurar instalación, pruebas y soporte. Verificar si corresponde mantenimiento.'],
  },
  {
    id: 'PVL',
    tipo: 'P03',
    nombre: 'Programa del Vaso de Leche',
    insumos: 'Padrón agregado, ración aprobada, días de atención, combinación de alimentos, sustento nutricional y logística.',
    pregunta: '¿Qué composición fue validada y por quién? ¿Cómo se distribuye por punto de entrega?',
    datos: ['Beneficiarios y días de atención', 'Ración y aporte nutricional validados', 'Cantidades, unidades y presentación', 'Conservación y puntos de distribución'],
    cuidado: 'No inventar una ración, atribuir a un ingrediente los valores de la mezcla ni duplicar beneficiarios.',
    validaciones: ['Sustentar demanda, cantidades, instrumentos, uso y recepción.', 'Acreditar ración, valores nutricionales, beneficiarios y cronograma.'],
  },
  {
    id: 'SIB',
    tipo: 'P02',
    nombre: 'Subasta inversa electrónica · Bienes comunes',
    insumos: 'Ficha técnica vigente, documentos de información complementaria (DIC), demanda y lugares de entrega.',
    pregunta: '¿Qué cantidad y entregas completan la ficha sin alterar atributos cerrados?',
    datos: ['Denominación según ficha', 'Código y versión de ficha técnica', 'Unidad y cantidad', 'Condiciones adicionales previstas por el DIC'],
    cuidado: 'No cambiar la ficha ni usar una versión sin corroborar. Los certificados de control no se piden en la oferta.',
    validaciones: ['Comprobar ficha vigente, DIC, versión, procedimiento y restricciones.'],
  },
  {
    id: 'CPB',
    tipo: 'P04',
    nombre: 'Comparación de precios de bienes',
    insumos: 'Oferta estándar, evidencia de disponibilidad o listado habilitante y cuantía.',
    pregunta: '¿Puede entregarse sin fabricación o adaptación particular, o existe inclusión acreditada en el listado?',
    datos: ['Oferta estándar o listado aplicable', 'Cantidad requerida', 'Plazo y lugar', 'Criterios de conformidad'],
    cuidado: 'Validar habilitación. No hacer obligatoria por defecto la experiencia adicional.',
    validaciones: ['Comprobar supuesto de oferta estándar o listado y cuantía.'],
  },
  {
    id: 'SR',
    tipo: 'P05',
    nombre: 'Servicio general por resultado',
    insumos: 'Problema, entorno, datos técnicos disponibles y producto verificable.',
    pregunta: '¿Qué condición objetiva permitirá dar conformidad al resultado?',
    datos: ['Actividades y límites del servicio', 'Insumos disponibles', 'Productos o hitos', 'Criterio de aceptación'],
    cuidado: 'Descripción basada solo en horas o personal sin producto verificable. Revisar si es consultoría o servicio especial.',
    validaciones: ['Confirmar cobertura o resultados, plazos, aceptación y pagos.'],
  },
  {
    id: 'SC',
    tipo: 'P05',
    nombre: 'Servicio continuo, periódico o por demanda',
    insumos: 'Sedes, inventarios, demanda, horarios, frecuencias, incidentes, contrato anterior si sirve y reglas sectoriales.',
    pregunta: '¿Con qué frecuencia se prestará?',
    respuestas: ['Continua', 'Periódica', 'Según demanda'],
    datos: ['Sedes y cobertura', 'Horarios, turnos o frecuencias', 'Unidad de medición del servicio', 'Registro de atenciones y contingencias'],
    detalle: '¿Se paga por período cubierto, prestación consumida u otra unidad validada?',
    cuidado: 'Cobertura inviable, sedes sin alcance o ausencia de plazo. Separar duración, frecuencia y tiempo de respuesta.',
    validaciones: ['Confirmar cobertura o resultados, plazos, aceptación y pagos.'],
  },
  {
    id: 'VPL',
    tipo: 'P07',
    nombre: 'Mantenimiento vial · Elaboración del plan de gestión vial',
    tecnica: true,
    opciones: { encargo_vial: 'plan' },
    insumos: 'Inventario, identificación de ruta, estado actual fechado, tránsito y antecedentes disponibles.',
    pregunta: '¿Qué diagnóstico vial existe?',
    respuestas: ['Inventario actualizado', 'Inspección parcial', 'Falta levantamiento'],
    datos: ['Ruta, progresivas y longitud', 'Estado actual de la vía y fecha del diagnóstico', 'Levantamientos y estudios previstos', 'Contenido y revisión del plan de gestión vial'],
    detalle: '¿Se encargará el levantamiento complementario y qué producto aprobará la entidad?',
    cuidado: 'Falta la situación actual mínima o se exige ejecutar partidas de un plan por elaborar.',
    validaciones: ['Acreditar situación actual por tramo con progresivas, fecha y fuente.'],
  },
  {
    id: 'VEJ',
    tipo: 'P07',
    nombre: 'Mantenimiento vial · Ejecución del servicio',
    tecnica: true,
    opciones: { encargo_vial: 'ejecucion' },
    insumos: 'Expediente del servicio, plan o diseño aplicable, diagnóstico, especificaciones, presupuesto y calendario disponibles.',
    pregunta: '¿Cómo se medirá la ejecución del servicio?',
    respuestas: ['Por actividades', 'Por niveles de servicio', 'Esquema combinado', 'Por precisar'],
    datos: ['Ruta, progresivas y longitud', 'Estado actual de la vía y fecha del diagnóstico', 'Plan o expediente del servicio', 'Actividades, metrados y valorizaciones'],
    detalle: '¿Qué tramos tienen cambios desde el diagnóstico y cómo se medirá el cumplimiento?',
    cuidado: 'Falta situación actual, hay solapes o cantidades incongruentes, o el alcance podría constituir obra.',
    validaciones: ['Acreditar situación actual por tramo con progresivas, fecha y fuente.', 'Verificar diseño aplicable, actividades y parámetros de medición y valorización.'],
  },
  {
    id: 'VMI',
    tipo: 'P07',
    nombre: 'Mantenimiento vial · Diseño y ejecución del servicio',
    tecnica: true,
    opciones: { encargo_vial: 'plan_y_ejecucion' },
    insumos: 'Diagnóstico vial, tramos, niveles esperados, información disponible y restricciones de operación.',
    pregunta: '¿Cómo se habilitará la prestación?',
    respuestas: ['Plan aprobado integral', 'Por tramos aprobados', 'Por definir'],
    datos: ['Ruta, progresivas y longitud', 'Estado actual de la vía y fecha del diagnóstico', 'Entrega y aprobación del plan', 'Inicio de la prestación y pago por tramo'],
    detalle: '¿Desde qué hito se ejecuta cada tramo y qué actividades iniciales están autorizadas?',
    cuidado: 'No duplicar levantamientos ni valorizar como mantenimiento el mismo producto de diseño.',
    validaciones: ['Acreditar situación actual por tramo con progresivas, fecha y fuente.', 'Separar diseño, aprobación, ejecución y pago por componente.'],
  },
  {
    id: 'GPL',
    tipo: 'P16',
    nombre: 'Gestión de instalaciones · Solo diseño',
    tecnica: true,
    opciones: { encargo_instalaciones: 'diseno_gestion' },
    insumos: 'Inventario, situación de la edificación, planos disponibles, criticidad, accesos y uso.',
    pregunta: '¿Qué debe resolver el diseño y qué información levantará el consultor del servicio?',
    datos: ['Activos e inventario', 'Estado de la infraestructura', 'Restricciones y criticidad', 'Contenido del diseño de gestión'],
    cuidado: 'Solicitar la operación efectiva dentro de un encargo de diseño. Verificar clasificación del servicio especializado.',
    validaciones: ['Verificar condición, niveles, medición, reglas de acceso, seguridad y custodia.'],
  },
  {
    id: 'GEJ',
    tipo: 'P16',
    nombre: 'Gestión de instalaciones · Operación o mantenimiento',
    tecnica: true,
    opciones: { encargo_instalaciones: 'gestion' },
    insumos: 'Diseño disponible, inventario actual, condición por activo, niveles de servicio y protocolos.',
    pregunta: '¿Qué indisponibilidad se admite y con qué registro se acredita la atención?',
    datos: ['Activos y estado actual', 'Operación y mantenimiento previstos', 'Disponibilidad y tiempos de atención', 'Acceso, seguridad y custodia'],
    cuidado: 'Indicadores sin unidad, fuente, periodicidad o regla de atribución. No deducir sanciones de ejemplos.',
    validaciones: ['Verificar condición, niveles, medición, reglas de acceso, seguridad y custodia.'],
  },
  {
    id: 'GMI',
    tipo: 'P16',
    nombre: 'Gestión de instalaciones · Diseño y ejecución',
    tecnica: true,
    opciones: { encargo_instalaciones: 'diseno_y_gestion' },
    insumos: 'Diagnóstico, inventario, servicios críticos, transición, líneas de base y resultados esperados.',
    pregunta: '¿Qué servicio debe continuar durante la transición y cuándo empieza la medición?',
    datos: ['Inventario y estado actual', 'Hitos de aprobación del diseño', 'Transición y continuidad operativa', 'Indicadores y valorizaciones'],
    cuidado: 'Falta regla de transición del plan a la prestación o se duplica el precio de la etapa inicial.',
    validaciones: ['Verificar condición, niveles, medición, reglas de acceso, seguridad y custodia.', 'Separar diseño, aprobación, ejecución y pago por componente.'],
  },
  {
    id: 'SIS',
    tipo: 'P05',
    nombre: 'Subasta inversa electrónica · Servicios comunes',
    insumos: 'Ficha técnica vigente del servicio común, DIC y cobertura requerida.',
    pregunta: '¿Dónde y con qué frecuencia se necesita el servicio cubierto por la ficha?',
    datos: ['Denominación según ficha', 'Código y versión de ficha técnica', 'Unidad y cantidad', 'Cobertura y condiciones de servicio según ficha'],
    cuidado: 'No usar embalaje o rotulado de bienes. No cambiar la ficha.',
    validaciones: ['Comprobar ficha vigente, DIC, versión, procedimiento y restricciones.'],
  },
  {
    id: 'CPS',
    tipo: 'P06',
    nombre: 'Comparación de precios de servicios',
    insumos: 'Oferta estándar del servicio, disponibilidad o listado habilitante y cuantía.',
    pregunta: '¿Se contrata una prestación estándar o exige un diseño a medida?',
    datos: ['Oferta estándar o listado aplicable', 'Cantidad requerida', 'Plazo y lugar', 'Criterios de conformidad'],
    cuidado: 'Revisar habilitación y plazo del supuesto. Evitar términos de una consultoría compleja.',
    validaciones: ['Comprobar supuesto de oferta estándar o listado y cuantía.'],
  },
  {
    id: 'EXP',
    tipo: 'P08',
    nombre: 'Evaluador experto',
    apartados: {
      es_experto: { valor: true, razon: 'Se contrata a un evaluador experto.' },
      es_gerente_proyecto: { valor: false, razon: 'Es la información del gerente de proyecto, que no se contrata aquí.' },
    },
    insumos: 'Procedimiento que requiere evaluación, materia, complejidad, calendario y sustento de contratación.',
    pregunta: '¿Qué especialidad necesita el órgano evaluador y qué conflictos deben descartarse?',
    datos: ['Procedimiento que se evaluará', 'Especialidad del experto', 'Actuaciones y calendario', 'Independencia y conflictos de interés'],
    cuidado: 'No habilitar subcontratación ni copiar requisitos de gerente. Verificar supuesto y cuantía.',
    validaciones: ['Confirmar habilitación, responsabilidades, perfil y autonomía según prestación.'],
  },
  {
    id: 'GER',
    tipo: 'P08',
    nombre: 'Gerente de proyecto',
    tecnica: true,
    apartados: {
      es_gerente_proyecto: { valor: true, razon: 'Se contrata a un gerente de proyecto.' },
      es_experto: { valor: false, razon: 'Es la información del evaluador experto, que no se contrata aquí.' },
    },
    insumos: 'Contrato estandarizado y estrategia del proyecto, delegaciones, cronograma y responsabilidades.',
    pregunta: '¿Qué facultades le confiere el contrato y cuáles conserva la entidad?',
    datos: ['Contrato estandarizado', 'Facultades del gerente', 'Decisiones reservadas a la entidad', 'Hitos y reportes'],
    cuidado: 'No asignarle facultades del supervisor por defecto. Verificar artículo 222 y restricciones del modelo.',
    validaciones: ['Confirmar habilitación, responsabilidades, perfil y autonomía según prestación.'],
  },
  {
    id: 'ASI',
    tipo: 'P05',
    nombre: 'ASISTE',
    tecnica: true,
    insumos: 'Cartera o programa, sustento de elegibilidad, financiamiento, organización de gestión y estrategia.',
    pregunta: '¿Qué capacidades se requiere fortalecer y cómo se delimita la asistencia frente a funciones de la entidad?',
    datos: ['Cartera de inversiones y elegibilidad', 'Recursos y financiamiento', 'Organización responsable', 'Productos de asistencia técnica'],
    cuidado: 'Validar habilitación, convocatoria y requisitos obligatorios del personal.',
    validaciones: ['Confirmar habilitación, responsabilidades, perfil y autonomía según prestación.'],
  },
  {
    id: 'CG',
    tipo: 'P09',
    nombre: 'Consultoría en general',
    insumos: 'Problema de decisión, fuentes disponibles, estudios, objetivos y actores destinatarios.',
    pregunta: '¿Qué producto se utilizará para decidir?',
    respuestas: ['Diagnóstico', 'Estudio', 'Propuesta técnica', 'Otra alternativa'],
    datos: ['Problema que debe resolver el estudio', 'Fuentes de información disponibles', 'Productos y metodología', 'Criterios de revisión y aceptación'],
    detalle: '¿Qué decisión tomará la entidad con el informe y con qué criterios lo aceptará?',
    cuidado: 'Revisar si encaja en la definición de consultoría de obra. Evitar exigir expediente técnico o residente por analogía.',
    validaciones: ['Confirmar habilitación, responsabilidades, perfil y autonomía según prestación.'],
  },
  {
    id: 'CFO',
    tipo: 'P10',
    nombre: 'Solo formulación · Ficha de inversión o estudio de preinversión',
    tecnica: true,
    opciones: { tipo_consultoria: 'formulacion' },
    insumos: 'Idea de inversión y anexos o ficha o estudio anterior con pérdida de vigencia documentada. Confirmar componente de edificación o infraestructura.',
    pregunta: '¿De dónde parte la formulación?',
    respuestas: ['Idea de inversión', 'Estudio que perdió vigencia', 'Por confirmar'],
    datos: ['Idea o antecedente de inversión', 'Brecha, beneficiarios y territorio', 'Instrumento de preinversión por elaborar', 'Estudios y datos por levantar', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    detalle: '¿Qué instrumento de inversión debe prepararse y qué estudios debe producir el consultor?',
    cuidado: 'Se presume la viabilidad o se exige un expediente técnico futuro. Si falta componente de obra, revisar la clasificación.',
    validaciones: ['Verificar componente de edificación o infraestructura de la inversión.', 'Validar idea con anexos o antecedente cuya vigencia se perdió.', 'Validar estructura de costos de esta consultoría.'],
  },
  {
    id: 'CEX',
    tipo: 'P10',
    nombre: 'Solo diseño · Elaboración de expediente técnico',
    tecnica: true,
    opciones: { tipo_consultoria: 'expediente' },
    insumos: 'Ficha o estudio de inversión viable, o soporte de inversión aplicable. Para saldo, expediente técnico del contrato resuelto y estado físico.',
    pregunta: '¿Qué documento servirá de partida?',
    respuestas: ['Ficha técnica de inversión', 'Estudio de preinversión', 'Expediente de contrato resuelto', 'Otro sustento'],
    datos: ['Ficha o estudio de inversión de partida', 'Especialidades y estudios de diseño', 'Productos del expediente técnico', 'Hitos de revisión y subsanación', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    detalle: '¿Qué estudios faltan o requieren actualización y quién valida los entregables de diseño?',
    cuidado: 'Se presenta solo una idea para diseñar directamente, o el alcance modifica la inversión sin sustento.',
    validaciones: ['Validar inversión, estudio o antecedente de saldo aplicable y metas funcionales.', 'Validar estructura de costos de esta consultoría.'],
  },
  {
    id: 'CFD',
    tipo: 'P10',
    nombre: 'Formulación y diseño',
    tecnica: true,
    opciones: { tipo_consultoria: 'formulacion_diseno' },
    insumos: 'Idea y anexos o estudio anterior que perdió vigencia. Identificar etapas y documentación habilitante.',
    pregunta: '¿Qué antecedente tiene la inversión?',
    respuestas: ['Idea y anexos', 'Formulación sin vigencia', 'Por precisar'],
    datos: ['Origen de la formulación', 'Productos de formulación y evaluación', 'Hito que acredita la viabilidad', 'Productos de diseño posteriores', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    detalle: '¿Qué documento acredita la viabilidad para autorizar el inicio del diseño?',
    cuidado: 'No habilitar el diseño sin viabilidad (artículo 159 del Reglamento).',
    validaciones: ['Verificar componente de edificación o infraestructura de la inversión.', 'Validar idea con anexos o antecedente cuya vigencia se perdió.', 'Programar el control de viabilidad previo al diseño, sin anticipar su resultado.', 'Validar estructura de costos de esta consultoría.'],
  },
  {
    id: 'CSE',
    tipo: 'P10',
    nombre: 'Supervisión de la elaboración del expediente técnico',
    tecnica: true,
    opciones: { tipo_consultoria: 'supervision_expediente' },
    insumos: 'Documentos de formulación y evaluación, TDR o bases del diseño, calendario y estructura de costos propia. Contrato principal si existe.',
    pregunta: '¿Cómo se ha previsto la revisión del diseño?',
    respuestas: ['Por entregable', 'Por especialidad', 'Ambas modalidades', 'Por definir'],
    datos: ['Documentación de formulación y evaluación', 'Entregables y calendario del proyectista', 'Revisión por especialidad y observaciones', 'Cobertura hasta la conformidad', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología', 'Tipo y número del procedimiento principal'],
    detalle: '¿Cómo se distribuirán las revisiones hasta la conformidad y qué entregas requieren coordinación entre especialidades?',
    cuidado: 'El expediente técnico final aún es producto. Revisar incompatibilidades, falta de costos propios o plazo que deje sin revisión el último entregable.',
    validaciones: ['Validar estructura de costos de esta consultoría.', 'Identificar prestación principal, fases, obligaciones, cronograma y actores de control.', 'Acreditar plazo de control por componente hasta el hito aplicable.', 'Verificar documentos de formulación y evaluación y TDR del proyectista.'],
  },
  {
    id: 'CSO',
    tipo: 'P10',
    nombre: 'Supervisión de la ejecución de obra',
    tecnica: true,
    opciones: { tipo_consultoria: 'supervision_obra' },
    insumos: 'Expediente técnico aprobado cuando corresponda, anexos, bases o contrato principal, cronograma vigente y costos propios de supervisión.',
    pregunta: '¿Qué cobertura se requiere para el cierre?',
    respuestas: ['Hasta la recepción', 'Incluye liquidación', 'Por definir con la DEC'],
    datos: ['Expediente aprobado y versión aplicable', 'Frentes, hitos y calendario de obra', 'Ensayos, valorizaciones e informes de control', 'Recepción y alcance de la liquidación', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología', 'Tipo y número del procedimiento principal'],
    detalle: '¿La supervisión comprenderá la liquidación y cuál es el calendario de recepción previsto?',
    cuidado: 'No transferir el presupuesto, el plantel o el plazo del ejecutor. Revisar cobertura hasta recepción y documentos del principal.',
    validaciones: ['Validar estructura de costos de esta consultoría.', 'Identificar prestación principal, fases, obligaciones, cronograma y actores de control.', 'Acreditar plazo de control por componente hasta el hito aplicable.', 'Verificar expediente técnico aprobado cuando corresponda, frentes y documentos del ejecutor.'],
  },
  {
    id: 'CSD',
    tipo: 'P10',
    nombre: 'Supervisión de diseño y construcción',
    tecnica: true,
    opciones: { tipo_consultoria: 'supervision_diseno_construccion' },
    insumos: 'Requerimiento principal de diseño y construcción, inversión, hitos, condiciones de inicio y expedientes técnicos parciales aprobados si existen.',
    pregunta: '¿Cómo se supervisarán las etapas?',
    respuestas: ['Sucesivas', 'Con frentes simultáneos', 'Por precisar'],
    datos: ['Alcance del contrato principal', 'Control de entregables de diseño', 'Aprobaciones y apertura de frentes', 'Control de obra y recepción', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología', 'Tipo y número del procedimiento principal'],
    detalle: '¿Qué componentes se supervisarán y qué aprobación habilita cada frente?',
    cuidado: 'Se usa un expediente técnico inexistente como única fuente o se duplican equipos y costos sin justificar el traslape.',
    validaciones: ['Validar estructura de costos de esta consultoría.', 'Identificar prestación principal, fases, obligaciones, cronograma y actores de control.', 'Acreditar plazo de control por componente hasta el hito aplicable.', 'Separar supervisión del diseño y de obra. Aplicar la tabla de dos componentes cuando proceda.'],
  },
  {
    id: 'CAD',
    tipo: 'P13',
    nombre: 'Concurso arquitectónico de solo diseño',
    tecnica: true,
    opciones: { tipo_consultoria: 'expediente' },
    insumos: 'Inversión habilitada, predio, programa de necesidades, contexto urbano y restricciones.',
    pregunta: '¿Qué restricciones son obligatorias y qué decisiones quedan abiertas al proyectista?',
    datos: ['Ficha o estudio de inversión de partida', 'Especialidades y estudios de diseño', 'Productos del expediente técnico', 'Hitos de revisión y subsanación', 'Lineamientos del concurso y programa arquitectónico', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    cuidado: 'No trasladar al diseño el personal de la obra.',
    validaciones: ['Validar inversión, estudio o antecedente de saldo aplicable y metas funcionales.', 'Validar estructura de costos de esta consultoría.', 'Validar lineamientos, alcance del concurso y personal de la alternativa escogida.'],
  },
  {
    id: 'CAF',
    tipo: 'P13',
    nombre: 'Concurso arquitectónico de formulación y diseño',
    tecnica: true,
    opciones: { tipo_consultoria: 'formulacion_diseno' },
    insumos: 'Idea con anexos o formulación sin vigencia y condicionantes territoriales.',
    pregunta: '¿Quién valida la etapa de formulación y qué habilita el desarrollo del diseño?',
    datos: ['Origen de la formulación', 'Productos de formulación y evaluación', 'Hito que acredita la viabilidad', 'Productos de diseño posteriores', 'Lineamientos del concurso y programa arquitectónico', 'Estructura de costos de la consultoría', 'Dedicación por especialidad', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    cuidado: 'Evitar que se active la ejecución de la obra o el inicio automático del expediente técnico.',
    validaciones: ['Verificar componente de edificación o infraestructura de la inversión.', 'Validar idea con anexos o antecedente cuya vigencia se perdió.', 'Programar el control de viabilidad previo al diseño, sin anticipar su resultado.', 'Validar estructura de costos de esta consultoría.', 'Validar lineamientos, alcance del concurso y personal de la alternativa escogida.'],
  },
  {
    id: 'OSC',
    tipo: 'P11',
    nombre: 'Solo construcción',
    tecnica: true,
    insumos: 'Expediente técnico aprobado con anexos y acto de aprobación o actualización. Identificar la versión aplicable al alcance.',
    pregunta: '¿Qué parte de la obra se ejecutará?',
    respuestas: ['Obra completa', 'Saldo con expediente aprobado', 'Tramo o componente', 'Por confirmar'],
    datos: ['Acto de aprobación y versión del expediente', 'Metas físicas, partidas y metrados', 'Disponibilidad del terreno e interferencias', 'Responsable del expediente de adicionales', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    detalle: '¿Qué condiciones de entrega de terreno y permisos siguen pendientes y quién preparará el expediente técnico de los adicionales?',
    cuidado: 'Falta aprobación o hay metas, plazos o versiones incompatibles. Escalar la corrección técnica a la entidad.',
    validaciones: ['Acreditar aprobación y actualización del expediente técnico correspondiente al alcance.', 'Comprobar integridad del expediente técnico y sus anexos, metas, calidad y plazos.', 'Resolver terreno, autorizaciones, responsable del expediente técnico de adicionales y condiciones aplicables.', 'Revisar las notas de personal clave en la alternativa de solo construcción.'],
  },
  {
    id: 'ODC',
    tipo: 'P12',
    nombre: 'Diseño y construcción',
    tecnica: true,
    insumos: 'Ficha o estudio de preinversión y anexos. Para saldo, antecedentes del contrato resuelto y diagnóstico actualizado.',
    pregunta: '¿Cómo se coordinan el diseño y la ejecución?',
    respuestas: ['Etapas sucesivas', 'Traslape con sustento', 'Por definir con la DEC'],
    datos: ['Estudio de inversión o antecedente del saldo', 'Objetivos funcionales y pruebas de desempeño', 'Entregables y aprobación del diseño', 'Hitos de ejecución y entrega del terreno', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    detalle: '¿Qué desempeño se exigirá, con qué prueba y qué información deberá completar el diseñador?',
    cuidado: 'Se exige el expediente técnico definitivo como insumo o se solapan etapas sin sustento. Aclarar la liberación de frentes.',
    validaciones: ['Validar inversión, estudio o antecedente de saldo aplicable y metas funcionales.', 'Delimitar entregables de diseño, aceptación, ejecución, pruebas y pagos por componente.'],
  },
  {
    id: 'ODM',
    tipo: 'P15',
    nombre: 'Diseño, construcción, operación y mantenimiento',
    tecnica: true,
    insumos: 'Inversión, demanda proyectada, desempeño, vida útil, estrategia y modelo contractual autorizados.',
    pregunta: '¿Durante qué período debe operar el activo y en qué estado se devolverá?',
    datos: ['Inversión y objetivos funcionales', 'Hitos de diseño y construcción', 'Período de operación y mantenimiento', 'Niveles de servicio y entrega final', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    cuidado: 'Falta alcance de operación, modelo de contrato compatible o regla de transición.',
    validaciones: ['Validar inversión, estudio o antecedente de saldo aplicable y metas funcionales.', 'Delimitar entregables de diseño, aceptación, ejecución, pruebas y pagos por componente.', 'Verificar duración, niveles, medición y entrega final del activo.'],
  },
  {
    id: 'OAR',
    tipo: 'P14',
    nombre: 'Concurso arquitectónico de diseño y construcción',
    tecnica: true,
    insumos: 'Inversión, estudios del predio, lineamientos y metas de desempeño para obra urbana, edificación o afín.',
    pregunta: '¿Qué resultados medibles debe conseguir el proyecto y cómo se verifican en obra?',
    datos: ['Estudio de inversión o antecedente del saldo', 'Objetivos funcionales y pruebas de desempeño', 'Entregables y aprobación del diseño', 'Hitos de ejecución y entrega del terreno', 'Lineamientos del concurso y programa arquitectónico', 'CUI o código de idea, si corresponde', 'Especialidad, subespecialidad y tipología'],
    cuidado: 'Los requisitos de la consultoría no van en este documento.',
    validaciones: ['Validar inversión, estudio o antecedente de saldo aplicable y metas funcionales.', 'Delimitar entregables de diseño, aceptación, ejecución, pruebas y pagos por componente.', 'Validar lineamientos, alcance del concurso y personal de la alternativa escogida.'],
  },
  {
    id: 'CB',
    tipo: 'C01',
    nombre: 'Bien con ficha-producto',
    insumos: 'Ten a mano la categoría, el acuerdo y la ficha-producto si ya los identificaste.',
    pregunta: '¿Identificaste la ficha-producto?',
    respuestas: ['Sí, tengo el código', 'Necesito buscarla', 'Cobertura parcial'],
    datos: ['Acuerdo Marco y categoría', 'Código y vigencia de la ficha-producto', 'Cobertura y condiciones de atención', 'Cantidad y destino', 'Condiciones particulares'],
    cuidado: 'La DEC coteja la ficha-producto, el monto mínimo de contratación y las condiciones del acuerdo.',
    validaciones: [],
  },
  {
    id: 'CS',
    tipo: 'C02',
    nombre: 'Servicio con ficha-producto',
    insumos: 'Ten a mano la categoría, el acuerdo y la ficha-producto si ya los identificaste.',
    pregunta: '¿Identificaste la ficha-producto?',
    respuestas: ['Sí, tengo el código', 'Necesito buscarla', 'Cobertura parcial'],
    datos: ['Acuerdo Marco y categoría', 'Código y vigencia de la ficha-producto', 'Cobertura y condiciones de atención', 'Cantidad y destino', 'Condiciones particulares'],
    cuidado: 'La DEC coteja la ficha-producto, el monto mínimo de contratación y las condiciones del acuerdo.',
    validaciones: [],
  },
];

export const prestacionPorId = (id: string | null | undefined) => PRESTACIONES.find((x) => x.id === id) ?? null;

/** Las que se ofrecen en una vía y un objeto, con los nombres de César. */
export const prestacionesDe = (via: Via | null, objeto: Objeto | null): Prestacion[] =>
  via && objeto ? PRESTACIONES.filter((x) => ((t) => t?.via === via && t.objeto === objeto)(tipoPorId(x.tipo))) : [];

/** Valen para todas menos el catálogo: ahí las condiciones ya vienen en el acuerdo marco. */
const VALIDACIONES_COMUNES = [
  'Contrastar normativa vigente, vía, supuesto, cuantía, convocatoria e instrumentos aplicables.',
  'Confirmar objeto, función, alcance por ítem y condiciones que lo delimitan.',
  'Resolver contradicciones entre fuentes, unidades, versiones y cronogramas.',
];
export const validacionesDe = (p: Prestacion): string[] => (p.validaciones.length > 0 ? [...VALIDACIONES_COMUNES, ...p.validaciones] : []);

const SIN_DECIDIR = ['Requiero revisión técnica', 'Por definir con la DEC'];
export const respuestasDe = (p: Prestacion): string[] => p.respuestas ?? ['Cuento con el sustento', ...SIN_DECIDIR];
/** «Por definir» no es un dato del requerimiento: no entra al borrador. */
export const esRespuestaDeContenido = (r: string) => !!r.trim() && !/^(?:cuento con el sustento|requiero revisión técnica|por (?:definir|precisar|confirmar)(?: con la DEC)?|aún no lo sé|otro motivo|otra alternativa|otro sustento)$/i.test(r.trim());

/** Datos comunes de la necesidad, además de la finalidad y el objetivo. */
export const ANTECEDENTES = ['Antecedentes', 'Justificación de la necesidad', 'Objetivos específicos'];

const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const CONTINUO = /limpieza|vigilancia|seguridad privada|internet|telefonia|mensajeria|courier|transporte|alquiler|arrendamiento|fumigacion|alimentacion|mantenimiento (?:preventivo|rutinario|periodico)|por \d+ meses|mensual|continu|periodic/;

/**
 * La prestación que dice el texto dentro de un tipo. Se propone para
 * confirmar; null si el tipo cubre varias y el texto no dice cuál.
 */
export function prestacionDe(texto: string, tipo: string | null): string | null {
  const caben = PRESTACIONES.filter((x) => x.tipo === tipo);
  if (caben.length <= 1) return caben[0]?.id ?? null;
  const s = plano(texto);
  const con = (campo: string, valor: string | null) => caben.find((x) => valor && x.opciones?.[campo] === valor)?.id ?? null;
  switch (tipo) {
    case 'P01':
      // Obligatorio aunque el nombre no diga «llave en mano» (Reglamento, art. 129.b).
      if (esEquipamientoMedico(texto)) return 'BLM';
      if (/llave en mano/.test(s)) return /mantenimiento/.test(s) ? 'BLM' : 'BL';
      return /suministro|entregas? (?:periodic|parcial|mensual)|abastecimiento/.test(s) ? 'BS' : 'BU';
    case 'P05':
      if (/subasta inversa/.test(s)) return 'SIS';
      if (/\basiste\b|asistencia tecnica especializada/.test(s)) return 'ASI';
      return CONTINUO.test(s) ? 'SC' : 'SR';
    case 'P07':
      return con('encargo_vial', detectarEncargoVial(texto));
    case 'P08':
      return /gerente|gerencia de(?:l)? proyecto/.test(s) ? 'GER' : /experto|evaluador/.test(s) ? 'EXP' : null;
    case 'P16':
      return con('encargo_instalaciones', detectarEncargoDeInstalaciones(texto));
    case 'P10':
    case 'P13':
      return con('tipo_consultoria', detectarEncargo(texto));
    default:
      return null;
  }
}

/** Lo que la prestación elegida deja marcado en el formato, si el formato lo tiene. */
export function opcionesDeLaPrestacion(id: string | null | undefined, plantilla: Pick<PlantillaRequerimiento, 'secciones'>): Record<string, string> {
  const pedidas = prestacionPorId(id)?.opciones ?? {};
  const salida: Record<string, string> = {};
  const ver = (ss: Seccion[]) =>
    ss.forEach((s) => {
      for (const b of s.bloques) if (b.clase === 'opcion' && b.opciones.some((o) => o.valor === pedidas[b.id])) salida[b.id] = pedidas[b.id];
      ver(s.subsecciones ?? []);
    });
  ver(plantilla.secciones);
  return salida;
}

/** Y los apartados que el tipo ya decide, si el formato los tiene. */
export function condicionesDeLaPrestacion(id: string | null | undefined, plantilla: Pick<PlantillaRequerimiento, 'secciones'>): Record<string, boolean> {
  const pedidas = prestacionPorId(id)?.apartados ?? {};
  const salida: Record<string, boolean> = {};
  const ver = (ss: Seccion[]) =>
    ss.forEach((s) => {
      if (s.condicion && pedidas[s.condicion]) salida[s.condicion] = pedidas[s.condicion].valor;
      ver(s.subsecciones ?? []);
    });
  ver(plantilla.secciones);
  return salida;
}

/** El objeto con su tipo: antes las dos consultorías eran una sola. */
export const objetoAlDia = (objeto: Objeto | null, tipo: string | null): Objeto | null => tipoPorId(tipo)?.objeto ?? objeto;

/**
 * No hay formato oficial de consultoría de obra para contratos menores: se
 * usan los términos de referencia de consultoría. Se cambiaba en silencio; la
 * guía de César (28/12/2026) pide decirlo y que se confirme la vía.
 */
export const avisoDeObjetoEnVia = (objeto: Objeto | null, via: Via | null): string | null =>
  objeto === 'consultoria_obra' && objetoEnVia(objeto, via) === 'consultoria'
    ? 'La consultoría de obra no tiene un formato propio en contratos menores: se usarán los términos de referencia de consultoría. Confirma con la DEC que esta es la vía.'
    : null;

/** El mismo objeto en otra vía: la consultoría de obra menor va como consultoría. */
export function objetoEnVia(objeto: Objeto | null, via: Via | null): Objeto | null {
  if (!objeto || !via) return objeto;
  const hay = objetosDe(via);
  if (hay.includes(objeto)) return objeto;
  return objeto === 'consultoria_obra' && hay.includes('consultoria') ? 'consultoria' : null;
}
