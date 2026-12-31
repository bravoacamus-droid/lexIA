/**
 * Los puntos en que las salas del Tribunal se contradicen, y cómo se tratan.
 *
 * César, doc 30, pregunta 12 (22/12/2026): «ante casos similares y criterios
 * distintos de diferentes salas, lo que A-LexIA DEBE hacer es advertir ambas
 * posiciones a fin de que el usuario pueda determinar alguna (…) esto debe
 * aplicarse para todas las modalidades (generar, evaluar y consulta)». Y la
 * excepción: si un acuerdo de Sala Plena unificó el criterio, «ya no habría
 * necesidad de advertir las posiciones diferentes».
 *
 * `REGLA_DE_POSICIONES` es la regla general, para cualquier prompt.
 * `CRITERIOS` son los puntos que César ya resolvió, con sus resoluciones:
 * entran solo cuando el texto trata de ese punto. **Agrega aquí cada punto
 * nuevo que resuelva.** Sin dependencias del servidor.
 */

export const REGLA_DE_POSICIONES = `CRITERIOS DISTINTOS ENTRE SALAS. Si las fuentes resuelven casos similares en sentidos opuestos, advierte las DOS posiciones, cada una con su resolución y su fundamento, y deja que decida quien usa el documento; no elijas una en silencio ni por ser más reciente o más repetida. Si un acuerdo de Sala Plena unificó ese punto, aplica solo el acuerdo: es vinculante, y las resoluciones con otro criterio ya no se invocan.`;

export interface CriterioResuelto {
  id: string;
  /** De qué trata, para el título del aviso. */
  punto: string;
  /** Cuándo entra: contra el texto sin tildes y en minúsculas. */
  si: RegExp;
  /** El acuerdo de Sala Plena que lo unificó. Con él no hay dos posiciones. */
  unificado?: string;
  posiciones: Array<{
    sostiene: string;
    fuentes: string[];
    /** El pasaje en que la Sala decide, para llevarlo al chat y a la voz. */
    decide?: RegExp;
  }>;
  /** Qué se hace con ese punto. */
  regla: string;
  /**
   * Cuándo una pregunta del chat o de la voz trata del punto. Más estricto que
   * `si`: solo con esto se ponen delante las resoluciones de las dos posiciones
   * (`lib/ai/posiciones-del-tribunal.ts`).
   */
  enPregunta?: RegExp;
}

