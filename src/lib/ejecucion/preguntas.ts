/**
 * «Una pregunta decisiva a la vez» (sección 8).
 *
 * Una pregunta solo se hace si su respuesta puede cambiar la figura, la
 * procedencia, el documento, la competencia o el análisis. Y nunca se
 * pregunta lo que ya dicen los documentos (sección 10): cada pregunta
 * sabe cuándo está resuelta sin preguntar.
 *
 * El orden es el de César para la ampliación de plazo: primero el tipo
 * de contrato —cambia todo—, después quién originó el pedido, después
 * el hecho y después si hay un documento que lo acredite.
 */
import type { Actuacion, Perfil, TipoContratacion } from './catalogo';
import { esDisenoYConstruccion } from './calculos';
import type { Ficha, PreguntaDecisiva } from './tipos';

export interface EstadoParaPreguntar {
  actuacion: Actuacion;
  perfil: Perfil;
  tipo: TipoContratacion | null;
  regimen: 'ley_32069' | 'ley_30225' | 'por_determinar';
  ficha: Ficha;
  respuestas: Record<string, string>;
  /** Clases de documento presentes en el expediente (cargados). */
  clases: Set<string>;
  /** El modelo identificó el hecho que origina el caso. */
  hechoIdentificado: boolean;
  /** Hay un documento que acredita ese hecho. */
  hechoAcreditado: boolean;
  /** Montos que la lectura encontró, por concepto. */
  montos: Array<{ concepto: string; monto: number }>;
  hayFechaSolicitud: boolean;
}

interface Regla extends PreguntaDecisiva {
  para?: Actuacion[];
  /** Ya se sabe: no se pregunta. */
  resuelta: (e: EstadoParaPreguntar) => boolean;
}

const respondida = (e: EstadoParaPreguntar, id: string) => (e.respuestas[id] ?? '').trim().length > 0;
/** Solo se calculan otras penalidades: las preguntas de la mora sobran. */
const soloOtras = (e: EstadoParaPreguntar) => /^\s*otras/i.test(e.respuestas.tipo_penalidad ?? '');

/** Obra con diseño y construcción: los porcentajes van por componente. */
const conDiseno = (e: EstadoParaPreguntar) => esDisenoYConstruccion(e.tipo, e.ficha.sistema_entrega?.valor ?? e.respuestas.sistema_entrega ?? null);

