/**
 * Lo que comparten los dos formatos con operación y mantenimiento: el cuadro
 * de niveles de servicio, el contrato estandarizado y la capacidad económica
 * que piden las bases con precalificación (B24, B25 y B28 de la v5 de César).
 */
import type { Bloque, Seccion } from '../plantilla-tipos';

export const cuadroDeNiveles = (): Bloque[] => [
  {
    clase: 'nota',
    texto:
      'La Entidad define a detalle los niveles de servicio y los indicadores de desempeño. Su incumplimiento da lugar a las penalidades previstas en este requerimiento: cada penalidad debe corresponder a un indicador de este cuadro.',
  },
  {
    clase: 'tabla',
    id: 'niveles_servicio',
    etiqueta: 'Niveles de servicio e indicadores',
    instruccion: 'Por cada activo o servicio, señalar el nivel exigido, el indicador con su unidad, y cómo y cada cuánto se mide',
    metodo:
      ' Usa solo los niveles y cifras que consten en lo que se te ha dado. Una disponibilidad, un tiempo de atención o una temperatura que no conste va como [Pendiente: …]: no la propongas. Todo indicador necesita unidad, fuente del registro y periodicidad.',
    columnas: ['Activo o servicio', 'Nivel exigido', 'Indicador y unidad', 'Cómo y cada cuánto se mide'],
    minimo: 1,
  },
];

/** `modelo` es cómo se elige el tipo de contrato; `extra`, lo propio de cada formato. */
export const contratoEstandarizado = (modelo: Bloque[], extra: Bloque[] = []): Seccion => ({
  id: 'contrato_estandarizado',
  titulo: 'Contrato estandarizado',
  condicion: 'usa_contrato_estandarizado',
  bloques: [
    {
      clase: 'nota',
      texto:
        'Solo si la estrategia de contratación determinó un contrato estandarizado de ingeniería y construcción de uso internacional. Ninguna disposición de este requerimiento debe contradecirlo: revisar en especial adelantos, subcontratación, reajustes, penalidades, plazos y controversias.',
    },
    ...modelo,
    {
      clase: 'redactado',
      id: 'sustento_contrato_estandarizado',
      etiqueta: 'Por qué se utiliza ese contrato',
      instruccion:
        'Indicar por qué se elige ese modelo, según la complejidad, el agrupamiento de prestaciones, la asignación de riesgos, el seguimiento, la solución de controversias y el cierre del contrato (artículo 219 del Reglamento)',
      metodo: ' Usa solo lo que se te ha dado. No describas cláusulas del modelo que no consten: lo que falte va como [Pendiente: …].',
      extension: 'parrafo',
    },
    {
      clase: 'fijo',
      texto:
        'De conformidad con el numeral 218.2 del artículo 218 del Reglamento, el contrato estandarizado se rige por el contenido del contrato suscrito, la Ley en lo que corresponda y el Capítulo IV del Título V del Reglamento; asimismo, le aplica el Código Civil supletoriamente. El idioma del contrato estandarizado es el español, el que también aplica en caso de controversias.',
      fundamento: 'Reglamento, art. 218.2',
    },
    ...extra,
    {
      clase: 'redactado',
      id: 'normas_tecnicas_contrato',
      etiqueta: 'Normas técnicas aplicables',
      instruccion: 'Listar las normas técnicas peruanas, nacionales o sectoriales, aplicables al contrato estandarizado',
      extension: 'lista',
    },
    {
      clase: 'tabla',
      id: 'adecuaciones_contrato',
      etiqueta: 'Adecuaciones al contrato estandarizado',
      instruccion:
        'Señalar la cláusula que se adecúa o se incorpora por cada exigencia de la normativa. Adecuarlo es excepcional: solo para aclarar conceptos o precisar aspectos técnicos (artículos 217 y 221 del Reglamento)',
      columnas: ['Exigencia de la normativa', 'Cláusula que se adecúa o se incorpora'],
      filasIniciales: [
        ['Garantías', ''],
        ['Solución de controversias', ''],
        ['Límites de las modificaciones del contrato', ''],
      ],
      minimo: 1,
    },
  ],
});

const auditados = (anexo: string): Bloque[] => [
  { clase: 'titulo', texto: 'Acreditación:', nivel: 3 },
  {
    clase: 'fijo',
    texto: `Presentación de los estados financieros auditados anuales y del Anexo N° ${anexo}. Para que se consideren auditados, deben haber sido revisados y firmados por una firma auditora o un auditor certificado independiente. En caso de consorcios, cada integrante presenta individualmente sus estados financieros. Si la información difiere de la del anexo, prevalece la de los estados financieros auditados.`,
  },
];

export const volumenDeVentas = (anexo: string): Seccion => ({
  id: 'capacidad_economica',
  titulo: 'Capacidad económica: volumen de ventas',
  numeralLiteral: true,
  condicion: 'exige_capacidad_economica',
  bloques: [
    {
      clase: 'nota',
      texto:
        'Es requisito obligatorio en las bases con precalificación. El umbral se sustenta en la estrategia de contratación, con un análisis que permita identificar a los proveedores con capacidad para asumir el contrato.',
    },
    { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
    {
      clase: 'parrafo',
      texto:
        'El postor debe acreditar que la sumatoria de los volúmenes de ventas de los dos últimos ejercicios fiscales concluidos, reflejadas en sus estados financieros auditados, asciende a un monto igual o mayor a {{volumen_ventas}}.',
      campos: [
        {
          clase: 'campo',
          id: 'volumen_ventas',
          etiqueta: 'Volumen de ventas mínimo',
          ayuda: 'Consignar el monto, que no puede ser menor a una vez la cuantía de la contratación o del ítem',
          tipo: 'moneda',
          obligatorio: true,
        },
      ],
    },
    {
      clase: 'fijo',
      texto:
        'En caso de consorcios, se suman los volúmenes de ventas anuales de los dos últimos ejercicios fiscales concluidos de cada uno de sus integrantes. Además, cada integrante debe acreditar, en cualquiera de dichos ejercicios, un volumen de ventas anual igual o mayor a su porcentaje de participación en el consorcio multiplicado por el volumen de ventas mínimo requerido y dividido entre dos.',
    },
    ...auditados(anexo),
  ],
});

export const ratioDeLiquidez = (anexo: string): Seccion => ({
  id: 'ratio_liquidez',
  titulo: 'Ratio de liquidez corriente',
  numeralLiteral: true,
  condicion: 'exige_ratio_liquidez',
  bloques: [
    { clase: 'titulo', texto: 'Requisitos:', nivel: 3 },
    {
      clase: 'fijo',
      texto:
        'El postor debe acreditar una ratio de liquidez corriente igual o mayor a 1.5 (calculada como activos corrientes entre pasivos corrientes), considerando la información de los estados financieros auditados de los últimos dos ejercicios fiscales concluidos, con la finalidad de demostrar que cuenta con la capacidad suficiente para cumplir con sus obligaciones a corto plazo y salvaguardar la efectiva ejecución del contrato.',
    },
    ...auditados(anexo),
  ],
});
