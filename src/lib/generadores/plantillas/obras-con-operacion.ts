/**
 * Plantilla: EJECUCIÓN DE OBRAS — DISEÑO, CONSTRUCCIÓN, OPERACIÓN Y MANTENIMIENTO.
 *
 * César, v5 (15/12/2026), ruta DCOM: usa el formato de diseño y construcción,
 * que «solo cubre una parte», y manda completarlo «con obligaciones de
 * operación, medición, disponibilidad, costos y transferencia del activo».
 *
 * De las tres bases de obras, solo la del contrato estandarizado (cuantía
 * desde S/ 79 000 000) recoge este sistema. De ahí salen la experiencia en
 * operación y mantenimiento, la capacidad económica, la certificación del
 * director del proyecto y los números de los anexos. Del Reglamento: el
 * período según la vida útil (158.1), el diseño de la operación antes de la
 * recepción (148.2) y la valorización (149).
 */
import type { PlantillaRequerimiento, Seccion } from '../plantilla-tipos';
import { ID_OBRA_CON_OPERACION } from '../operacion-y-mantenimiento';
import { bloque, conSusAnexos, ponerDespues, seccion } from './derivar';
import { PLANTILLA_OBRAS_DISENO_CONSTRUCCION } from './obras-diseno-construccion';
import { contratoEstandarizado, cuadroDeNiveles, ratioDeLiquidez, volumenDeVentas } from './operacion-comunes';

const OPERACION: Seccion = {
  id: 'operacion_mantenimiento',
  titulo: 'Operación y mantenimiento',
  bloques: [],
  subsecciones: [
    {
      id: 'periodo_operacion',
      titulo: 'Alcance y período',
      bloques: [
        {
          clase: 'parrafo',
          texto:
            'Concluida la obra, el contratista se encarga de su operación y mantenimiento durante {{periodo_operacion}}, contados desde {{inicio_operacion}}. El período se determina considerando la vida útil del activo.',
          campos: [
            { clase: 'campo', id: 'periodo_operacion', etiqueta: 'Período de operación y mantenimiento', ayuda: 'Consignar el período que determinó la Entidad, por ejemplo: cinco (5) años', tipo: 'texto', obligatorio: true },
            {
              clase: 'campo',
              id: 'inicio_operacion',
              etiqueta: 'Desde cuándo se cuenta',
              ayuda: 'Elegir el hito que da inicio a la operación',
              tipo: 'opciones',
              permiteOtro: true,
              opciones: [
                { valor: 'recepcion', texto: 'el día siguiente de la recepción total de la obra' },
                { valor: 'puesta_servicio', texto: 'el día siguiente de la puesta en servicio' },
              ],
              obligatorio: true,
            },
          ],
        },
        {
          clase: 'redactado',
          id: 'alcance_operacion',
          etiqueta: 'Qué comprende la operación y el mantenimiento',
          instruccion:
            'Describir qué opera y qué mantiene el contratista por activo o sistema, los horarios, el mantenimiento preventivo y el correctivo, los repuestos e insumos a su cargo, y lo que sigue a cargo de la Entidad',
          metodo:
            ' Separa la operación del mantenimiento. No repitas actividades de la construcción ni de la garantía por vicios ocultos: lo que el contratista repara por su cuenta no se le paga como mantenimiento.',
          extension: 'varios_parrafos',
        },
        {
          clase: 'fijo',
          texto:
            'El contratista elabora el diseño de la operación y mantenimiento y lo presenta antes de la recepción total de la obra, para su aprobación por la entidad contratante. Contiene como mínimo las actividades, la periodicidad, el cronograma y los costos de la operación y mantenimiento a efectos de alcanzar el nivel de servicio o estándar de calidad correspondiente.',
          fundamento: 'Reglamento, arts. 148.1 y 148.2',
        },
      ],
    },
    { id: 'niveles_servicio', titulo: 'Niveles de servicio e indicadores de desempeño', bloques: cuadroDeNiveles() },
    {
      id: 'devolucion_activo',
      titulo: 'Estado en que se devuelve el activo',
      bloques: [
        {
          clase: 'redactado',
          id: 'devolucion_activo',
          etiqueta: 'Entrega final del activo',
          instruccion:
            'Precisar en qué estado se devuelve el activo al terminar el período: condición y vida útil remanente, inspecciones y pruebas previas, inventario, repuestos, planos y manuales actualizados, y capacitación del personal de la Entidad',
          metodo: ' La vida útil remanente y los plazos que no consten van como [Pendiente: …].',
          extension: 'lista',
        },
      ],
    },
  ],
};