const REGLAS: Regla[] = [
  {
    id: 'tipo_contratacion',
    campo: 'tipo_contratacion',
    texto: '¿El contrato corresponde a bienes, servicios, consultoría de obras o ejecución de obras?',
    porQue: 'La respuesta modifica todo el análisis: requisitos, plazos, límites y órgano competente son distintos.',
    cambia: ['figura', 'procedencia', 'documento', 'competencia'],
    opciones: ['Bienes', 'Servicios', 'Consultoría de obras', 'Ejecución de obras'],
    resuelta: (e) => e.tipo !== null,
  },
  {
    id: 'fecha_convocatoria',
    campo: 'fecha_convocatoria',
    texto: '¿En qué fecha se convocó el procedimiento de selección del que deriva el contrato?',
    porQue:
      'Decide el régimen: si se convocó antes del 22 de abril de 2025, el contrato se rige por la Ley N.° 30225 y su Reglamento, no por la Ley N.° 32069.',
    cambia: ['régimen normativo', 'análisis'],
    resuelta: (e) => e.regimen !== 'por_determinar' || respondida(e, 'fecha_convocatoria'),
  },
  // ── Ampliación de plazo ──
  {
    id: 'origen',
    para: ['ampliacion_plazo'],
    texto: '¿La solicitud de ampliación fue presentada por el contratista o fue identificada por la Entidad?',
    porQue: 'La ampliación solo procede a solicitud del contratista: si la identificó la Entidad, la figura es otra.',
    cambia: ['figura', 'documento'],
    opciones: ['Presentada por el contratista', 'Identificada por la Entidad'],
    resuelta: (e) => e.perfil === 'contratista' || e.clases.has('solicitud_contratista') || respondida(e, 'origen'),
  },
  {
    id: 'hecho',
    para: ['ampliacion_plazo', 'suspension', 'otra_modificacion', 'resolucion'],
    texto: '¿Cuál es el hecho concreto que habría impedido cumplir el plazo o que origina el caso?',
    porQue: 'El hecho decide la causal y, con ella, si la figura procede.',
    cambia: ['figura', 'procedencia'],
    resuelta: (e) => e.hechoIdentificado || respondida(e, 'hecho'),
  },
  {
    id: 'evidencia',
    para: ['ampliacion_plazo', 'suspension', 'otra_modificacion', 'resolucion', 'diagnostico', 'otro_informe'],
    texto: '¿Existe un documento que acredite ese hecho?',
    porQue:
      'Si existe, conviene adjuntarlo: pasa de declarado a acreditado. Si no existe, no se exige: el diagnóstico será preliminar y el informe lo advertirá.',
    cambia: ['procedencia', 'análisis'],
    opciones: ['Sí', 'No'],
    siEsSi: 'Adjunta el documento que acredita el hecho (carta, acta, asiento del cuaderno, informe, fotografías).',
    resuelta: (e) => e.hechoAcreditado || respondida(e, 'evidencia'),
  },
  {
    id: 'fecha_fin_hecho',
    para: ['ampliacion_plazo'],
    texto: '¿En qué fecha terminó el hecho que generó el atraso (o se notificó la aprobación del adicional)?',
    porQue: 'Desde esa fecha corren los diez días hábiles para solicitar la ampliación: una solicitud tardía se tiene por no presentada.',
    cambia: ['procedencia', 'plazo'],
    resuelta: (e) => !e.hayFechaSolicitud || respondida(e, 'fecha_fin_hecho'),
  },
  {
    id: 'dias_ampliacion',
    para: ['ampliacion_plazo'],
    texto: '¿Cuántos días calendario de ampliación se solicitan?',
    porQue: 'Con ellos se calcula el plazo total vigente y la nueva fecha de término, que el documento debe decir sin error.',
    cambia: ['cálculo', 'plazo'],
    resuelta: (e) => /entidad/i.test(e.respuestas.origen ?? '') || respondida(e, 'dias_ampliacion'),
  },
  // ── Adicional ──
  {
    // Los límites de «solo construcción» y de «diseño y construcción» no se
    // trasladan de uno a otro: primero hay que saber cuál es (César, doc 30,
    // respuesta 19, 22/12/2026).
    id: 'sistema_entrega',
    campo: 'sistema_entrega',
    para: ['adicional', 'mayores_metrados', 'partida_nueva'],
    texto: '¿Con qué sistema de entrega se contrató la obra?',
    porQue: 'Cada sistema tiene sus propios límites y su propia autoridad: 15, 30 y 50 % en solo construcción; por componente en diseño y construcción.',
    cambia: ['procedencia', 'competencia'],
    opciones: ['Solo construcción', 'Diseño y construcción'],
    resuelta: (e) => e.tipo !== 'obra' || !!e.ficha.sistema_entrega?.valor || respondida(e, 'sistema_entrega'),
  },
  {
    id: 'componente_adicional',
    para: ['adicional'],
    texto: '¿Qué componente aumenta?',
    porQue: 'El diseño admite hasta el 25 % de su propio monto; la ejecución, bandas de 20, 40 y 50 %. Si aumentan los dos, analiza cada uno por separado: no se suman.',
    cambia: ['procedencia', 'competencia'],
    opciones: ['Ejecución de la obra', 'Diseño'],
    resuelta: (e) => !conDiseno(e) || respondida(e, 'componente_adicional'),
  },
  {
    id: 'monto_componente',
    para: ['adicional', 'mayores_metrados'],
    texto: '¿Cuál es el monto de ese componente? En el diseño, el monto contractual del diseño; en la ejecución, el monto de la obra del expediente técnico aprobado (o el presupuesto actualizado, si es fast track).',
    porQue: 'En diseño y construcción el porcentaje se mide sobre el componente, no sobre el contrato.',
    cambia: ['procedencia', 'competencia', 'monto'],
    resuelta: (e) => !conDiseno(e) || respondida(e, 'monto_componente'),
  },
  // ── Mayores metrados ──
  {
    id: 'modalidad_de_obra',
    para: ['mayores_metrados'],
    texto: '¿Con qué modalidad de pago se contrató la obra?',
    porQue: 'Los mayores metrados solo existen a precios unitarios; a suma alzada, lo que excede es un adicional.',
    cambia: ['figura', 'procedencia'],
    opciones: ['A precios unitarios', 'A suma alzada', 'Otra modalidad'],
    resuelta: (e) => e.tipo !== 'obra' || respondida(e, 'modalidad_de_obra'),
  },
  {
    id: 'monto_metrados',
    para: ['mayores_metrados'],
    texto: '¿Cuál es el monto de los mayores metrados?',
    porQue: 'Con él se calcula la incidencia acumulada frente al 50 %.',
    cambia: ['procedencia', 'monto'],
    resuelta: (e) => (e.tipo !== null && e.tipo !== 'obra') || respondida(e, 'monto_metrados'),
  },
  {
    id: 'metrados_y_adicionales_previos',
    para: ['mayores_metrados'],
    texto: '¿Cuánto suman los mayores metrados y adicionales anteriores, restando los deductivos? (0 si no hubo)',
    porQue: 'El límite se mide sobre el acumulado de los dos.',
    cambia: ['procedencia', 'monto'],
    resuelta: (e) => (e.tipo !== null && e.tipo !== 'obra') || respondida(e, 'metrados_y_adicionales_previos'),
  },
  {
    id: 'monto_adicional',
    para: ['adicional'],
    texto: '¿Cuál es el monto de la prestación adicional?',
    porQue: 'El porcentaje sobre el contrato original decide si procede y quién es competente para aprobarlo.',
    cambia: ['procedencia', 'competencia', 'monto'],
    resuelta: (e) => respondida(e, 'monto_adicional'),
  },
  {
    id: 'adicionales_previos',
    para: ['adicional'],
    texto: '¿Se aprobaron antes otros adicionales? Indica el monto acumulado, restando los deductivos vinculados (0 si no hubo).',
    porQue: 'El límite se mide sobre el acumulado, no sobre el adicional aislado.',
    cambia: ['procedencia', 'competencia'],
    resuelta: (e) => respondida(e, 'adicionales_previos'),
  },
  // ── Reducción ──
  {
    id: 'monto_reduccion',
    para: ['reduccion'],
    texto: '¿Cuál es el monto de las prestaciones que se reducen?',
    porQue: 'La reducción no puede superar el 25 % del monto del contrato original.',
    cambia: ['procedencia', 'monto'],
    // Si el monto está en un documento, el diagnóstico lo toma de ahí con
    // su cita y llega como respuesta; si no, se pregunta. Antes bastaba con
    // que la lectura viera un monto de «reducción» para no preguntarlo, y
    // entonces no se preguntaba ni se calculaba (prueba en producción,
    // 27/09/2026).
    resuelta: (e) => respondida(e, 'monto_reduccion'),
  },
  {
    // El 25 % se mide sobre todas las reducciones del contrato, no sobre la
    // actual (César, doc 28, A02, 21/12/2026: «porcentaje acumulado respecto
    // del monto original, monto vigente y saldo»). El deductivo vinculado a
    // un adicional no va aquí: se resta en el cálculo del adicional.
    id: 'reducciones_previas',
    para: ['reduccion'],
    texto: '¿Se aprobaron antes otras reducciones de este contrato? Indica el monto acumulado (0 si no hubo). No incluyas los deductivos vinculados a un adicional.',
    porQue: 'El límite del 25 % se mide sobre el acumulado de las reducciones, no sobre la actual.',
    cambia: ['procedencia', 'monto'],
    resuelta: (e) => respondida(e, 'reducciones_previas'),
  },
  // ── Complementario ──
  {
    id: 'monto_complementario',
    para: ['complementario'],
    texto: '¿Cuál es el monto previsto de la contratación complementaria?',
    porQue: 'No puede superar el 30 % del monto del contrato original.',
    cambia: ['procedencia', 'monto'],
    resuelta: (e) => respondida(e, 'monto_complementario'),
  },
  // ── Suspensión ──
  {
    id: 'suspension_o_reinicio',
    para: ['suspension'],
    texto: '¿Se analiza la suspensión del plazo o el reinicio de una suspensión ya acordada?',
    porQue: 'Cambia el documento: el acta de suspensión o el acta de reinicio, y qué hay que acreditar.',
    cambia: ['documento'],
    opciones: ['La suspensión', 'El reinicio'],
    resuelta: (e) => respondida(e, 'suspension_o_reinicio') || (e.clases.has('acta_suspension') && e.clases.has('acta_reinicio')),
  },
  {
    // La autorización previa de la AGA solo hace falta si la causa es de la
    // entidad (César, doc 30, respuesta 2, 22/12/2026).
    id: 'causa_suspension',
    para: ['suspension'],
    texto: '¿A qué se debe la interrupción?',
    porQue: 'Si la causa es imputable a la entidad, la autoridad de la gestión administrativa debe autorizar la suspensión antes de que las partes la acuerden.',
    cambia: ['procedencia', 'competencia'],
    opciones: ['Un evento no atribuible a las partes', 'Una causa imputable a la entidad'],
    resuelta: (e) => respondida(e, 'causa_suspension') || /reinicio/i.test(e.respuestas.suspension_o_reinicio ?? ''),
  },
  // ── Resolución ──
  {
    id: 'obligacion_incumplida',
    para: ['resolucion'],
    texto: '¿Qué obligación esencial incumplió la Entidad?',
    porQue: 'Cambia lo que el contratista debe acreditar: en la falta de pago, la conformidad y el vencimiento del plazo de pago.',
    cambia: ['procedencia', 'documento'],
    opciones: ['Falta de pago', 'Otra obligación esencial'],
    resuelta: (e) => e.perfil !== 'contratista' || respondida(e, 'obligacion_incumplida'),
  },
  {
    id: 'etapa_resolucion',
    para: ['resolucion'],
    texto: '¿Ya se notificó el requerimiento bajo apercibimiento y venció su plazo sin cumplimiento?',
    porQue: 'Si no, lo que corresponde ahora es el apercibimiento; si sí, la carta de resolución.',
    cambia: ['documento', 'procedencia'],
    opciones: ['No: corresponde el apercibimiento', 'Sí: corresponde la resolución'],
    resuelta: (e) => respondida(e, 'etapa_resolucion'),
  },
  // ── Penalidad ──
  {
    id: 'tipo_penalidad',
    para: ['penalidad'],
    texto: '¿Qué penalidad se calcula: por mora, otras penalidades (las que fija la tabla de las bases o del contrato por cada infracción) o ambas?',
    porQue:
      'Cambia el cálculo: la mora sale de la fórmula del Reglamento; las otras penalidades, del monto que fija la tabla por cada infracción. Y el tope del 10 % se mide distinto según el régimen del contrato.',
    cambia: ['cálculo', 'monto', 'documento'],
    opciones: ['Por mora', 'Otras penalidades', 'Ambas'],
    resuelta: (e) => respondida(e, 'tipo_penalidad'),
  },
  {
    id: 'entregable',
    para: ['penalidad'],
    texto: '¿El atraso es de todo el contrato o de un entregable?',
    porQue: 'Si hay entregables cuantificables, la penalidad se calcula con el monto y el plazo del entregable atrasado.',
    cambia: ['cálculo', 'monto'],
    opciones: ['Todo el contrato', 'Un entregable'],
    resuelta: (e) => soloOtras(e) || respondida(e, 'entregable'),
  },
  {
    id: 'monto_entregable',
    para: ['penalidad'],
    texto: '¿Cuál es el monto del entregable atrasado?',
    porQue: 'Es el monto de la fórmula de la penalidad.',
    cambia: ['cálculo', 'monto'],
    resuelta: (e) => soloOtras(e) || !/entregable/i.test(e.respuestas.entregable ?? '') || respondida(e, 'monto_entregable'),
  },
  {
    id: 'plazo_entregable',
    para: ['penalidad'],
    texto: '¿Cuál es el plazo del entregable atrasado, en días?',
    porQue: 'Es el plazo de la fórmula de la penalidad y decide el factor F.',
    cambia: ['cálculo'],
    resuelta: (e) => soloOtras(e) || !/entregable/i.test(e.respuestas.entregable ?? '') || respondida(e, 'plazo_entregable'),
  },
  {
    id: 'dias_atraso',
    para: ['penalidad'],
    texto: '¿Cuántos días de atraso se imputan al contratista?',
    porQue: 'Sin los días de atraso no hay penalidad que calcular. No deben contarse los días en que la Entidad excedió su plazo para dar la conformidad.',
    cambia: ['cálculo', 'monto'],
    resuelta: (e) => soloOtras(e) || respondida(e, 'dias_atraso'),
  },
  {
    id: 'otras_penalidades',
    para: ['penalidad'],
    texto:
      'Por cada infracción: ¿qué penalidad fija la tabla de otras penalidades y cuántas veces (días, prendas, documentos) ocurrió? Una por línea, en soles, así: «Entrega tardía del plan de seguridad: S/ 40.00 × 48».',
    porQue:
      'Las otras penalidades no salen de una fórmula: son el monto que fija la tabla por cada infracción, multiplicado por las veces que ocurrió. Si la tabla la fija en % de la UIT, escríbela ya convertida a soles.',
    cambia: ['cálculo', 'monto'],
    resuelta: (e) => !/otras|ambas/i.test(e.respuestas.tipo_penalidad ?? '') || respondida(e, 'otras_penalidades'),
  },
  {
    id: 'mora_previa',
    para: ['penalidad'],
    texto: '¿Cuánto suman las penalidades por mora ya aplicadas antes en este contrato? (0 si ninguna)',
    porQue: 'El tope del 10 % se mide sobre lo acumulado en el contrato, no sobre la penalidad de hoy.',
    cambia: ['cálculo', 'monto'],
    // En el régimen anterior cada tipo tiene su propio tope: la mora
    // anterior solo importa si hoy se calcula mora.
    resuelta: (e) => (e.regimen === 'ley_30225' && soloOtras(e)) || respondida(e, 'mora_previa'),
  },
  {
    id: 'otras_previas',
    para: ['penalidad'],
    texto: '¿Cuánto suman las otras penalidades ya aplicadas antes en este contrato? (0 si ninguna)',
    porQue: 'El tope del 10 % se mide sobre lo acumulado en el contrato, no sobre la penalidad de hoy.',
    cambia: ['cálculo', 'monto'],
    resuelta: (e) => (e.regimen === 'ley_30225' && !/otras|ambas/i.test(e.respuestas.tipo_penalidad ?? '')) || respondida(e, 'otras_previas'),
  },
  {
    // Cada entidad fija en sus bases el plazo y la forma del descargo: hay
    // casos de 2, 3 o 5 días (César, doc 30, respuesta 1, 22/12/2026). Si
    // las bases o el contrato están en el expediente, se lee de ahí.
    id: 'descargo_penalidad',
    para: ['penalidad'],
    texto: '¿Qué dicen las bases sobre el descargo de las otras penalidades: cómo se notifica al contratista, cuántos días tiene para responder y en cuántos decide la entidad?',
    porQue: 'No hay un plazo general: cada entidad lo fija en sus bases y el documento debe decir ese.',
    cambia: ['documento', 'plazo'],
    resuelta: (e) =>
      e.perfil === 'contratista' ||
      !/otras|ambas/i.test(e.respuestas.tipo_penalidad ?? '') ||
      e.clases.has('bases') ||
      e.clases.has('contrato') ||
      respondida(e, 'descargo_penalidad'),
  },
  // ── Reconocimiento de obligaciones ──
  {
    id: 'origen_obligacion',
    para: ['reconocimiento_pago'],
    texto: '¿La obligación deriva de un contrato con conformidad, o de una prestación ejecutada sin contrato o fuera de él?',
    porQue: 'Cambia la figura: la primera es un pago contractual con plazo e intereses; la segunda no se rige por las reglas de pago del contrato.',
    cambia: ['figura', 'procedencia'],
    opciones: ['De un contrato, con conformidad', 'De una prestación sin contrato o fuera de él'],
    resuelta: (e) => respondida(e, 'origen_obligacion'),
  },
  // ── Competencia ──
  {
    id: 'delegacion',
    texto: '¿Quien suscribirá el acto actúa por delegación de facultades?',
    porQue: 'Si actúa por delegación, hay que verificar la resolución que se la otorga: la competencia es determinante para la validez del acto.',
    cambia: ['competencia'],
    opciones: ['Sí', 'No, es el titular de la competencia'],
    resuelta: (e) => !(e.perfil === 'aga' || e.perfil === 'titular') || e.clases.has('delegacion') || respondida(e, 'delegacion'),
  },
];

