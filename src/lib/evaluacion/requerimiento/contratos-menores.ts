/**
 * Las reglas propias de los contratos menores (≤ 8 UIT).
 *
 * POR QUÉ (respuesta 2 de César al doc 18, diciembre de 2026)
 *
 * «Los contratos menores se evalúan con reglas propias. La experiencia y
 * el personal se revisan según su necesidad y proporcionalidad. Si se
 * pactan penalidades, su suma tiene como tope el 10 % del monto del
 * contrato menor, conforme al numeral 229.2 del Reglamento modificado.»
 *
 * Comprobado en el texto consolidado (con el D.S. N° 001-2026-EF): el
 * capítulo de contratos menores son los artículos 226 a 229. De ahí sale
 * cada regla:
 *   · 227.1: el requerimiento sigue el artículo 46 de la Ley y la
 *     necesidad está en el CMN.
 *   · 227.5: cláusulas b), c) y d) del artículo 60 de la Ley; y la a) si
 *     hay pago anticipado.
 *   · 228.5: el inicio del plazo, si el requerimiento no lo dice.
 *   · 229.2: penalidades facultativas, con tope de 10 %.
 *   · 229.3: las causales de resolución van en el requerimiento.
 *   · 229.4: conformidad por el artículo 144 y pago por el 67 de la Ley.
 *   · 229.5: la nulidad remite al 71.1 de la Ley, que es la del CONTRATO
 *     ya perfeccionado. El artículo 70 es de los procedimientos de
 *     selección. Por eso en la etapa del requerimiento de un contrato
 *     menor no se muestra «posible vicio de nulidad». Confirmado por
 *     César el 01/12/2026: lo que corresponde es ajustar el requerimiento
 *     (227.2, antes de solicitar cotizaciones). También citó el 44.7, que
 *     es el equivalente en los procedimientos de selección. Ninguno de los
 *     dos dice «devolver»: la DEC propone mejoras o modifica el
 *     requerimiento con la no objeción del área usuaria. César estuvo
 *     de acuerdo con citarlos así (01/12/2026).
 *   · 81.3 de la Ley y 330.1 del Reglamento: las controversias se
 *     resuelven por conciliación.
 *
 * Y de su documento del 01/12/2026: cada requisito de experiencia o
 * personal se justifica por un riesgo, con el mínimo indispensable; no se
 * trasladan montos, periodos, perfiles ni anexos de licitaciones y
 * concursos; se distingue lo que cuesta cada penalidad del tope de la suma;
 * el RNP tiene una excepción hasta 1 UIT (artículo 24, literal c); y las
 * reglas internas de la entidad se evalúan por el 226.1.
 *
 * Aquí no se usan las bases estándar, la estrategia de contratación ni los
 * topes y periodos de experiencia. Los controles que no están en esta
 * lista se revisan igual en los dos regímenes. La excepción es el periodo y
 * la forma de acreditar la experiencia, que el formato para ≤ 8 UIT trae
 * iguales a los de las bases estándar (14/12/2026).
 */
import type { Regimen } from './comprobaciones';
import type { ControlDelIndice } from './indice-maestro';

const NECESIDAD =
  'Lo exigido es necesario para ejecutar la prestación y proporcional a su alcance, complejidad y monto: responde a un riesgo concreto, pide el mínimo indispensable y una acreditación sencilla. Una exigencia restrictiva sin sustento se observa; di qué riesgo tendría que justificarla.';
const SIN_BASES = 'No se trasladan montos, periodos, perfiles, formas de acreditación ni anexos de licitaciones y concursos.';
// César, 14/12/2026 (doc 24, adicional): se observó el propio formato y se
// propuso «3 años» sin norma que lo diga. El detalle, en `criterios-validos.ts`.
const COMO_EL_FORMATO =
  'No se observan el periodo ni la forma de acreditar del formato para contratos de hasta 8 UIT: 10 años en bienes y 15 en servicios, «anteriores a la fecha de la presentación de ofertas»; contratos u órdenes con su conformidad, o comprobantes de pago cancelados; y, con privados, solo los comprobantes cancelados. Se observa pedir más que eso.';