/** Los anexos de las bases con contrato estandarizado: experiencia, reorganización y personal clave. */
const ANEXOS = { '11': '6', '15': '7', '19': '11' };

function secciones(): Seccion[] {
  const ss = conSusAnexos(PLANTILLA_OBRAS_DISENO_CONSTRUCCION.secciones, ANEXOS);

  bloque(seccion(ss, 'descripcion_general'), 'redactado', 'descripcion_general').instruccion =
    'Describir de manera general la contratación, indicando su alcance, ubicación, componentes —diseño, construcción, y operación y mantenimiento— y las prestaciones que asumirá el contratista';
  ponerDespues(ss, 'metas_objetivos', structuredClone(OPERACION));

  seccion(ss, 'sistema_entrega').bloques = [
    {
      clase: 'fijo',
      texto: 'El contrato se rige por el Sistema de Entrega de Diseño, Construcción, Operación y Mantenimiento, de conformidad con el literal c) del numeral 158.1 del artículo 158 del Reglamento.',
      fundamento: 'Reglamento, art. 158.1',
    },
    {
      clase: 'fijo',
      texto:
        'Bajo este sistema, el contratista es responsable de la elaboración del expediente técnico, de la ejecución de la obra, así como de su operación y mantenimiento durante el período que la entidad contratante determina, considerando la vida útil del activo.',
    },
    {
      clase: 'nota',
      texto:
        'De las bases estándar de obras, solo las del contrato estandarizado (cuantía igual o mayor a S/ 79 000 000,00) recogen este sistema. Si la cuantía es menor o no se usará un contrato estandarizado, confirmar con la DEC qué bases corresponden.',
    },
  ];
  ponerDespues(
    ss,
    'sistema_entrega',
    contratoEstandarizado(
      [
        {
          clase: 'opcion',
          id: 'modelo_contrato_estandarizado',
          etiqueta: 'Modelo de contrato estandarizado',
          instruccion: 'Los que la Resolución Directoral N° 0011-2025-EF/54.01 admite para este sistema de entrega',
          opciones: [
            { valor: 'nec4_dboc', texto: 'Se utiliza el contrato estandarizado NEC4 Design, Build and Operations Contract (DBOC), reconocido por la Resolución Directoral N° 0011-2025-EF/54.01.' },
            { valor: 'fidic_dbo', texto: 'Se utiliza el contrato estandarizado FIDIC DBO Contract, primera edición (2008, Gold Book), reconocido por la Resolución Directoral N° 0011-2025-EF/54.01.' },
          ],
        },
      ],
      [
        {
          clase: 'fijo',
          texto: 'Para participar en el procedimiento de selección se requiere inscripción en el Registro Nacional de Proveedores como ejecutor de obra, consultor de obra y proveedor de servicios.',
          fundamento: 'Reglamento, art. 218.6',
        },
      ],
    ),
  );

  bloque(seccion(ss, 'plazo_total'), 'tabla', 'plazo_ejecucion').instruccion =
    'Detallar por separado los días calendario de la elaboración del expediente técnico, de la ejecución de la obra (edificación o infraestructura, mobiliario, equipamiento, plan de contingencia), de la puesta en servicio, y de la operación y mantenimiento';
  ponerDespues(ss, 'entregables_obra', {
    id: 'entregables_operacion',
    titulo: 'Entregables del componente operación y mantenimiento',
    bloques: [
      {
        clase: 'tabla',
        id: 'entregables_operacion',
        etiqueta: 'Entregables de la operación y mantenimiento',
        instruccion: 'Señalar el diseño de la operación y mantenimiento, los informes de cada periodo, el informe final y los demás documentos, con su plazo y contenido mínimo',
        columnas: ['N°', 'Entregable', 'Plazo', 'Contenido'],
        minimo: 1,
      },
    ],
  });

  seccion(ss, 'liquidacion').bloques.push({
    clase: 'fijo',
    texto:
      'Componente Operación y Mantenimiento: al concluir todas las actividades y luego del pago de la última valorización, en el plazo máximo de treinta días calendario, el contratista solicita la conformidad del servicio y la acompaña con un informe final que consta del cierre técnico financiero.',
    fundamento: 'Reglamento, art. 149.3',
  });
  bloque(seccion(ss, 'conformidad_organo'), 'redactado', 'conformidad_detalle').instruccion =
    'Precisar cómo se verifica el cumplimiento de cada componente: para el diseño, la revisión y aprobación del expediente técnico; para la obra, la aprobación de valorizaciones, inspecciones, pruebas y recepción; para la operación y mantenimiento, la medición de los niveles de servicio de cada periodo';
  const pago = seccion(ss, 'forma_pago');
  bloque(pago, 'redactado', 'forma_pago').instruccion =
    'Precisar el periodo de valorización, la forma de cálculo, el contenido mínimo de las valorizaciones y el plazo para el pago del saldo de la liquidación, distinguiendo el componente diseño, el componente obra y el componente operación y mantenimiento';
  pago.bloques.push({
    clase: 'fijo',
    texto:
      'En la operación y mantenimiento, al finalizar cada mes el contratista notifica su valorización a la entidad contratante en un plazo máximo de cinco días, salvo que se establezca un periodo de valorización distinto, y solicita la conformidad de las prestaciones por los avances realizados.',
    fundamento: 'Reglamento, art. 149.1',
  });

  seccion(ss, 'personal_clave').bloques.unshift({
    clase: 'nota',
    texto:
      'Debe considerarse personal clave por cada componente. Como mínimo, el jefe de elaboración del expediente técnico y el residente de obra, con los requisitos de los artículos 172 y 177 del Reglamento, además del responsable de la operación y mantenimiento.',
  });

  const exp = seccion(ss, 'experiencia_postor');
  const iDiseno = exp.bloques.findIndex((b) => b.clase === 'parrafo' && b.campos.some((c) => c.id === 'experiencia_monto_diseno'));
  if (iDiseno < 0) throw new Error('obras-con-operacion: falta la experiencia en diseño');
  exp.bloques.splice(iDiseno + 1, 0, {
    clase: 'parrafo',
    texto:
      'Asimismo, para el componente de operación y mantenimiento debe acreditar un monto facturado acumulado equivalente a {{experiencia_monto_operacion}}, en la ejecución de servicios iguales o similares a dicho componente, durante los veinticinco años anteriores a la fecha de la presentación de ofertas, que se computan desde la conformidad de la prestación. Se consideran servicios similares a los siguientes: {{servicios_similares}}',
    campos: [
      {
        clase: 'campo',
        id: 'experiencia_monto_operacion',
        etiqueta: 'Experiencia exigida en operación y mantenimiento',
        ayuda: 'Consignar el monto en números y letras, que no puede ser mayor a una vez la cuantía del componente de operación y mantenimiento',
        tipo: 'moneda',
        obligatorio: true,
      },
      { clase: 'campo', id: 'servicios_similares', etiqueta: 'Servicios similares de operación y mantenimiento', ayuda: 'Consignar los servicios similares al componente de operación y mantenimiento', tipo: 'texto_largo', obligatorio: true },
    ],
  });

  (seccion(ss, 'capacidad_tecnica').subsecciones ??= []).push({
    id: 'certificacion_director',
    titulo: 'Certificación del director del proyecto',
    condicion: 'usa_contrato_estandarizado',
    bloques: [
      { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
      { clase: 'fijo', texto: 'El Director del Proyecto debe acreditar que cuenta con certificación oficial vigente en el contrato estandarizado elegido.' },
      { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
      { clase: 'fijo', texto: 'El postor debe presentar copia del certificado oficial.' },
    ],
  });
  ponerDespues(ss, 'capacidad_tecnica', volumenDeVentas('12'));
  ponerDespues(ss, 'consorcio', ratioDeLiquidez('13'));
  return ss;
}

export const PLANTILLA_OBRAS_CON_OPERACION: PlantillaRequerimiento = {
  ...PLANTILLA_OBRAS_DISENO_CONSTRUCCION,
  id: ID_OBRA_CON_OPERACION,
  subtitulo: 'EJECUCIÓN DE OBRAS CON SISTEMA DE ENTREGA DE DISEÑO, CONSTRUCCIÓN, OPERACIÓN Y MANTENIMIENTO',
  origen: `${PLANTILLA_OBRAS_DISENO_CONSTRUCCION.origen} (completado con la operación según César, 15/12/2026)`,
  secciones: secciones(),
};