/**
 * Las preguntas que piden un dato —una fecha, un monto, un número de
 * días— y no una decisión. Ese dato puede estar ya en un documento (la
 * carta del contratista dice cuándo terminó el hecho): el diagnóstico lo
 * busca allí primero, con su cita, y solo si no está se pregunta.
 */
export const DATOS_DETERMINANTES: Record<string, { formato: 'fecha' | 'monto' | 'numero' }> = {
  fecha_fin_hecho: { formato: 'fecha' },
  dias_ampliacion: { formato: 'numero' },
  monto_adicional: { formato: 'monto' },
  adicionales_previos: { formato: 'monto' },
  monto_reduccion: { formato: 'monto' },
  reducciones_previas: { formato: 'monto' },
  monto_complementario: { formato: 'monto' },
  monto_componente: { formato: 'monto' },
  monto_metrados: { formato: 'monto' },
  metrados_y_adicionales_previos: { formato: 'monto' },
  dias_atraso: { formato: 'numero' },
  mora_previa: { formato: 'monto' },
  otras_previas: { formato: 'monto' },
  monto_entregable: { formato: 'monto' },
  plazo_entregable: { formato: 'numero' },
};

/** Los datos determinantes de una actuación, con la pregunta que los pide. */
export function datosDeterminantes(actuacion: Actuacion): Array<{ id: string; texto: string; formato: 'fecha' | 'monto' | 'numero' }> {
  return REGLAS.filter((r) => DATOS_DETERMINANTES[r.id] && (!r.para || r.para.includes(actuacion))).map((r) => ({
    id: r.id,
    texto: r.texto,
    formato: DATOS_DETERMINANTES[r.id].formato,
  }));
}