export const CRITERIOS: CriterioResuelto[] = [
  {
    id: 'licencia_infraestructura',
    punto: 'La licencia de funcionamiento como prueba de disponibilidad de la infraestructura estratégica',
    si: /licencia (?:municipal )?de funcionamiento|infraestructura estrategica/,
    posiciones: [
      {
        sostiene:
          'Sí acredita la disponibilidad: emitida a nombre del postor, para el mismo establecimiento y giro, demuestra acceso, control y disponibilidad sobre el inmueble, si las Bases admiten «otro documento que acredite la disponibilidad».',
        fuentes: ['Resolución N° 351-2026-TCP-S3'],
      },
      {
        sostiene:
          'No la acredita por sí sola: solo prueba la habilitación municipal para operar, no la propiedad, la posesión ni el alquiler a favor del postor o del consorcio.',
        fuentes: ['Resolución N° 8701-2026-TCP-S1', 'Resolución N° 9711-2026-TCP-S3', 'Pronunciamiento N° 317-2024/OSCE-DGR', 'Pronunciamiento N° 424-2024/OSCE-DGR'],
      },
    ],
    regla: 'Expón las dos posiciones y deja la decisión al comité: ni «cumple» ni «no cumple» de plano por la sola licencia.',
  },
  {
    id: 'monto_contratado',
    punto: 'La constancia que solo consigna el monto contratado',
    si: /monto (?:contractual|contratado|del contrato|adjudicado)|constancia de (?:prestacion|cumplimiento)|experiencia del postor/,
    posiciones: [
      {
        sostiene:
          'El monto contratado no acredita la experiencia: lo que se computa es el monto ejecutado, facturado o pagado, y el documento tiene que decirlo.',
        fuentes: ['Resolución N° 3723-2026-TCP-S4'],
      },
    ],
    regla:
      'Aplica ese criterio. Si entre las fuentes hay otra resolución que acepta el monto contractual en un caso similar, advierte las dos posiciones.',
  },
  {
    id: 'declaracion_de_reorganizacion',
    punto: 'La declaración jurada del numeral 72.3 que falta cuando la experiencia viene de otra empresa',
    si: /reorganizacion societaria|72\.3|escision|fusion por absorcion|transformacion societaria/,
    posiciones: [
      {
        sostiene:
          'En una fusión, en la que otra empresa transfiere su experiencia, la omisión total no se subsana: la emite el propio postor, y los numerales 78.1 y 78.2 del Reglamento no contemplan ese supuesto. A una escisión se aplica por similitud.',
        fuentes: ['Resolución N° 9097-2026-TCP-S3', 'Resolución N° 651-2019-TCE-S1'],
      },
      {
        sostiene: 'En una transformación la declaración no se exige: la persona jurídica es la misma (artículo 333 de la Ley General de Sociedades) y nadie transfiere experiencia.',
        fuentes: ['Resolución N° 8710-2026-TCP-S3'],
      },
      {
        sostiene: 'En una transformación sí se exige, pero la omisión es formal y se subsana.',
        fuentes: ['Resolución N° 4678-2026-TCP-S4'],
      },
    ],
    regla:
      'Si hubo fusión o escisión y las Bases piden la declaración, su omisión total no se subsana: esa experiencia no se cuenta y se ve si las demás alcanzan. Si solo cambió la denominación o razón social y no nació otra persona jurídica, no se exige: basta el asiento registral que lo muestra, con el mismo RUC (Resolución N° 3396-2024-TCE-S6 y Opinión N° 173-2019/DTN). En una transformación con la misma persona jurídica, prioriza que no se exige y expón el criterio de la subsanación; nunca descalifiques por esa omisión. Una declaración que no hacía falta no cambia nada (Resolución N° 9047-2026-TCP-S1). Si está sin firma o con un error material, se subsana.',
  },
  {
    id: 'estructura_de_costos',
    punto: 'La estructura de costos de la oferta que no cuadra',
    si: /estructura de costos|desagregado de (?:los )?(?:costos|precios)/,
    posiciones: [
      {
        sostiene:
          'Lleva al rechazo de la oferta y no se subsana, aunque la diferencia sea de céntimos y sea cual sea la modalidad de pago: un costo consignado como cero o una suma que no cuadra dejan sin sustento el monto, y no se admite que fuera un redondeo de presentación.',
        fuentes: ['Resolución N° 10091-2026-TCP-S5'],
      },
      {
        sostiene: 'No lleva al rechazo por sí sola: hay que ver si el error cambia el monto ofertado o muestra que no alcanza para cumplir el contrato. El caso era a suma alzada.',
        fuentes: ['Resolución N° 8446-2026-TCP-S1'],
      },
    ],
    // César priorizaba la primera (29/12/2026); el 30/12/2026 pidió mostrar las dos y que decida el comité.
    regla: 'Expón las dos posiciones, sin decir que una prevalece: decide quien evalúa y lo motiva. Un error de céntimos ahí no es una incidencia menor, porque una de las dos lleva al rechazo.',
  },
  {
    id: 'letras_y_precios_unitarios',
    punto: 'El monto en letras que no coincide con los precios unitarios',
    si: /precios? unitarios?/,
    posiciones: [
      {
        sostiene:
          'La prevalencia de las letras solo resuelve cómo se escribió un mismo monto. Si aplicarla deja un total que no sale de los precios unitarios, la oferta es incongruente y no se subsana, porque los precios unitarios no se tocan (numeral 78.3 del artículo 78 del Reglamento).',
        fuentes: ['Resolución N° 9409-2026-TCP-S1', 'Resolución N° 9810-2026-TCP-S2', 'Resolución N° 4146-2026-TCP-S2'],
      },
      {
        sostiene: 'Vale el monto en letras aunque los números coincidan con la suma y en las letras solo faltara la palabra «mil».',
        fuentes: ['Resolución N° 4623-2026-TCP-S6'],
      },
    ],
    regla: 'Expón las dos posiciones. El especialista prioriza la primera a precios unitarios, salvo que en las letras solo falte la palabra «mil»: ahí muestra las dos sin preferir ninguna y decide el comité. Si lo escrito en letras no es un número posible, no hay dos montos: es un error material y vale el que confirman las cantidades por sus precios (Resolución N° 6589-2026-TCP-S3).',
  },
  {
    // César, 30/12/2026: «se debe considerar las dos posiciones en todas las
    // funcionalidades de A-LexIA». Reemplaza su respuesta del 11/12/2026 (no
    // acredita ni se subsana). De las que citó, la 9547 y la 4104 dicen lo que
    // les atribuye; la 9730 trata de una constancia que nombra a dos emisores, y
    // la 7314-2026, la 323-2025 y la 7675-2025 son sancionadoras y no
    // deciden si se subsana: la segunda posición va con las que sí lo resuelven.
    id: 'copia_ilegible',
    punto: 'La copia ilegible de una conformidad, constancia, certificado o comprobante de la oferta',
    si: /ilegib|\b(?:no|poco) (?:es|son|resultan?|sea|sean) legibles?|copias? borros|\bno se (?:puede |pueden |logra |alcanza a )?leen?r?\b/,
    enPregunta: /ilegib|\blegib|borros/,
    posiciones: [
      {
        sostiene:
          'Se subsana. Si lo que no se lee es la firma o el nombre de quien suscribe, y sí se entienden la persona, el objeto, el monto y las fechas, el defecto es formal: se pide el mismo documento en una copia legible, sin cambiar su contenido. La Sala distingue el dato que está en el original y no se lee en la copia del dato que nunca se consignó.',
        fuentes: ['Resolución N° 9547-2026-TCP-S2', 'Resolución N° 4104-2026-TCP-S1'],
        decide: /dicho error formal resulta subsanable|deficiencia advertida tiene car[áa]cter formal/i,
      },
      {
        sostiene:
          'No se subsana. El postor responde por la legibilidad de su oferta: un documento que no permite saber quién lo suscribe, su monto o su fecha no es idóneo para acreditar la experiencia.',
        fuentes: ['Resolución N° 5037-2025-TCP-S6', 'Resolución N° 7299-2025-TCP-S6', 'Resolución N° 8070-2026-TCP-S3', 'Resolución N° 758-2025-TCE-S6'],
        decide: /debido a la ilegibilidad (?:que contiene|de los datos)|no resulta subsanable de modo alguno|falta de legibilidad de los reportes/i,
      },
    ],
    regla:
      'Expón las dos posiciones, di qué dato no se lee y deja la decisión al comité: ni «subsanable» ni «no cumple» de plano. Si sin ese documento ya se cumple lo exigido, dilo: no hay nada que decidir. No son este punto: el documento sin firma o sin el dato; la constancia que nombra a dos emisores distintos, que no se subsana (Resolución N° 9730-2026-TCP-S2); ni los precios o el presupuesto ilegibles de la oferta económica, que tampoco (Resoluciones N° 8418-2025-TCP-S2 y N° 6109-2025-TCP-S6).',
  },
  {
    id: 'iso_37001',
    punto: 'El certificado ISO 37001 en su versión 2016 cuando las Bases piden la 2025',
    si: /iso\s*(?:\/iec)?\s*37001|gestion antisoborno/,
    unificado: 'Acuerdo de Sala Plena N° 005-2026/TCP',
    posiciones: [],
    regla:
      'Durante la transición (hasta el 28/02/2027) valen la versión 2016 y la 2025, si el certificado está vigente. Las resoluciones que se atenían a la literalidad de las Bases ya no se invocan.',
  },
  {
    id: 'hito_del_plazo',
    punto: 'El plazo ofertado que no dice desde cuándo se cuenta',
    si: /plazo de (?:entrega|ejecucion|prestacion)|plazo ofertado|dias calendario/,
    posiciones: [
      {
        sostiene:
          'Omitir el hito inicial no incumple lo exigido ni da lugar a la descalificación, si nada en el anexo contradice el que fijan las Bases.',
        fuentes: ['Resolución N° 3718-2026-TCP-S5'],
      },
    ],
    regla:
      'No descalifiques por esa omisión. La oferta es inválida, y no se subsana, si ofrece un rango de días, cambia el hito de inicio de las Bases o pasa del plazo máximo.',
  },
];

const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Los puntos ya resueltos que tratan estos textos. */
export function criteriosDe(texto: string, solo?: string[]): CriterioResuelto[] {
  const t = plano(texto);
  return CRITERIOS.filter((c) => (!solo || solo.includes(c.id)) && c.si.test(t));
}

/** Uno, redactado para una ficha, un acta o un aviso. */
export function criterioEnTexto(c: CriterioResuelto): string {
  if (c.unificado) return `${c.punto}: el ${c.unificado} unificó el criterio y es vinculante. ${c.regla}`;
  const p = c.posiciones.map((x, i) => `${c.posiciones.length > 1 ? `Posición ${i + 1}: ` : ''}${x.sostiene} (${x.fuentes.join('; ')})`).join(' ');
  return `${c.punto}. ${p}`;
}

/** La regla y los puntos que tocan, para un prompt. */
export function bloqueDeCriterios(texto: string, solo?: string[]): string {
  const c = criteriosDe(texto, solo);
  return [REGLA_DE_POSICIONES, ...(c.length ? ['Puntos ya revisados por el especialista, que mandan sobre lo que recuerdes:', ...c.map((x) => `· ${criterioEnTexto(x)}${x.unificado ? '' : ` ${x.regla}`}`)] : [])].join('\n');
}
