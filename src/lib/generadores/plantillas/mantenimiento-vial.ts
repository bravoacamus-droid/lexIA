/**
 * Plantilla: REQUERIMIENTO — SERVICIOS DE MANTENIMIENTO VIAL
 *
 * Transcripción de "PROCEDIMIENTOS DE SELECCIÓN/2. SERVICIOS/
 * 3. Servicio de mantrenimiento vial.docx" (la errata del nombre es del
 * original).
 *
 * TRES RASGOS PROPIOS:
 *
 *  · La experiencia mira VEINTICINCO años atrás. No diez como en bienes
 *    ni quince como en el resto de servicios: es el horizonte más largo
 *    de las quince plantillas.
 *  · El tope de experiencia es de UNA vez la cuantía, como en
 *    consultoría, no de tres.
 *  · Aparece una sección que no existe en ningún otro formato: gestión
 *    de la calidad, con los niveles de servicio exigidos a la vía y los
 *    criterios de aceptación de cada partida. En mantenimiento vial lo
 *    que se contrata es un estado de la vía, no un conjunto de tareas.
 */
import type { PlantillaRequerimiento } from '../plantilla-tipos';
import {
  METODO_EQUIPAMIENTO_ESTRATEGICO,
  METODO_INFRAESTRUCTURA_ESTRATEGICA,
  METODO_EXPERIENCIA_PERSONAL_CLAVE,
  METODO_PERSONAL_NO_CLAVE,
  METODO_EQUIPAMIENTO_NO_ESTRATEGICO,
  METODO_FORMACION_PERSONAL_CLAVE,
  METODO_PERSONAL_CLAVE,
  METODO_SIMILARES,
  METODO_RECURSOS_CONTRATISTA,
  bloquesPagoAnticipado,
  METODO_VERIFICACIONES,
  METODO_RECURSOS_ENTIDAD,
  seccionConfidencialidad,
  seccionAdelantoDirecto,
  seccionEncabezado,
  seccionFinalidadPublica,
  seccionObjetivo,
  seccionAntecedentes,
  seccionPenalidades,
  seccionControversias,
  seccionViciosOcultos,
  seccionAnticorrupcion,
  seccionSolicitante,
  bloquesPago,
  EXPERIENCIA_TITULAR,
  VALIDACION_ADELANTO,
  VALIDACION_EXPERIENCIA_CONSULTORIA,
  VALIDACION_MYPE,
} from './comunes';