/** La siguiente pregunta, o null si no hay nada decisivo por preguntar. */
export function siguientePregunta(e: EstadoParaPreguntar, delModelo?: PreguntaDecisiva | null): PreguntaDecisiva | null {
  for (const r of REGLAS) {
    if (r.para && !r.para.includes(e.actuacion)) continue;
    if (r.resuelta(e)) continue;
    const { para: _p, resuelta: _r, ...pregunta } = r;
    void _p;
    void _r;
    return pregunta;
  }
  if (delModelo && !respondida(e, delModelo.id)) return delModelo;
  return null;
}

/** El tipo de contratación a partir de una respuesta o de un valor de la ficha. */
export function tipoDesdeTexto(v: string | null | undefined): TipoContratacion | null {
  if (!v) return null;
  const s = v.toLowerCase();
  // El orden importa: «adquisición de bienes para la obra…» es bienes.
  if (/consultor[ií]a\s+de\s+obras?|consultoria_obra/.test(s)) return 'consultoria_obra';
  if (/ejecuci[oó]n\s+de\s+obras?/.test(s)) return 'obra';
  if (/\bbien(es)?\b/.test(s)) return 'bienes';
  if (/servicio|consultor[ií]a/.test(s)) return 'servicios';
  if (/^obras?$/.test(s.trim())) return 'obra';
  return null;
}