const COMO_CONDICION = 'Es una condición del requerimiento, no un requisito de calificación.';

/** Lo que se revisa en un contrato menor, en lugar de lo del índice. */
export const REVISAR_EN_MENORES: Record<string, string[]> = {
  '1.1.3': ['La necesidad está incluida en el CMN vigente y sus modificatorias (227.1). El requerimiento no tiene que demostrarlo: se comprueba con el CMN.'],
  '1.2.3': [
    'Puede estar con otro título («objeto de la contratación», «objeto del servicio»): si ahí se entiende qué se busca y para qué, no es una omisión. No tener objetivos específicos por separado tampoco lo es.',
    'Dice qué se busca obtener, para qué y con qué resultado, y guarda relación con la finalidad pública y la denominación.',
    'No incorpora características que direccionen la contratación a un proveedor.',
  ],
  '2.1.1': [
    'Se entiende qué se contrata: cantidad, unidad, lugar y resultado de cada prestación, según corresponda.',
    'Si se agrupan prestaciones, están vinculadas y no se restringe la competencia.',
    'Un posible fraccionamiento se advierte con los hechos que lo indican, sin afirmarlo.',
  ],
  '2.2.1': [
    'Las características son claras, objetivas y preferentemente de desempeño y funcionalidad (46.4 de la Ley).',
    'No direccionan la contratación a una marca, fabricante o proveedor, ni coinciden en conjunto con las de un solo producto (46.3 de la Ley). Una compatibilización aprobada se comprueba con su documento.',
    'Las certificaciones, homologaciones y normas técnicas que se piden son pertinentes y proporcionales. Si el bien o servicio tiene ficha de homologación o ficha técnica, el requerimiento recoge sus características (227.3).',
  ],
  '2.2.3': ['De cada indicador se sabe qué se mide, cuál es el umbral y cómo se verifica. Los valores son necesarios y no excluyen soluciones aptas.'],
  '2.2.5': [
    'Cada registro, certificado o licencia del producto o de la actividad regulada tiene una norma que lo exige, guarda relación con el objeto y se pide a quien está obligado. La licencia de funcionamiento no se revisa aquí, sino en 6.1.1.',
  ],
  '2.2.7': [
    'Operación: los parámetros, el ambiente y las pruebas son medibles y tienen sentido para el objeto.',
    'Mantenimiento: dice si es preventivo o correctivo, su alcance, frecuencia, plazos de atención y repuestos incluidos.',
    'Garantía comercial: cobertura, inicio, duración y plazos de atención y reposición, proporcionales al contrato; no se confunde con la vida útil ni con el vencimiento del bien.',
    'Repuestos y servicios: qué piezas, por cuánto tiempo y en qué plazo, de corresponder.',
  ],
  '2.2.9': ['Solo se justifica si es necesario y proporcional para un contrato menor; si se pide, se entiende qué se entrega y cómo se acepta.'],
  '2.2.12': [
    'Ensayos y muestras: son necesarios y proporcionales; dicen qué se comprueba, con qué método objetivo, quién lo hace y quién asume el costo.',
    'Visitas: son facultativas y no se exige una constancia para cotizar; todos acceden a la misma información.',
  ],
  '3.1.1': ['Si se indica una modalidad de pago, es clara y coherente con el alcance, las cantidades y la forma de pago. No es exigible que la indique.'],
  '3.2.1': ['Si se indica un sistema de entrega, es coherente con la prestación y no agrega condiciones innecesarias. No es exigible que lo indique.'],
  '3.3.1': [
    'Si fija el plazo, se entienden su duración y unidad, es razonable y no se contradice con el resto del documento.',
    'Si no dice cuándo inicia, NO se observa: corre desde el día siguiente de notificada la orden o de suscrito el contrato (228.5).',
  ],
  '3.3.2': ['Las cantidades e hitos parciales cuadran con el total, el plazo y los pagos; no se piden cronogramas innecesarios para cotizar.'],
  '3.4.1': [
    'El lugar, los horarios y los accesos permiten cotizar.',
    'Exigir taller, local, almacén o una distancia es necesario para la prestación, proporcional y no restringe la competencia sin motivo.',
  ],
  '3.6.1': [
    'El pago anticipado es excepcional: solo si es condición de mercado (67.2 de la Ley) y con una garantía por el mismo monto, otorgada antes de pagar (145.2).',
    'Si prevé un pago anticipado, incluye la cláusula de garantías (227.5). No preverlo no es una observación.',
    'No se aplican los porcentajes de adelantos de los procedimientos de selección. Si prevé un adelanto distinto del pago anticipado, es «no verificable»: hace falta su sustento normativo.',
  ],
  '3.7.1': [
    'Las penalidades son facultativas (229.2): que no haya penalidad por mora NO se observa.',
    'Si la pacta, se entienden el supuesto y la forma de cálculo. Si remite al artículo 120 del Reglamento, la fórmula que transcribe coincide con él: (0.10 × monto) / (F × plazo), con F de 0.40 en bienes y servicios. Usar otra fórmula clara y proporcional no es por sí solo un problema.',
    'La suma de la mora y de las otras penalidades no excede el 10 % del monto del contrato menor (229.2). Es un solo tope: no lo confundas con la base de cálculo de cada penalidad.',
  ],
  '3.7.2': [
    'Son facultativas (229.2): no tenerlas NO se observa. Sí es un problema anunciarlas sin desarrollarlas.',
    'Si las pacta, cada una tiene un supuesto objetivo, forma de cálculo y verificación, es proporcional a la falta y no castiga lo mismo que la mora u otra penalidad.',
    'Un porcentaje de la UIT es una base de cálculo válida y objetiva: no se observa que no se calcule sobre el monto del contrato.',
    'Sumadas con la mora, no exceden el 10 % del monto del contrato menor (229.2). Es un solo tope, distinto de la base de cálculo de cada penalidad.',
    'Si prevé descargos, dice cómo y en qué plazo se notifican y se evalúan. Su ausencia no es por sí sola un problema.',
  ],
  '3.8': ['Si prevé un reajuste, se entienden la fórmula, el índice y cuándo se aplica. No preverlo no es una observación.'],
  '3.9.1': ['Si las prevé, son voluntarias, claras y proporcionales a un contrato menor. No preverlas no es una observación.'],
  '3.9.2': ['Si lo prevé, se entiende cómo se calcula y es proporcional a un contrato menor. No preverlo no es una observación.'],
  '3.10.1': [
    'Las controversias de los contratos menores se resuelven por conciliación (81.3 de la Ley y 330.1 del Reglamento). El arbitraje y la JPRD no aplican: pactarlos en su lugar se observa.',
    'No se exigen instituciones arbitrales ni centros de administración de JPRD.',
  ],
  '3.11.1': [
    'Plazo mínimo del numeral 69.2 de la Ley: en bienes y servicios, 1 año desde la conformidad (puede exceptuarse para bienes fungibles o perecibles); en obras, 7 años desde la conformidad de la recepción; en expedientes técnicos, 3 años después de la conformidad de obra.',
    'Un «plazo máximo de un (1) año» en bienes y servicios cumple el mínimo y NO se observa. Que el requerimiento no lo mencione tampoco se observa: rige la Ley.',
  ],
  '3.11.2': ['Si regula la liquidación, los plazos, responsables y el trámite de observaciones son claros y no se contradicen.'],
  '3.11.3': [
    'Incluye la cláusula anticorrupción y antisoborno y la de resolución por incumplimiento (227.5), con las causales de resolución (229.3). No importa el título ni que estén en una sola cláusula.',
    'Para resolver por incumplimiento se otorga antes un plazo de subsanación, salvo que el incumplimiento no pueda revertirse (229.3).',
    'Lo que se diga de la subcontratación es claro y no impide sin motivo la participación.',
  ],
  '4.2.1': [
    'La conformidad se rige por el artículo 144 del Reglamento (229.4). Si el requerimiento la regula, respeta ese artículo: la otorga el área usuaria; máximo 7 días desde el día siguiente de recibido el entregable, o 20 si hay pruebas o es una consultoría (144.3); y el plazo para subsanar no excede el 30 % del plazo del entregable (144.4).',
    'Lo que no diga lo completa el artículo 144: no se observa. No depende de órganos ajenos ni de requisitos que no están en el requerimiento.',
  ],
  '4.3.1': [
    'El pago se rige por el artículo 67 de la Ley (229.4). Si el requerimiento lo regula, el plazo no excede 10 días hábiles desde la conformidad, prorrogable 5 con justificación (67.3), y no se excluyen los intereses legales (67.5).',
    'Lo que no diga lo completa la Ley: no se observa. Los trámites internos no retrasan el inicio del plazo.',
  ],
  '5.1.1': [
    'La DEC pide cotizaciones a proveedores con RNP y del rubro (228.2), y lo verifica ella: no hace falta pedir constancias de RNP ni fichas RUC. Para contrataciones de hasta 1 UIT no se requiere RNP (literal c del artículo 24 del Reglamento): exigirlo ahí se observa. Si no se conoce el monto, es «no verificable».',
    'En locadores, las obligaciones no contradicen su autonomía (horario, subordinación).',
  ],
  '5.2.1': [NECESIDAD, 'No se exige autofinanciar la prestación ni marcas o recursos ajenos a la ejecución.'],
  '5.3.1': [COMO_CONDICION, NECESIDAD, 'Cada cargo se justifica por sus actividades. Las carreras que se admiten van por su nombre, todas las que cumplen la función: «afines» es un término abierto y se observa. La colegiatura se pide solo si la norma la exige para esa función.'],
  '5.3.2': [NECESIDAD, 'La dotación, los turnos y el perfil son razonables para las actividades de apoyo.'],
  '5.4': [NECESIDAD, 'Exigir propiedad, marca o una antigüedad máxima tiene un motivo vinculado con la prestación.'],
  '6.1.1': [
    'Solo se pide la habilitación que una norma exige para la actividad que se contrata, y a quien corresponde. Si se sabe qué norma la exige y el requerimiento no la incluye, falta un contenido exigible; si no se sabe, es «no verificable».',
    'Una licencia de funcionamiento se pide solo si el local es necesario para la prestación. No se piden documentos que la entidad puede verificar.',
  ],
  '6.1.2': [COMO_CONDICION, NECESIDAD, 'La experiencia que se pide guarda relación con el objeto y no excluye a proveedores capaces por su monto, cantidad o denominación.', COMO_EL_FORMATO, 'No se trasladan montos ni anexos de licitaciones y concursos.'],
  '6.2.1': [COMO_CONDICION, NECESIDAD, 'El título, grado o certificación responde a las funciones y nombra las carreras equivalentes que admite.', SIN_BASES],
  '6.2.2': [COMO_CONDICION, NECESIDAD, 'El tiempo de experiencia responde a las funciones, admite cargos equivalentes y no se limita sin motivo al sector público.', SIN_BASES],
  '6.2.3': [COMO_CONDICION, NECESIDAD, 'La materia y las horas responden a las funciones; no se exige que la dicte un fabricante o una sola institución sin un motivo.', SIN_BASES],
  '6.3.1': [NECESIDAD, 'El equipamiento es preciso y admite propiedad, posesión, alquiler o compromiso.', SIN_BASES],
  '6.3.2': [NECESIDAD, 'La infraestructura y su ubicación responden a la prestación y se admiten títulos distintos de la propiedad.', SIN_BASES],
  '6.3.3': ['Si regula la participación en consorcio, las condiciones son claras, necesarias, posibles de cumplir y no restringen la competencia sin motivo.'],
};