export const PLANTILLA_MANTENIMIENTO_VIAL: PlantillaRequerimiento = {
  id: 'ps-mantenimiento-vial',
  familia: 'procedimiento_seleccion',
  objeto: 'servicios',
  encabezado: 'REQUERIMIENTO',
  subtitulo: 'SERVICIOS DE MANTENIMIENTO VIAL',
  origen: 'PROCEDIMIENTOS DE SELECCIÓN/2. SERVICIOS/3. Servicio de mantrenimiento vial.docx',

  validaciones: [VALIDACION_ADELANTO, VALIDACION_EXPERIENCIA_CONSULTORIA, VALIDACION_MYPE],

  secciones: [
    seccionEncabezado(
      'Indicar una breve descripción del requerimiento, mediante la denominación del servicio a ser contratado',
    ),

    seccionFinalidadPublica(
      'La contratación tiene por finalidad garantizar la adecuada conservación y operatividad de la infraestructura vial mediante la ejecución de actividades de mantenimiento rutinario, permitiendo mantener las condiciones de transitabilidad, seguridad y funcionalidad de la vía durante el período de ejecución contractual.',
    ),

    seccionObjetivo(),

    seccionAntecedentes(
      'Describir las razones que sustentan la necesidad del mantenimiento vial y, de corresponder, los documentos que lo sustentan: planes de conservación vial, programas de mantenimiento rutinario, informes de inspección vial, manuales y normativa técnica aplicable',
    ),

    {
      id: 'descripcion_general',
      titulo: 'DESCRIPCIÓN GENERAL DEL REQUERIMIENTO',
      bloques: [
        {
          // Los tres casos de las bases estándar («solo al diseño», «solo a la
          // prestación», «el diseño y la prestación»): de esto dependen las
          // partidas, los plazos y el pago. V5 de César (15/12/2026).
          clase: 'opcion',
          id: 'encargo_vial',
          etiqueta: 'Qué comprende el servicio',
          instruccion:
            'Precisar si se contrata solo el plan de gestión vial, solo la prestación del mantenimiento, o ambos',
          opciones: [
            {
              valor: 'plan',
              texto:
                'La contratación comprende únicamente el diseño de la operación y mantenimiento, que en el mantenimiento vial equivale al plan de gestión vial.',
            },
            {
              valor: 'ejecucion',
              texto: 'La contratación comprende únicamente la prestación del servicio de mantenimiento vial.',
            },
            {
              valor: 'plan_y_ejecucion',
              texto:
                'La contratación comprende el diseño de la operación y mantenimiento (plan de gestión vial) y la prestación del servicio de mantenimiento vial.',
            },
          ],
        },
        {
          clase: 'tabla',
          id: 'items',
          etiqueta: 'Tramos y actividades requeridos',
          instruccion:
            'Describir el servicio indicando las actividades y prestaciones que garantizan las condiciones de transitabilidad, seguridad y conservación. Cuando comprenda más de un ítem, señalar longitud de intervención, tipo de mantenimiento y alcance',
          columnas: ['N.°', 'Descripción del servicio'],
          minimo: 1,
        },
        {
          clase: 'opcion',
          id: 'forma_contratacion',
          etiqueta: 'Forma de contratación',
          instruccion: 'Precisar si la contratación será por ítem único, por ítems independientes o por paquetes',
          opciones: [
            {
              valor: 'item_unico',
              texto:
                'La contratación comprende un único ítem, conforme a la descripción consignada en el presente requerimiento.',
            },
            {
              valor: 'por_items',
              texto:
                'Los servicios antes descritos serán contratados por ítems independientes, pudiendo los proveedores presentar ofertas por uno o más ítems.',
            },
            {
              valor: 'paquete',
              texto:
                'Los servicios antes descritos serán contratados por paquete único, debiendo el postor presentar oferta por la totalidad de las prestaciones comprendidas en el paquete.',
            },
          ],
        },
        {
          // El cuadro del formato que faltaba: tipo, longitud y ubicación.
          clase: 'tabla',
          id: 'datos_tramo',
          etiqueta: 'Datos de la vía',
          instruccion:
            'Precisar si el mantenimiento es rutinario o periódico, los kilómetros a intervenir y el distrito, provincia y departamento',
          columnas: ['Aspecto', 'Descripción'],
          filasIniciales: [
            ['Tipo de mantenimiento', ''],
            ['Longitud', ''],
            ['Ubicación', ''],
          ],
          minimo: 1,
        },
      ],
    },

    {
      id: 'caracteristicas',
      titulo: 'CARACTERÍSTICAS Y CONDICIONES DEL SERVICIO A CONTRATAR',
      bloques: [],
      subsecciones: [
        {
          id: 'caracteristicas_tecnicas',
          titulo: 'Características técnicas y condiciones de ejecución del servicio',
          bloques: [
            {
              clase: 'redactado',
              id: 'caracteristicas_tecnicas',
              etiqueta: 'Características técnicas y condiciones de ejecución',
              instruccion:
                'Precisar las condiciones técnicas mínimas privilegiando los resultados esperados, los niveles de servicio, las condiciones de transitabilidad y la conservación de la infraestructura. Describir qué comprende el servicio, cómo debe ejecutarse, qué actividades de conservación comprende, qué resultados se esperan, qué condiciones técnicas mínimas debe cumplir, qué niveles de servicio, estándares y metodologías deben observarse, y qué normativa técnica resulta aplicable',
              ejemplo:
                'El servicio comprenderá, como mínimo, las siguientes actividades:\nConservación de la plataforma de la vía.\nLimpieza y descolmatación de cunetas.\nLimpieza de alcantarillas y obras de drenaje.\nEliminación de derrumbes y material excedente.\nDesbroce y limpieza del derecho de vía.\nPerfilado y conservación de la superficie de rodadura.\nConservación y reposición de la señalización vial.\nMantenimiento de obras de arte y elementos complementarios de la vía.\nAtención de emergencias menores que afecten la transitabilidad.',
              extension: 'lista',
            },
            {
              clase: 'nota',
              texto:
                'Deben incluirse las exigencias previstas en la normativa técnica y sectorial aplicable al mantenimiento vial: manuales, especificaciones técnicas, normas ambientales, normas de seguridad y salud en el trabajo y demás disposiciones aplicables.',
            },
          ],
        },
        {
          id: 'partidas',
          titulo: 'Partidas y actividades del servicio de mantenimiento vial',
          // Quien solo elabora el plan no ejecuta partidas.
          visibleSi: { opcion: 'encargo_vial', salvo: 'plan' },
          bloques: [
            {
              clase: 'fijo',
              texto:
                'El contratista deberá ejecutar la totalidad de las partidas y actividades previstas en el expediente técnico del servicio de mantenimiento vial, conforme a las especificaciones técnicas, metrados, procedimientos constructivos, niveles de servicio y demás documentos que forman parte integrante del presente requerimiento.',
              fundamento: 'Plantilla — mantenimiento vial',
            },
            { clase: 'fijo', texto: 'Las actividades comprendidas en el servicio son las siguientes:' },
            {
              clase: 'tabla',
              id: 'partidas',
              etiqueta: 'Partidas del servicio',
              instruccion: 'Detallar las partidas y actividades conforme al expediente técnico',
              columnas: ['N°', 'Partida', 'Unidad de medida', 'Metrado'],
              minimo: 1,
            },
          ],
        },
        {
          id: 'documentacion_perfeccionamiento',
          titulo: 'Documentación para la suscripción del contrato',
          condicion: 'exige_documentacion_contrato',
          bloques: [
            {
              clase: 'tabla',
              id: 'documentacion_perfeccionamiento',
              etiqueta: 'Documentación para el perfeccionamiento',
              instruccion:
                'Indicar la documentación adicional que el adjudicatario debe presentar, directamente relacionada con el objeto y necesaria para acreditar las condiciones técnicas, legales, operativas o de seguridad',
              advertencia: true,
              columnas: ['N.°', 'Documentación'],
              minimo: 1,
            },
          ],
        },
        {
          id: 'seguros',
          titulo: 'Seguros',
          condicion: 'requiere_seguros',
          bloques: [
            {
              clase: 'redactado',
              id: 'seguros',
              etiqueta: 'Seguros exigidos',
              instruccion:
                'Precisar el tipo de seguro requerido, las coberturas mínimas exigidas, el período de vigencia y la oportunidad para su presentación',
              extension: 'varios_parrafos',
            },
          ],
        },
        {
          id: 'plan_trabajo',
          titulo: 'Plan de trabajo',
          condicion: 'requiere_plan_trabajo',
          bloques: [
            {
              clase: 'redactado',
              id: 'plan_trabajo',
              etiqueta: 'Contenido mínimo del plan de trabajo',
              instruccion:
              'Enumerar el contenido mínimo que debe tener el plan de trabajo, vinculado al objeto y a las actividades de la prestación',
              ejemplo:
                'El Plan de Trabajo deberá contener, como mínimo: objetivos y alcance del servicio; descripción de las actividades de mantenimiento vial a ejecutar; metodología de ejecución de las partidas previstas; cronograma valorizado de actividades; programación semanal y/o mensual de intervenciones; relación del personal clave y no clave asignado; relación de maquinaria, equipos y herramientas; procedimiento de control de calidad; medidas de seguridad y salud en el trabajo; identificación de riesgos y medidas de mitigación; mecanismos de coordinación con la Entidad; y cronograma de presentación de informes y entregables.',
              extension: 'lista',
            },
            {
              // El formato de lista sirve para enumerar el contenido
              // mínimo, no para las condiciones: la oportunidad, el medio
              // de entrega o el plazo de evaluación no son viñetas.
              clase: 'redactado',
              id: 'plan_trabajo_condiciones',
              etiqueta: 'Condiciones del plan de trabajo',
              instruccion:
                'Precisar las condiciones y criterios que deberá considerar el plan, la oportunidad y el plazo de presentación, el medio de entrega, el plazo del área usuaria para su evaluación cuando corresponda y las demás condiciones necesarias para su revisión y aprobación, sin incorporar exigencias innecesarias',
              extension: 'varios_parrafos',
            },
          ],
        },
        {
          id: 'garantia_prestacion',
          titulo: 'Garantía de la prestación',
          condicion: 'tiene_garantia_prestacion',
          bloques: [
            {
              clase: 'nota',
              texto:
                'Aplica cuando resulte necesario establecer un período durante el cual el contratista garantice la calidad y correcta ejecución de las actividades realizadas. Comprende la subsanación de deficiencias, errores constructivos, incumplimientos técnicos o deterioros prematuros atribuibles al contratista detectados tras la conformidad.',
            },
          ],
          // Alcance, condiciones y período van cada uno con su
          // subtítulo, como en el .docx. Observación de César.
          subsecciones: [
            {
              id: 'garantia_alcance',
              titulo: 'Alcance de la garantía',
              bloques: [
                {
                  clase: 'fijo',
                  texto:
                    'Durante el período de garantía, el contratista será responsable de subsanar, sin costo adicional para la Entidad, las deficiencias técnicas, omisiones o incumplimientos detectados en las actividades ejecutadas que resulten atribuibles al servicio contratado.',
                  fundamento: 'Plantilla — alcance de la garantía',
                },
                {
                  clase: 'fijo',
                  texto:
                    'La Entidad comunicará las observaciones al contratista mediante correo electrónico institucional u otro medio que permita acreditar su recepción.',
                },
              ],
            },
            {
              id: 'garantia_condiciones',
              titulo: 'Condiciones de la garantía',
              bloques: [
                {
                  clase: 'fijo',
                  texto:
                    'El contratista deberá iniciar las acciones de subsanación dentro del plazo máximo de dos (2) días hábiles de recibida la comunicación y efectuar las correcciones correspondientes dentro del plazo que se establezca en el requerimiento, considerando la naturaleza y complejidad de las observaciones formuladas.',
                },
                { clase: 'fijo', texto: 'Las subsanaciones efectuadas no generarán costo adicional alguno para la Entidad.' },
              ],
            },
            {
              id: 'garantia_periodo',
              titulo: 'Período de garantía',
              bloques: [
                {
                  clase: 'parrafo',
                  texto:
                    'El período de garantía será de {{garantia_periodo}}, computado a partir del día siguiente del otorgamiento de la conformidad del servicio.',
                  campos: [
                    {
                      clase: 'campo',
                      id: 'garantia_periodo',
                      etiqueta: 'Período de garantía',
                      ayuda: 'Consignar el plazo, por ejemplo: treinta (30) días calendario, seis (6) meses o un (1) año',
                      tipo: 'texto',
                      obligatorio: true,
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          // Sección exclusiva de esta plantilla: en mantenimiento vial lo
          // que se contrata es un ESTADO de la vía, no un conjunto de
          // tareas, así que los niveles de servicio son el criterio de
          // aceptación.
          id: 'gestion_calidad',
          titulo: 'Gestión de la calidad',
          condicion: 'tiene_gestion_calidad',
          bloques: [
            {
              clase: 'redactado',
              id: 'gestion_calidad',
              etiqueta: 'Criterios de calidad',
              instruccion:
                'Establecer los criterios mínimos de calidad aplicables: los niveles de servicio exigidos para la vía, los estándares técnicos del expediente técnico, los criterios de aceptación de cada partida o actividad ejecutada y los procedimientos de supervisión, inspección y control de calidad',
              extension: 'lista',
            },
          ],
        },
        {
          id: 'anexos_tecnicos',
          titulo: 'Anexos técnicos',
          condicion: 'tiene_anexos',
          bloques: [
            {
              clase: 'redactado',
              id: 'anexos_tecnicos',
              etiqueta: 'Anexos técnicos',
              instruccion: 'Indicar la relación de los anexos que se adjuntan al requerimiento',
              extension: 'lista',
            },
          ],
        },
      ],
    },

    {
      id: 'condiciones_contratacion',
      titulo: 'CONDICIONES DE CONTRATACIÓN',
      bloques: [],
      subsecciones: [
        {
          id: 'modalidad_pago',
          titulo: 'Modalidad de pago',
          bloques: [
            {
              clase: 'opcion',
              id: 'modalidad_pago',
              etiqueta: 'Modalidad de pago',
              instruccion:
                'Precisar el sistema de contratación que corresponda, de conformidad con el artículo 130 del Reglamento',
              opciones: [
                {
                  valor: 'suma_alzada',
                  texto:
                    'El contrato se rige por la modalidad de pago de Suma Alzada, de conformidad con el artículo 130 del Reglamento. Es aplicable cuando las cantidades, magnitudes y calidades de la prestación están definidas en los términos de referencia.',
                },
                {
                  valor: 'precios_unitarios',
                  texto:
                    'El contrato se rige por la modalidad de pago de Precios Unitarios, de conformidad con el artículo 130 del Reglamento. Es aplicable cuando no puede conocerse con exactitud o precisión las cantidades o magnitudes requeridas.',
                },
                {
                  valor: 'esquema_mixto',
                  texto:
                    'El contrato se rige por un Esquema mixto, de conformidad con el artículo 130 del Reglamento. Es aplicable cuando la entidad contratante puede utilizar más de una modalidad de pago en un mismo contrato.',
                },
                {
                  valor: 'tarifas',
                  texto:
                    'El contrato se rige por la modalidad de pago de Tarifas, de conformidad con el artículo 130 del Reglamento. Es aplicable cuando no puede conocerse con precisión el tiempo de prestación del servicio; se valoriza multiplicando la tarifa por el tiempo real de ejecución. Las tarifas incluyen costos directos, cargas sociales, tributos, gastos generales y utilidades.',
                },
                {
                  valor: 'porcentajes',
                  texto:
                    'El contrato se rige por la modalidad de pago en base a porcentajes, de conformidad con el artículo 130 del Reglamento. Es aplicable en la contratación de servicios de cobranzas, recuperaciones o prestaciones de naturaleza similar. Dicho porcentaje incluye todos los conceptos que comprende la contraprestación.',
                },
                {
                  valor: 'honorario_comision',
                  texto:
                    'El contrato se rige por la modalidad de pago en base a un honorario fijo y una comisión de éxito, de conformidad con el artículo 130 del Reglamento. Es aplicable cuando la entidad contratante requiere que el postor formule su oferta contemplando un monto fijo y un monto adicional como incentivo pagado al alcanzarse el resultado esperado.',
                },
                {
                  valor: 'consumo',
                  texto:
                    'El contrato se rige por la modalidad de Pago por consumo, de conformidad con el artículo 130 del Reglamento. Es aplicable a servicios de consumo variable cuando la unidad de medida del pago sea la hora de labor profesional especializada.',
                },
                {
                  valor: 'contingencia_disponibilidad',
                  texto:
                    'El contrato se rige por la modalidad de Pago por disponibilidad, de conformidad con el artículo 286 del Reglamento. Solo es aplicable a contratos de contingencia para situaciones de emergencia: el contratista recibe un pago periódico por mantener la rotación, el stock o la capacidad de respuesta, se active o no la ejecución del contrato.',
                },
                {
                  valor: 'contingencia_activacion',
                  texto:
                    'El contrato se rige por la modalidad de Pago por activación, de conformidad con el artículo 286 del Reglamento. Solo es aplicable a contratos de contingencia para situaciones de emergencia: el contratista recibe el pago únicamente cuando se cumple la condición que activa la ejecución del contrato, al precio pactado en este.',
                },
                {
                  valor: 'contingencia_mixto',
                  texto:
                    'El contrato se rige por la modalidad de Pago mixto, de conformidad con el artículo 286 del Reglamento. Solo es aplicable a contratos de contingencia para situaciones de emergencia cuyos costos de instalación o inicio superan el 10% del monto contractual: ese monto se paga al producirse el evento que activa el contrato y el resto se divide en pagos periódicos.',
                },
              ],
            },
          ],
        },
        {
          id: 'sistema_entrega',
          titulo: 'Sistema de entrega para servicios',
          bloques: [
            {
              // El formato dice «No aplica»; las bases piden consignar uno. El
              // plan de gestión vial sí tiene el suyo en la norma (129.d).
              clase: 'opcion',
              id: 'sistema_entrega',
              etiqueta: 'Sistema de entrega',
              instruccion:
                'Consignar el sistema de entrega determinado en la estrategia de contratación, de conformidad con el artículo 129 del Reglamento',
              opciones: [
                { valor: 'no_aplica', texto: 'No aplica.' },
                {
                  valor: 'diseno_operacion',
                  texto:
                    'El contrato se rige por el sistema de entrega de Diseño de la operación y mantenimiento, de conformidad con el artículo 129 del Reglamento. Comprende la elaboración del plan de gestión vial.',
                },
                {
                  valor: 'gestion_instalaciones',
                  texto:
                    'El contrato se rige por el sistema de entrega de Gestión de instalaciones, de conformidad con el artículo 129 del Reglamento. El contratista se encarga del mantenimiento de la infraestructura vial, pudiendo incluir la elaboración del plan de gestión vial.',
                },
              ],
            },
          ],
        },
        {
          id: 'plazo_prestacion',
          titulo: 'Plazo de prestación del servicio',
          bloques: [
            {
              clase: 'parrafo',
              texto:
                'Los servicios materia de la presente convocatoria se prestan en el plazo de {{plazo_servicio}} días calendario, {{inicio_computo}}',
              campos: [
                {
                  clase: 'campo',
                  id: 'plazo_servicio',
                  etiqueta: 'Plazo de ejecución',
                  ayuda: 'Consignar los días de ejecución del servicio',
                  tipo: 'dias',
                  obligatorio: true,
                },
                {
                  clase: 'campo',
                  id: 'inicio_computo',
                  etiqueta: 'Inicio del cómputo',
                  ayuda: 'Elegir desde cuándo se cuenta el plazo',
                  tipo: 'opciones',
                  permiteOtro: true,
                  opciones: [
                    { valor: 'orden_servicio', texto: 'computados a partir del día siguiente de la notificación de la orden de servicio' },
                    { valor: 'perfeccionamiento', texto: 'computados a partir del día siguiente del perfeccionamiento del contrato' },
                    { valor: 'fecha_contrato', texto: 'computados a partir del día siguiente de la fecha expresamente establecida en el contrato para el inicio de la ejecución' },
                    { valor: 'acta_instalacion', texto: 'computados a partir del día siguiente de la suscripción del acta de instalación' },
                    { valor: 'plan_trabajo', texto: 'computados a partir del día siguiente de la aprobación del plan de trabajo' },
                    { valor: 'comunicacion', texto: 'computados a partir del día siguiente de la comunicación o notificación de la Entidad que acredite el cumplimiento de las condiciones previstas para el inicio, cuando así se haya establecido contractualmente' },
                  ],
                  obligatorio: true,
                },
              ],
            },
            {
              // «Solo en caso el servicio comprenda la prestación (…), caso
              // contrario eliminar este párrafo» (formato de César).
              clase: 'parrafo',
              visibleSi: { opcion: 'encargo_vial', salvo: 'plan' },
              texto: 'El periodo de valorización es {{periodo_valorizacion}}.',
              campos: [
                {
                  clase: 'campo',
                  id: 'periodo_valorizacion',
                  etiqueta: 'Periodo de valorización',
                  ayuda: 'Mensual u otro, según lo determinado en la estrategia de contratación',
                  tipo: 'opciones',
                  permiteOtro: true,
                  opciones: [
                    { valor: 'mensual', texto: 'mensual' },
                    { valor: 'quincenal', texto: 'quincenal' },
                  ],
                  obligatorio: true,
                },
              ],
            },
          ],
        },
        {
          id: 'lugar_prestacion',
          titulo: 'Lugar de prestación del servicio',
          bloques: [
            {
              clase: 'parrafo',
              texto: 'El servicio se presta en {{lugar_servicio}}',
              campos: [
                {
                  clase: 'campo',
                  id: 'lugar_servicio',
                  etiqueta: 'Tramo o vía objeto del servicio',
                  ayuda:
                    'Indicar el detalle del lugar o los lugares en que se prestará el servicio considerando el distrito, provincia y departamento',
                  tipo: 'texto',
                  obligatorio: true,
                },
              ],
            },
          ],
        },
        {
          id: 'entregables',
          titulo: 'Entregable',
          bloques: [
            {
              clase: 'tabla',
              id: 'entregables',
              etiqueta: 'Entregables',
              instruccion:
                'Señalar los documentos que el contratista debe entregar, la oportunidad o plazo de presentación, el contenido mínimo y el medio de presentación',
              columnas: ['N°', 'Entregable', 'Plazo', 'Contenido'],
              minimo: 1,
            },
          ],
        },
        seccionAdelantoDirecto(),

        seccionPenalidades('larga', false, 'servicio'),

        {
          id: 'subcontratacion',
          titulo: 'Subcontratación',
          bloques: [
            {
              clase: 'opcion',
              id: 'subcontratacion',
              etiqueta: 'Subcontratación',
              instruccion: 'Indicar si se permite o se prohíbe la subcontratación',
              opciones: [
                {
                  valor: 'prohibida',
                  texto: 'Se encuentra prohibida la subcontratación de las prestaciones objeto del contrato.',
                },
                {
                  valor: 'permitida',
                  texto:
                    'El contratista puede subcontratar hasta un máximo del 40% del monto del contrato vigente de conformidad con lo dispuesto en el artículo 108 del Reglamento. Se consideran prestaciones esenciales que no pueden ser materia de subcontratación las siguientes:',
                },
              ],
            },
            {
              clase: 'redactado',
              id: 'prestaciones_no_subcontratables',
              etiqueta: 'Prestaciones que no pueden subcontratarse',
              instruccion:
                'Completar las prestaciones esenciales que, de acuerdo con lo determinado por el área usuaria en los términos de referencia, no pueden ser materia de subcontratación',
              extension: 'lista',
              // Solo tiene sentido si se permitió subcontratar: si está
              // prohibida, la pregunta no existe.
              visibleSi: { opcion: 'subcontratacion', valor: 'permitida' },
            },
          ],
        },

        {
          // Entre la subcontratación y la solución de controversias, que
          // es donde lo pone el .docx. Observación de César del
          // 16/09/2026.
          id: 'reajuste',
          titulo: 'Reajuste de los pagos',
          condicion: 'tiene_reajuste',
          bloques: [
            {
              clase: 'redactado',
              id: 'reajuste',
              etiqueta: 'Reajuste de los pagos',
              instruccion:
                'Consignar las fórmulas de reajuste correspondientes y el procedimiento, de acuerdo con lo previsto en el numeral 136.2 del artículo 136 del Reglamento. Si no corresponde, consignar "NO APLICA"',
              extension: 'parrafo',
            },
          ],
        },
        seccionControversias(true, 'servicios'),

        {
          id: 'plazo_respuestas',
          titulo: 'Plazo para respuestas entre las partes',
          bloques: [
            {
              clase: 'fijo',
              texto:
                'Para los plazos de respuesta de las partes sobre aspectos vinculados con la ejecución contractual que no han sido específicamente previstos en el Reglamento, aplica el plazo máximo de respuesta del siguiente cuadro:',
            },
            {
              clase: 'campo',
              id: 'plazo_respuesta',
              etiqueta: 'Plazo máximo de respuesta',
              ayuda: 'Consignar el plazo en días calendario',
              tipo: 'dias',
              obligatorio: true,
            },
            {
              clase: 'fijo',
              texto:
                'Antes del vencimiento de este plazo máximo, las partes pueden acordar su prórroga para cada situación específica considerando la cláusula de notificaciones del contrato.',
            },
          ],
        },

        seccionViciosOcultos(),
        // El artículo que César añadió en setiembre de 2026
        // (observación 17). Su .docx no lo trae, así que los cuatro
        // apartados nacen apagados: el documento no cambia mientras la
        // Entidad no active los que le apliquen.
        seccionConfidencialidad(false),
        seccionAnticorrupcion(true),
      ],
    },

    {
      id: 'otras_consideraciones',
      titulo: 'OTRAS CONSIDERACIONES PARA LA EJECUCIÓN DE LA PRESTACIÓN',
      bloques: [],
      subsecciones: [
        {
          id: 'recursos_entidad',
          titulo: 'Recursos u obligaciones a ser provistos por la entidad',
          condicion: 'entidad_provee_recursos',
          bloques: [
            {
              clase: 'redactado',
              id: 'recursos_entidad',
              etiqueta: 'Recursos provistos por la Entidad',
              instruccion:
                'Listar los recursos y facilidades que la entidad debe brindar al contratista para que pueda ejecutar de manera eficiente, segura y oportuna el contrato',
                metodo: METODO_RECURSOS_ENTIDAD,
              extension: 'lista',
            },
          ],
        },
        {
          id: 'conformidad',
          titulo: 'Conformidad de la prestación',
          bloques: [],
          // Los dos numerales que el formato cuelga de aquí. El
          // segundo estaba al mismo nivel, no dentro, y empujaba la
          // numeración del resto. Observación de César.
          subsecciones: [
            {
              id: 'conformidad_organo',
              titulo: 'Órgano quien brindará la conformidad',
              bloques: [
                {
                  clase: 'redactado',
                  id: 'conformidad',
                  etiqueta: 'Conformidad',
                  instruccion:
                    'Precisar el órgano competente para emitir la conformidad, qué se verifica y en qué plazo',
                  extension: 'varios_parrafos',
                },
                {
                  clase: 'redactado',
                  id: 'conformidad_accesorias',
                  etiqueta: 'Conformidad de las prestaciones accesorias',
                  instruccion:
                    'Señalar quién otorga la conformidad de cada prestación accesoria, qué se verifica y en qué plazo, cuando corresponda',
                  extension: 'parrafo',
                  // El formato lo pide "cuando corresponda": sin prestaciones
                  // accesorias no hay conformidad accesoria que regular.
                  visibleSi: { condicion: 'tiene_prestaciones_accesorias' },
                },
              ],
            },
            {
              id: 'verificaciones',
              titulo: 'Verificaciones técnicas, validaciones o revisiones para la conformidad del servicio',
              condicion: 'requiere_verificaciones',
              bloques: [
                {
                  clase: 'redactado',
                  id: 'verificaciones',
                  etiqueta: 'Verificaciones para la conformidad',
                  instruccion:
                    'Precisar las verificaciones técnicas, pruebas funcionales, ensayos, inspecciones, validaciones operativas o revisiones documentarias que la Entidad realizará para comprobar el cumplimiento de las obligaciones contractuales, los términos de referencia y los niveles de servicio. La conformidad solo se emite cuando esas verificaciones acrediten el cumplimiento',
                    metodo: METODO_VERIFICACIONES,
                  extension: 'lista',
                },
              ],
            },
          ],
        },
        {
          id: 'forma_pago',
          titulo: 'Forma y requisitos de pago',
          bloques: [
            { clase: 'fijo', texto: 'El pago se realiza de conformidad con lo establecido en el artículo 67 de la Ley.' },
            ...bloquesPago(),
            ...bloquesPagoAnticipado(),
          ],
        },
      ],
    },

    {
      id: 'requisitos_contratista',
      titulo: 'REQUISITOS Y RECURSOS PROVISTOS POR EL CONTRATISTA',
      bloques: [],
      subsecciones: [
        {
          id: 'requisitos_proveedor',
          titulo: 'Requisitos del proveedor',
          bloques: [
            {
              clase: 'fijo',
              texto:
                'Contar con RUC activo y habido en la SUNAT.\nRealizar actividades en el objeto de la contratación.\nPersona natural y/o jurídica.\nNo debe tener impedimentos para contratar con el Estado.',
              fundamento: 'Plantilla — requisitos del proveedor',
                          lista: true,
            },
          ],
        },
        {
          id: 'recursos_contratista',
          titulo: 'Recursos, medios y obligaciones del contratista',
          bloques: [
            {
              clase: 'redactado',
              id: 'recursos_contratista',
              etiqueta: 'Recursos y obligaciones del contratista',
              instruccion:
                'Establecer la maquinaria, equipos, herramientas, materiales, personal, licencias y autorizaciones que el contratista debe proporcionar o mantener, y las obligaciones que asume durante la ejecución del servicio',
                metodo: METODO_RECURSOS_CONTRATISTA,
              extension: 'lista',
            },
          ],
        },
        {
          id: 'personal_clave',
          titulo: 'Personal clave',
          condicion: 'exige_personal_clave',
          bloques: [
            {
              clase: 'tabla',
              id: 'personal_clave',
              etiqueta: 'Personal clave',
              instruccion:
                'Para cada cargo precisar las responsabilidades principales y, de corresponder, la capacitación requerida',
                metodo: METODO_PERSONAL_CLAVE,
              columnas: ['Cargo y/o responsabilidad', 'Actividades principales'],
              minimo: 1,
            },
          ],
        },
        {
          id: 'personal_no_clave',
          titulo: 'Personal no clave',
          condicion: 'exige_personal_no_clave',
          bloques: [
            {
              clase: 'tabla',
              id: 'personal_no_clave',
              metodo: METODO_PERSONAL_NO_CLAVE,
              etiqueta: 'Personal no clave',
              columnas: [
                'Cargo y/o responsabilidad',
                'Cant.',
                'Profesión y grado o título profesional requerido',
                'Experiencia mínima',
              ],
              minimo: 1,
            },
            {
              clase: 'fijo',
              texto: 'Nota: Este requisito no debe ser exigido para la presentación la ofertas.',
              fundamento: 'Plantilla — prohibición expresa',
            },
          ],
        },
        {
          id: 'equipamiento',
          titulo: 'Equipamiento no estratégico',
          condicion: 'exige_equipamiento',
          bloques: [
            {
              clase: 'tabla',
              id: 'equipamiento',
              etiqueta: 'Equipamiento',
              instruccion:
                'Detallar la maquinaria y equipos requeridos que no tienen condición de estratégicos',
                metodo: METODO_EQUIPAMIENTO_NO_ESTRATEGICO,
              columnas: ['Equipamiento estratégico', 'Cant.', 'Características mínimas'],
              minimo: 1,
            },
            {
              clase: 'fijo',
              texto: 'Nota: Este requisito no debe ser exigido para la presentación la ofertas.',
              fundamento: 'Plantilla — prohibición expresa',
            },
          ],
        },
      ],
    },

    {
      id: 'requisitos_calificacion',
      titulo: 'REQUISITOS DE CALIFICACIÓN',
      bloques: [],
      // El formato los agrupa en dos, y las cabezas van con letra
      // en una sola serie que cruza de un grupo al otro, como en
      // el .docx. Observación de César.
      subsecciones: [
        {
          id: 'calificacion_obligatorios',
          titulo: 'Requisitos de calificación obligatorios',
          bloques: [
            {
              clase: 'fijo',
              texto:
                'Para determinar que los postores cuentan con las capacidades necesarias para ejecutar el contrato, los evaluadores incorporan obligatoriamente los siguientes requisitos de calificación:',
            },
          ],
          subsecciones: [
            {
              id: 'experiencia_postor',
              titulo: 'Experiencia del postor en la especialidad',
              numeralLiteral: true,
              bloques: [
                { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
                {
                  // Veinticinco años: el horizonte más largo de las quince
                  // plantillas. Y el tope es de UNA vez la cuantía.
                  clase: 'parrafo',
                  texto:
                    'El postor debe acreditar un monto facturado acumulado equivalente a {{experiencia_monto}}, por la contratación de servicios iguales o similares al objeto de la convocatoria, durante los veinticinco años anteriores a la fecha de la presentación de ofertas que se computan desde la fecha de la conformidad o emisión del comprobante de pago, según corresponda.',
                  campos: [
                    {
                      clase: 'campo',
                      id: 'experiencia_monto',
                      etiqueta: 'Monto facturado acumulado exigido',
                      ayuda:
                        'Consignar el monto de facturación expresado en números y letras en la moneda de la convocatoria, monto que no puede ser mayor a una vez el valor de la cuantía de la contratación o del ítem',
                      tipo: 'moneda',
                      obligatorio: true,
                      validacion: 'experiencia_max',
                    },
                  ],
                },
                {
                visibleSi: { condicion: 'aplica_mype' },
                  clase: 'parrafo',
                  texto:
                    'En el caso de postores que declaren en el Anexo N° 1 tener la condición de micro y pequeña empresa, se acredita una experiencia de {{experiencia_monto_mype}}, por la contratación de servicios iguales o similares al objeto de la convocatoria, durante los veinticinco (25) años anteriores a la fecha de la presentación de ofertas que se computa desde la fecha de la conformidad o emisión del comprobante de pago, según corresponda. En el caso de consorcios, todos los integrantes deben contar con la condición de micro y pequeña empresa.',
                  campos: [
                    {
                      clase: 'campo',
                      id: 'experiencia_monto_mype',
                      etiqueta: 'Monto exigido a micro y pequeña empresa',
                      ayuda:
                        'Consignar el monto de facturación expresado en números y letras en la moneda de la convocatoria, monto que no debe superar el 25% de la cuantía de la contratación del ítem',
                      tipo: 'moneda',
                      obligatorio: true,
                      validacion: 'experiencia_mype',
                    },
                  ],
                },
                {
                  clase: 'parrafo',
                  texto: 'Se consideran servicios similares a los siguientes: {{servicios_similares}}',
                  campos: [
                    {
                      clase: 'campo',
                      id: 'servicios_similares',
                      etiqueta: 'Servicios similares',
                      ayuda:
                'Consignar los servicios similares al objeto convocado',
                metodo: METODO_SIMILARES,
                      tipo: 'texto_largo',
                      obligatorio: true,
                    },
                  ],
                },
                { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
                {
                  clase: 'fijo',
                  texto:
                    'La experiencia del postor en la especialidad se acredita con un máximo de veinte contrataciones, mediante copia simple de: (i) contratos u órdenes de servicios, y su respectiva conformidad o constancia de prestación o liquidación; o (ii) comprobantes de pago cuya cancelación se acredite documental y fehacientemente, con constancia de depósito, nota de abono, reporte de estado de cuenta o cualquier otro documento emitido por entidad del sistema financiero que acredite el abono o mediante cancelación en el mismo comprobante de pago o comprobante de retención electrónico emitido por SUNAT por la retención del IGV. En caso el postor sustente su experiencia en la especialidad mediante contrataciones realizadas con privados, para acreditarla debe presentar de forma obligatoria lo indicado en el numeral (ii) del presente párrafo; no es posible que acredite su experiencia únicamente con la presentación de contratos u órdenes de servicios con conformidad o constancia de prestación.',
                  fundamento: 'Plantilla — acreditación de experiencia, texto invariable',
                },
                {
                  clase: 'fijo',
                  texto:
                    'En caso los postores presenten varios comprobantes de pago para acreditar una sola contratación, se debe acreditar que corresponden a dicha contratación; de lo contrario, se asume que los comprobantes acreditan contrataciones independientes, en cuyo caso solo se considerará, para la evaluación, las veinte (20) primeras contrataciones indicadas en el Anexo Nº 11 referido a la Experiencia del Postor en la Especialidad.',
                },
                {
                  clase: 'fijo',
                  texto:
                    'En el caso de servicios de ejecución periódica o continuada, solo se considera como experiencia la parte del contrato que haya sido ejecutada durante los veinticinco años anteriores a la fecha de presentación de ofertas, debiendo adjuntarse copia de las conformidades correspondientes a tal parte o los respectivos comprobantes de pago cancelados.',
                },
                { clase: 'fijo', texto: EXPERIENCIA_TITULAR },
                {
                  clase: 'fijo',
                  texto:
                    'Si el postor acredita experiencia de otra persona jurídica como consecuencia de una reorganización societaria, debe presentar adicionalmente el Anexo N° 12. Las personas jurídicas resultantes de un proceso de reorganización societaria no pueden acreditar como experiencia del postor en la especialidad que le hubiesen transmitido como parte de dicha reorganización las personas jurídicas sancionadas con inhabilitación vigente o definitiva.',
                },
                {
                  clase: 'fijo',
                  texto:
                    'Cuando en los contratos, órdenes de servicios o comprobantes de pago el monto facturado se encuentre expresado en moneda extranjera, debe indicarse el tipo de cambio venta publicado por la Superintendencia de Banca, Seguros y AFP correspondiente a la fecha de suscripción del contrato, de emisión de la orden de servicio o de cancelación del comprobante de pago, según corresponda.',
                },
                {
                  clase: 'fijo',
                  texto:
                    'Sin perjuicio de lo anterior, los postores deben llenar y presentar el Anexo Nº 11 referido a la Experiencia del Postor en la Especialidad.',
                },
              ],
            },
            {
              id: 'capacidad_tecnica',
              titulo: 'Capacidad técnica y profesional',
              numeralLiteral: true,
              condicion: 'exige_capacidad_tecnica',
              bloques: [
                {
                  clase: 'nota',
                  texto:
                    'Este requisito debe completarse para cada integrante del personal clave, considerando el de cada prestación (diseño y/o mantenimiento). El tiempo de experiencia mínimo debe ser razonable y congruente con el periodo en el que el personal ejecuta las actividades y con la cuantía de la contratación. La colegiatura y habilitación de los profesionales debe requerirse para el inicio de su participación efectiva, tanto para los titulados en el Perú como en el extranjero.',
                },
              ],
              // Los dos numerales que el formato cuelga de aquí: los
              // cuadros estaban sueltos, sin sus subtítulos.
              subsecciones: [
                {
                  id: 'capacidad_tecnica_experiencia',
                  titulo: 'Experiencia del personal clave',
                  condicion: 'exige_experiencia_personal',
                  bloques: [
                    { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
                    {
                      clase: 'tabla',
                      id: 'experiencia_personal_clave',
                      metodo: METODO_EXPERIENCIA_PERSONAL_CLAVE,
                      etiqueta: 'Experiencia del personal clave',
                      columnas: [
                        'Cargo y/o responsabilidad',
                        'Cant.',
                        'Tiempo de experiencia',
                        'Cargo desempeñado',
                        'Cómputo de experiencia',
                      ],
                      minimo: 1,
                    },
                    { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
                    {
                      clase: 'fijo',
                      texto:
                        'El postor debe señalar la denominación del puesto, cargo y/o posición; y tiempo de experiencia del personal clave propuesto (años, meses y días) en el Anexo N° 16, adjuntando en su oferta, copia simple de cualquiera de los siguientes documentos: (i) contratos y su respectiva conformidad; (ii) constancias; (iii) certificados; o (iv) cualquier otra documentación que, de manera fehaciente, demuestre la experiencia del personal propuesto.',
                      fundamento: 'Plantilla — acreditación del personal clave',
                    },
                  ],
                },
                {
                  id: 'capacidad_tecnica_calificaciones',
                  titulo: 'Calificaciones del personal clave',
                  condicion: 'exige_calificaciones_personal',
                  bloques: [
                    { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
                    {
                      clase: 'tabla',
                      id: 'calificaciones_personal_clave',
                      etiqueta: 'Calificaciones del personal clave',
                      instruccion:
                        'Como requisito de calificación solo puede consignarse "grado de bachiller" o "título profesional", según el perfil definido por el área usuaria',
                        metodo: METODO_FORMACION_PERSONAL_CLAVE,
                      columnas: ['Cargo y/o responsabilidad', 'Profesión', 'Grado o título profesional requerido'],
                      minimo: 1,
                    },
                    { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
                    {
                      clase: 'fijo',
                      texto:
                        'El postor debe señalar los nombres y apellidos, documento de identidad, el nombre de la universidad o institución educativa que expidió el grado o título profesional, y el grado o título profesional obtenido en el Anexo N° 16, adjuntando en su oferta copia del grado de bachiller o título profesional. En caso se acredite estudios en el extranjero del personal clave, debe presentarse, adicionalmente, copia simple de la revalidación o reconocimiento del grado o título ante la SUNEDU.',
                      fundamento: 'Plantilla — acreditación de calificaciones',
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: 'calificacion_adicionales',
          titulo: 'Requisitos de calificación adicionales',
          bloques: [
            {
              clase: 'nota',
              texto:
                'Cuando así se determine durante la estrategia de contratación, la Entidad podrá incorporar uno o más de los requisitos de calificación facultativos previstos en el presente numeral, siempre que resulten necesarios y guarden relación con el objeto de la contratación.',
            },
            {
              clase: 'nota',
              texto:
                'Los requisitos de calificación que sean incorporados tendrán carácter obligatorio para el procedimiento de selección, por lo que deberán eliminarse aquellos que no hayan sido considerados por la Entidad.',
            },
          ],
          subsecciones: [
            {
              id: 'capacidad_tecnica_equipamiento',
            numeralPropio: 'B.3',
              titulo: 'Equipamiento estratégico',
              numeralLiteral: true,
              condicion: 'exige_equipamiento_estrategico',
              bloques: [
              {
                clase: 'nota',
                texto:
                  '[consignar solo el equipamiento clasificado como estratégico para ejecutar la prestación objeto de la convocatoria, según la estrategia de contratación, que debe ser acreditada].',
              },
              { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
              {
                clase: 'tabla',
                id: 'equipamiento_estrategico',
                metodo: METODO_EQUIPAMIENTO_ESTRATEGICO,
                etiqueta: 'Requisitos',
                columnas: ['Equipamiento estratégico', 'Cant.', 'Características mínimas del equipamiento'],
                minimo: 1,
              },
              { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
            {
                clase: 'fijo',
                texto:
                  'Copia simple de documentos que sustenten la propiedad, la posesión, el compromiso de compraventa o alquiler, u otro documento que acredite que el equipamiento estratégico estará disponible para la ejecución del contrato.',
                fundamento: 'Plantilla — requisitos de calificación',
              },
              ],
            },
            {
              id: 'capacidad_tecnica_infraestructura',
            numeralPropio: 'B.4',
              titulo: 'Infraestructura estratégica',
              numeralLiteral: true,
              condicion: 'exige_infraestructura',
              bloques: [
              {
                clase: 'nota',
                texto:
                  '[Consignar solo la infraestructura clasificada como estratégica para ejecutar la prestación objeto de la convocatoria, según la estrategia de contratación, que debe ser acreditada].',
              },
              { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
              {
                clase: 'tabla',
                id: 'infraestructura_estrategica',
                metodo: METODO_INFRAESTRUCTURA_ESTRATEGICA,
                etiqueta: 'Requisitos',
                columnas: ['Infraestructura estratégica', 'Cant.', 'Características mínimas de la infraestructura'],
                minimo: 1,
              },
              { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
            {
                clase: 'fijo',
                texto:
                  'Copia simple de documentos que sustenten la propiedad, la posesión, el compromiso de compraventa o alquiler, u otro documento que acredite que la infraestructura estratégica estará disponible para la ejecución del contrato.',
                fundamento: 'Plantilla — requisitos de calificación',
              },
              ],
            },
            {
              id: 'participacion_consorcio',
              titulo: 'Participación en consorcio',
              numeralLiteral: true,
              condicion: 'exige_requisitos_consorcio',
              bloques: [
                {
                  clase: 'nota',
                  texto:
                    'Consignar uno o más de los requisitos siguientes, en caso así haya sido sustentado en la estrategia de contratación',
                },
                { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
                {
                  clase: 'parrafo',
                  texto:
                    'C.1 El número máximo de consorciados es de {{consorcio_maximo}}',
                  campos: [
                    {
                      clase: 'campo',
                      id: 'consorcio_maximo',
                      etiqueta: 'Número máximo de consorciados',
                      ayuda:
                        'Consignar el número máximo de integrantes del consorcio en función a la naturaleza de la prestación',
                      tipo: 'texto',
                      obligatorio: true,
                    },
                  ],
                },
                {
                  clase: 'parrafo',
                  texto:
                    'C.2 El porcentaje mínimo de participación de cada consorciado es de {{consorcio_participacion}}',
                  campos: [
                    {
                      clase: 'campo',
                      id: 'consorcio_participacion',
                      etiqueta: 'Participación mínima de cada consorciado',
                      ayuda:
                        'Consignar el porcentaje mínimo de participación de cada integrante del consorcio',
                      tipo: 'texto',
                      obligatorio: true,
                    },
                  ],
                },
                {
                  clase: 'parrafo',
                  texto:
                    'C.3 El porcentaje mínimo de participación en la ejecución del contrato, para el integrante del consorcio que acredite mayor experiencia, es de {{consorcio_participacion_lider}}',
                  campos: [
                    {
                      clase: 'campo',
                      id: 'consorcio_participacion_lider',
                      etiqueta: 'Participación mínima del consorciado con mayor experiencia',
                      ayuda:
                        'Consignar el porcentaje mínimo de participación en las obligaciones del integrante del consorcio que acredite la mayor experiencia',
                      tipo: 'texto',
                      obligatorio: true,
                    },
                  ],
                },
                { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
                {
                  clase: 'fijo',
                  texto: 'Se acredita con la promesa de consorcio.',
                  fundamento: 'Plantilla — participación en consorcio',
                },
              ],
            },
          ],
        },
      ],
    },

    seccionSolicitante(),
  ],
};