/** Documentos que no existen en un contrato menor. */
const PROPIO_DE_SELECCION = /estrategia de contrataci[óo]n|bases?\b|requisitos de calificaci[óo]n/i;

/** El control, con lo que se revisa y se comprueba en este régimen. */
export function controlSegunRegimen(c: ControlDelIndice, regimen: Regimen | null | undefined): ControlDelIndice {
  if (regimen !== 'menor_8uit') return c;
  const evidencia = (c.evidencia ?? []).filter((e) => !PROPIO_DE_SELECCION.test(e));
  return { ...c, revisar: REVISAR_EN_MENORES[c.id] ?? c.revisar, evidencia: evidencia.length ? evidencia : undefined };
}

/**
 * Respuesta de César del 01/12/2026. Un precedente sobre unas bases ya
 * integradas corrige esas bases: no prueba que el detalle tuviera que
 * estar en el requerimiento (Pronunciamiento N° 155-2026/OECE-DSAT).
 */
const conformidadYPago = (loCompleta: string) =>
  `- Conformidad y pago (plazos, trámite de observaciones, subsanación y documentos): lo que el requerimiento no diga o no detalle NO se observa; lo completa ${loCompleta}. Se observa solo lo que dice y contraviene la norma, se contradice o es ambiguo, y el título nombra ese problema, no lo que falta. Un precedente que corrige unas bases ya publicadas o integradas no demuestra que ese detalle tuviera que estar en el requerimiento. Lo que dice la norma, en bienes y servicios: la conformidad la da el área usuaria (numeral 144.1 del artículo 144 del REGLAMENTO) en máximo 7 días, o 20 si hay pruebas o es una consultoría (144.3), y el plazo para subsanar no excede el 30 % del plazo del entregable (144.4). El pago se hace en máximo 10 días HÁBILES, no calendario, desde la conformidad, prorrogables por 5 días hábiles con justificación (numeral 67.3 del artículo 67 de la LEY, no del Reglamento), y la demora genera intereses legales (67.5).`;

/** La etapa y el régimen, para los jueces, el auditor y el contraste de una observación. */
export function reglasDelRegimen(regimen: Regimen | null | undefined): string {
  if (regimen === 'menor_8uit') {
    return `RÉGIMEN Y ETAPA: CONTRATO MENOR (≤ 8 UIT), requerimiento antes de solicitar cotizaciones. Se evalúa con sus reglas propias (artículos 226 a 229 del Reglamento), no con las del procedimiento de selección.
- No aplica lo exclusivo del procedimiento de selección: estrategia de contratación, convocatoria, etapas de admisión y calificación, bases estándar, factores y puntajes, bonificaciones, integración de bases y buena pro. No lo exijas, no observes que falte y no traslades sus montos, perfiles ni anexos.
- Sí se revisan las condiciones técnicas, las fichas obligatorias, las habilitaciones sectoriales, el plazo, la conformidad, el pago y, si hay evidencia, los indicios de fraccionamiento.
- La experiencia y el personal son condiciones del requerimiento. Se revisan según su necesidad y proporcionalidad: qué riesgo justifica cada requisito, cuál es el mínimo indispensable y cómo se acredita. ${COMO_EL_FORMATO}
- Las reglas internas de la entidad para tramitar y comparar cotizaciones son válidas si respetan el numeral 226.1 del artículo 226 del Reglamento.
- Las penalidades son facultativas. Si se pactan, hay un solo tope: la mora y las otras penalidades, sumadas, no exceden el 10 % del monto del contrato menor (numeral 229.2 del artículo 229 del Reglamento). La base de cálculo de cada penalidad es otra cosa.
${conformidadYPago('el artículo 144 del Reglamento y el artículo 67 de la Ley (numeral 229.4 del artículo 229 del Reglamento)')}
- Las controversias se resuelven por conciliación; el arbitraje y la JPRD no aplican.
- Un precedente de un procedimiento de selección solo orienta, y solo si su criterio no depende de las bases, la calificación o la selección. Dilo en la aplicabilidad.
- "posible_nulidad" es siempre null: la del artículo 70 de la Ley es de los procedimientos de selección, y la del 71.1, del contrato ya perfeccionado. No menciones la nulidad en los textos. En esta etapa corresponde ajustar el requerimiento antes de solicitar cotizaciones (numeral 227.2 del artículo 227 del Reglamento).`;
  }
  return `RÉGIMEN Y ETAPA: ${
    regimen === 'seleccion' ? 'PROCEDIMIENTO DE SELECCIÓN' : 'no se indicó; revísalo como procedimiento de selección, salvo que el documento indique que es un contrato menor'
  }, requerimiento antes de la convocatoria. Lo que corresponde a otra parte de las bases, a la oferta, a la proforma o al contrato no es una omisión del requerimiento. Si lo regula, se revisa lo que dice.
${conformidadYPago('las bases y la proforma del contrato')}`;
}
