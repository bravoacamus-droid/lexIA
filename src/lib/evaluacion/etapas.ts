/**
 * Las tres etapas de la evaluación de ofertas, y el orden que las ata.
 *
 * POR QUÉ EXISTE
 *
 * César lo explicó así el 22/08/2026: "para la evaluación de servicios
 * se tiene que pasar por tres etapas: la etapa de admisión, la etapa de
 * calificación y la etapa de evaluación. Si pasaste la etapa de
 * admisión, la siguiente etapa será la calificación, y si pasas la
 * calificación será la etapa de evaluación, donde te otorgan puntaje, y
 * el que tiene mayor puntaje es quien es el ganador".
 *
 * Lo que había hasta ahora era una sola pasada de requisitos de
 * calificación, sin etapas, sin puntaje y sin acta.
 *
 * LA REGLA QUE MANDA
 *
 * Las etapas no se mezclan. Es la regla III del prompt de admisión de
 * César, y no es una preferencia de diseño: "un documento presentado
 * para admisión no podrá utilizarse automáticamente para calificación o
 * evaluación. Un incumplimiento de calificación no puede ser utilizado
 * para declarar no admitida una oferta. Cada consecuencia debe
 * corresponder a la etapa en la que jurídicamente se produce".
 *
 * Por eso cada etapa se evalúa en su propia llamada, con su propio
 * prompt y sus propios criterios, y solo llega a ella quien pasó la
 * anterior.
 */
import type { ConsultaDeProveedor } from './proveedores-oece';

export type Etapa = 'admision' | 'calificacion' | 'evaluacion';

export const ETAPAS: Etapa[] = ['admision', 'calificacion', 'evaluacion'];

export const NOMBRE_ETAPA: Record<Etapa, string> = {
  admision: 'Admisión',
  calificacion: 'Requisitos de calificación',
  evaluacion: 'Factores de evaluación técnica',
};

/**
 * Cómo puede terminar un postor en una etapa.
 *
 * `revision_humana` no es un adorno: sale de la regla XV del prompt de
 * César. Cuando hay conflicto jurisprudencial real o incertidumbre
 * jurídica, el sistema no debe elegir por su cuenta.
 */
export type Resultado =
  | 'cumple'
  | 'subsanable'
  | 'no_cumple'
  | 'revision_humana';

/** Cómo se llama ese resultado en cada etapa, para el acta. */
export const ETIQUETA_RESULTADO: Record<Etapa, Record<Resultado, string>> = {
  admision: {
    cumple: 'Admitida',
    subsanable: 'Sujeta a subsanación',
    no_cumple: 'No admitida',
    revision_humana: 'Revisión humana',
  },
  calificacion: {
    cumple: 'Calificado',
    subsanable: 'Sujeto a subsanación',
    no_cumple: 'Descalificado',
    revision_humana: 'Revisión humana',
  },
  evaluacion: {
    cumple: 'Evaluado',
    subsanable: 'Sujeto a subsanación',
    no_cumple: 'Sin puntaje',
    revision_humana: 'Revisión humana',
  },
};

/**
 * ¿Sigue el postor a la etapa siguiente?
 *
 * Un defecto subsanable no descarta: el Reglamento da plazo para
 * subsanar, y el acta de César tiene un apartado entero para ello en
 * cada etapa. Lo que corta el paso es el incumplimiento firme.
 *
 * La revisión humana tampoco corta: deja el expediente en manos del
 * comité, que es quien decide. Cortar por nuestra cuenta sería
 * exactamente lo que el prompt prohíbe.
 */
export function avanza(resultado: Resultado): boolean {
  return resultado !== 'no_cumple';
}

/** Evidencia de dónde sale una conclusión. Regla X del prompt. */
export interface Evidencia {
  /** Documento donde consta. */
  documento: string;
  /** Página o folio, cuando se puede precisar. */
  ubicacion?: string;
  /** Lo que dice, en sus palabras. */
  cita: string;
}

export type RespuestaALaReduccion = 'a_cuantia' | 'sobre_cuantia' | 'no_acepta' | 'no_contesta';

/** La parte de un requisito que le toca a una persona, un equipo o un local (`items-de-ficha.ts`). */
export interface ItemDeFicha {
  /** «Nutricionista», «02 cocinas industriales de 4 hornillas», «Local principal». */
  item: string;
  /** La persona propuesta, si el ítem es un cargo. */
  persona?: string;
  resultado: Resultado;
  exigido?: string;
  acreditado?: string;
  observaciones: string[];
  documentos: Evidencia[];
  /**
   * Cada certificado o constancia del profesional con su propio resultado
   * (César, doc 27, 21/12/2026: «la evaluación de cada uno de los
   * certificados y/o constancia de trabajo debe estar en párrafos
   * distintos»). Desde el 21/12/2026; las evaluaciones anteriores no lo traen.
   */
  certificados?: CertificadoEvaluado[];
  /** Meses exigidos y acreditados por el código, cuando se contaron. */
  meses?: { exigidos: number; acreditados: number; dias?: number };
  /** Lo que las Bases piden para el cargo, para la cabecera (César, 28/12/2026). */
  exigencia?: { computaDesde?: string; cargosValidos?: string; actividadesValidas?: string };
}

/**
 * El respaldo de la evaluación de UN documento (César, 28/12/2026: «cada una
 * de estas evaluaciones debe tener un sustento normativo […] como un campo
 * denominado “Sustento en la biblioteca”»). Lo arma `sustento-del-documento.ts`
 * con reglas cotejadas, y el contraste agrega el caso comparable.
 */
export interface SustentoDelDocumento {
  /** «Resolución N° 8305-2026-TCP-S2», «Reglamento, artículo 72, numeral 72.3». */
  fuente: string;
  /** Lo que dice esa fuente. */
  criterio: string;
  /** Cómo se aplica a este documento. */
  aplicacion: string;
  /** El documento en la biblioteca, cuando se sabe, para abrirlo. */
  documentId?: string;
}

/** Estado de un contrato o un certificado en su tarjeta. */
export type EstadoDeLaPieza = 'computa' | 'por_verificar' | 'no_computa';

export interface CertificadoEvaluado {
  empleador: string;
  folio: string;
  cargo: string;
  desde: string;
  hasta: string;
  emitido: string;
  obra: string;
  meses: number;
  estado: EstadoDeLaPieza;
  /** Por qué no computa o qué hay que verificar; vacío si computa sin observación. */
  motivo: string;
  /** «Certificado de trabajo», «Constancia», «Contrato y conformidad» (César, 28/12/2026, y lo que sigue). */
  documento?: string;
  /** Los días que computa, sin las paralizaciones que consten; 0 si no computa. */
  dias?: number;
  /** La actividad que desempeñó, con las palabras del documento. */
  actividad?: string;
  /** En obras y consultoría de obras, según la RD N° 0016-2025-EF/54.01. */
  especialidad?: string;
  subespecialidad?: string;
  sustento?: SustentoDelDocumento[];
}

/**
 * Cada documento de los demás requisitos de calificación —título, constancia
 * de capacitación, compromiso de alquiler, promesa de consorcio, registro
 * habilitante— con su propia evaluación (César, 28/12/2026: «cada uno de los
 * documentos debe tener su propia evaluación con sustento»).
 */
export interface DocumentoEvaluado {
  n: string;
  /** «Título profesional de Ingeniero Civil», «Compromiso de alquiler». */
  documento: string;
  folio: string;
  /** De quién o de qué es: la persona propuesta, el equipo, el local o el integrante. */
  de?: string;
  /** El cargo, si es de una persona. */
  cargo?: string;
  /** Los datos del documento, con su rótulo y en el orden de la tarjeta. */
  datos: Array<[string, string]>;
  /** Horas que acredita una capacitación. */
  horas?: number;
  /** Falta en las evaluaciones anteriores: ahí solo se sabe el resultado del requisito. */
  estado?: EstadoDeLaPieza;
  /** Por qué se acepta o se observa. */
  observacion: string;
  sustento?: SustentoDelDocumento[];
}

/**
 * Cada contratación de la experiencia del postor con su propio análisis
 * (César, doc 27, 21/12/2026: «cada contrato debe estar en párrafos
 * diferentes»). Desde el 21/12/2026.
 */
export interface ContratacionEvaluada {
  n: string;
  cliente: string;
  objeto: string;
  /** Las páginas de sus documentos, como las listó la lectura. */
  folios: string;
  /** «Contrato N° 012-2024-ENTIDAD», como lo escribe el documento. */
  contrato?: string;
  /** El monto del contrato entero, antes de aplicar la participación. */
  montoDelContrato?: number;
  /** Subespecialidad según la RD N° 0016-2025-EF/54.01, en obras. */
  especialidad?: string;
  /** Inicio y término de la prestación, como constan en sus documentos (César, 28/12/2026). */
  fechaInicio?: string;
  fechaTermino?: string;
  /** De qué especialidad y subespecialidad es la obra, sea o no la que piden las Bases. */
  clasificacion?: { especialidad: string; subespecialidad: string };
  /** De quién es el porcentaje de participación: la empresa o persona que aporta la experiencia. */
  participacionDe?: string;
  /** Solo si los documentos nombran a otra empresa: de quién es la experiencia y qué pasa con la declaración jurada del numeral 72.3 (César, 29/12/2026). */
  titularidad?: { titular: string; aportante: string; tipo: string; declaracion: string; resultado: string };
  sustento?: SustentoDelDocumento[];
  montoDeclarado: number;
  montoQueConsta: number | null;
  /** Porcentaje del integrante en un consorcio anterior; 100 si la ejecutó solo. */
  participacion: number;
  /** Lo que se computa de esta contratación; 0 si no computa. `null` si se separó de un texto anterior y no se pudo deducir. */
  importe: number | null;
  documentoDeCierre: string;
  estado: EstadoDeLaPieza;
  observaciones: string[];
}

/**
 * La ficha que el prompt de César exige por cada requisito (apartado XX).
 *
 * No es un checklist: cada campo responde a una pregunta distinta, y la
 * regla XXII prohíbe una decisión desfavorable sin mostrar el camino
 * entero —base, norma, documento, evidencia, defecto, jurisprudencia,
 * análisis, consecuencia—.
 */
export interface FichaRequisito {
  /** Id del requisito en el catálogo, cuando corresponde a uno conocido. */
  id: string;
  /** Denominación exacta del requisito. */
  requisito: string;
  /** Qué exigen las Bases Integradas, con su numeral. */
  reglaBases: string;
  /** Norma que lo respalda. */
  norma?: string;
  /** Qué presentó el postor. */
  documentoPresentado: string;
  evidencia: Evidencia[];
  /**
   * El resultado separado por persona, equipo o local, cuando el requisito
   * tiene varios. César, doc 23 (14/12/2026): con dos profesionales salía
   * todo combinado y no se distinguía la evaluación de uno y de otro.
   */
  items?: ItemDeFicha[];
  /** Lo hallado al comparar lo exigido con lo presentado. */
  hallazgo: string;
  /** Formal o sustancial. La distinción decide casi todo. */
  naturalezaDefecto?: 'formal' | 'sustancial' | 'ninguno';
  subsanable?: boolean;
  /** Casos del Tribunal aplicados, y por qué son aplicables. */
  jurisprudencia: Array<{ resolucion: string; criterio: string; aplicable: string }>;
  /** Divergencias detectadas entre criterios. */
  conflicto?: string;
  resultado: Resultado;
  confianza: 'alta' | 'media' | 'baja';
  /** Solo en la etapa de evaluación. */
  puntaje?: number;
  puntajeMaximo?: number;
  /** Cada documento con su evaluación, en los requisitos que no son de experiencia (César, 28/12/2026). */
  documentosEvaluados?: DocumentoEvaluado[];
  /** El contraste ya buscó la fuente de cada documento: los criterios generales no se reparten entre ellos. */
  sustentoPorDocumento?: boolean;
  /** Ya pasó por el contraste jurisprudencial (`jurisprudencia.ts`). */
  contrastada?: boolean;
  /**
   * Anexo N° 6 a precios unitarios con el total mal sumado: el total que
   * rectifican los evaluadores (art. 78.3), que pasa a ser la oferta
   * (`precio.ts`, César, 11/12/2026).
   */
  montoRectificado?: number;
  /** De dónde sale: la operación corregida, las letras que prevalecen o los números que confirman las cuentas. */
  razonDelMonto?: string;
  /** El Anexo N° 6 por controles, con un hallazgo por inconsistencia (`hallazgos-de-la-oferta.ts`, César, doc 32, 28/12/2026). */
  ofertaRevisada?: import('./hallazgos-de-la-oferta').OfertaEconomicaRevisada;
  /** Experiencia del postor por contrato (`experiencia.ts`, César, doc 27). */
  contrataciones?: ContratacionEvaluada[];
  /** Experiencia del postor: los tres montos de la cabecera de su tarjeta. */
  montosDeLaExperiencia?: { exigido: number | null; declarado: number; computable: number };
  /** La conclusión y lo que no es de un contrato en particular: el sustento sin el detalle. */
  sustentoBreve?: string;
  /**
   * Largo del hallazgo que escribió la cuenta. Lo que otro paso le agregue
   * después (un aviso del puntaje) se muestra junto al sustento breve; si
   * el comienzo cambió, la pantalla vuelve al hallazgo entero.
   */
  largoDelHallazgo?: number;
  /** Experiencia del postor: lo que suman las contrataciones válidas (`experiencia.ts`); sin él si quedó alguna por revisar. */
  montoComputable?: number;
  /** Personal clave: los meses contados por profesional (`personal.ts`), para el factor que los puntúa (`puntajes-por-cuenta.ts`). */
  personalVerificado?: Array<{ cargo: string; profesional: string; exigidos: number; acreditados: number | null }>;
  /** Factor de experiencia del personal: cuánto más se pide y a qué porcentaje de los profesionales (`puntajes-por-cuenta.ts`). */
  condicionAdicional?: { mesesAdicionales: number; umbral: number };
  /**
   * Ya se revisó ítem por ítem (`verificacion.ts`). Lo que encontró son
   * hechos de la oferta con su folio: el contraste puede añadir
   * jurisprudencia, pero no borrarlos.
   */
  verificada?: boolean;
}

/** Lo que sale de una etapa para un postor. */
export interface ResultadoEtapa {
  etapa: Etapa;
  /** No evaluada porque no pasó la etapa anterior. */
  omitida?: boolean;
  motivoOmision?: string;
  fichas: FichaRequisito[];
  resultado: Resultado;
  /** Suma de puntajes; solo en evaluación. */
  puntaje?: number;
  /** Lo que hay que pedirle al postor, si algo es subsanable. */
  subsanaciones: string[];
  /** Una o dos frases con el porqué del resultado. */
  fundamento: string;
}

/** Todo lo de un postor, etapa por etapa. */
export interface ResultadoPostor {
  postor: string;
  /** Integrantes, cuando es consorcio. */
  consorcio?: Array<{ nombre: string; participacion?: string }>;
  etapas: ResultadoEtapa[];
  /** Puntaje técnico total. */
  puntajeTecnico?: number;
  /** Orden de prelación; 1 es el ganador. */
  prelacion?: number;
  /** Quien evalúa corrigió el nombre o los integrantes que se leyeron de la oferta. */
  correccion?: { antes: string; fecha: string };
  /** Dónde se quedó: la última etapa que superó. */
  resultadoFinal: string;
  /** Etapas 4 a 7 (`economica.ts`). */
  accedeEconomica?: boolean;
  ofertaEconomica?: { monto: number; moneda: string; cita: string };
  /**
   * El Anexo N° 6 revisado (cuentas, letras, bienes) cuando la económica no
   * es simultánea. «En caso de bienes, la oferta económica se evalúa en la
   * etapa de admisión debido a que la evaluación es simultánea»; en
   * servicios, consultorías y obras es parte de la evaluación económica
   * (César, doc 26, 18/12/2026: el servicio de custodia de efectivo traía
   * «Precio de la oferta» en admisión).
   */
  precioDeLaOferta?: FichaRequisito;
  puntajeEconomico?: number;
  puntajeTotal?: number;
  /** Decisión de rechazo de la oferta económica en la segunda evaluación (art. 132.5). */
  rechazo?: { rechazada: boolean; fundamento: string };
  /** Lo que el postor solicita y acredita para las bonificaciones (`bonificaciones.ts`). */
  bonificacion?: SolicitudesDeBonificacion;
  /** El puntaje total antes de las bonificaciones. */
  puntajeSinBonificacion?: number;
  /** Bonificaciones aplicadas, para el acta: «MYPE 5 %». */
  bonificacionesAplicadas?: string[];
  /** Descalificación en la evaluación económica: fuera del rango, monto distinto de la oferta fija. */
  descalificadoEconomica?: string;
  /**
   * El precio acordado en la negociación (arts. 132 y 167). No reemplaza a
   * la oferta: «las calificaciones de admisión y evaluación conservan el
   * fundamento emitido en sus etapas» (doc 22 de César, 10/12/2026). Antes
   * se ponía en lugar de la oferta y el puntaje económico de todos se
   * volvía a calcular con él.
   */
  montoNegociado?: { monto: number; fundamento: string };
  /*
   * Lo que registra quien evalúa en «Actuaciones» (prototipo de César,
   * 12/12/2026; `actuaciones.ts`). No llama a la IA.
   */
  /** La carta de subsanación: cuándo se notificó. El plazo corre desde el día siguiente (art. 78.4). */
  subsanacion?: {
    notificada?: string;
    /** Nombre o número del cargo de notificación; el archivo no se guarda. */
    notificacion?: string;
    respuesta?: 'presento' | 'no_presento';
    /** Fuera de plazo o por otro medio que el SEACE vale como no presentada (prototipo de César). */
    enPlazo?: boolean;
    porSeace?: boolean;
  };
  /** Oferta por debajo de la cuantía: si se le pide el detalle de su composición, por qué supuesto y cuándo se le notificó (art. 132.5). */
  composicion?: { decision: 'solicitar' | 'no_solicitar'; supuesto?: SupuestoDeComposicion; notificada?: string; notificacion?: string };
  /** La respuesta de la oficina de presupuesto sobre ese monto (arts. 132.1, 132.3 y 167). */
  presupuesto?: { monto: number; confirmado: boolean; documento?: string };
  /** Qué respondió a la solicitud de reducción, con las cuatro alternativas de César (doc 23, 14/12/2026). */
  reduccion?: { respuesta: RespuestaALaReduccion; documento?: string; notificacion?: string };
  /**
   * La revisión de prestaciones o condiciones del requerimiento (arts. 132.1
   * b y 167.1), que se hace antes de pasar al siguiente postor cuando el
   * precio no alcanza. Sin `monto`, no hubo acuerdo.
   */
  prestaciones?: { noObjecion: boolean; puntajeIntacto: boolean; sustento?: string; acta: string; monto?: number; publicacion?: string };
  /** Se cerró la negociación sin acuerdo: se sigue con el siguiente en el orden de prelación (arts. 132.2 y 167.2). */
  negociacionCerrada?: { motivo: 'no_acepta' | 'no_contesta' | 'sin_recursos' };
  /** Ganó el desempate por los criterios que no salen de la oferta (art. 81). */
  desempate?: { criterio: 'discapacidad' | 'sorteo' };
  /** Si invoca la condición de empresa integrada por personas con discapacidad y si la acredita (`discapacidad.ts`, César, doc 26). */
  discapacidad?: import('./discapacidad').CondicionDeDiscapacidad;
  /** Las fichas que el análisis dejó al comité, con lo que decidió. */
  decisiones?: Record<string, DecisionDelComite>;
  /** Las etapas antes de esas decisiones, para poder deshacerlas. */
  antesDeDecidir?: Pick<ResultadoPostor, 'etapas' | 'puntajeTecnico' | 'resultadoFinal'>;
  /**
   * Lo que dice de él —o de cada integrante— el Buscador de Proveedores del
   * OECE (`proveedores-oece.ts`). Una inhabilitación vigente del Tribunal
   * lo deja fuera (`impedimento.ts`); lo demás informa.
   */
  proveedores?: ConsultaDeProveedor[];
  /**
   * Lo que el comité vio en el portal del REMYPE, del postor o de cada
   * integrante. El portal pide un código de seguridad: lo consulta una
   * persona y lo registra aquí (César, 11/12/2026).
   */
  remype?: { fecha: string; sujetos: Array<{ nombre: string; acreditado: boolean }> };
  /** Cómo quedó evaluado antes de aplicarle el impedimento, para deshacerlo si deja de figurar (`impedimento.ts`). */
  antesDelImpedimento?: Pick<ResultadoPostor, 'etapas' | 'puntajeTecnico' | 'resultadoFinal'>;
}

/** Los tres supuestos del numeral 132.5. */
export type SupuestoDeComposicion = 'sustancialmente_baja' | 'prestacion_omitida' | 'prestacion_insuficiente';

export interface DecisionDelComite {
  resultado: 'cumple' | 'subsanable' | 'no_cumple';
  puntaje?: number;
  fundamento: string;
  fecha: string;
  /** El informe o el acta en que consta, cuando lo hay (muestras físicas). */
  documento?: string;
}

export interface SolicitudesDeBonificacion {
  /** Presentó la solicitud del 5 % por ser micro o pequeña empresa. */
  mype: boolean;
  /**
   * La oferta nombra el REMYPE. No prueba la condición: la advertencia del
   * propio anexo de solicitud de las bases estándar dice «REMYPE», y la
   * verificación la hacen los evaluadores en el portal del MTPE (doc 22 de
   * César, 10/12/2026). Se conserva por las evaluaciones guardadas.
   */
  remype: boolean;
  /** Presentó la solicitud del 10 % por domicilio en la provincia o colindante. */
  provincia: boolean;
  /** Provincia de su domicilio según la constancia del RNP y la de ejecución, si se leyeron. */
  provinciaDomicilio?: string;
  provinciaEjecucion?: string;
  /**
   * El domicilio de cada sujeto: el postor o cada integrante del consorcio.
   * `deRnp`: la provincia sale de la constancia del RNP. La ficha RUC, el
   * DNI o la declaración jurada no la sustituyen (doc 22, 10/12/2026).
   */
  domicilios?: Array<{ nombre: string; provincia?: string; deRnp: boolean }>;
}

/**
 * El resultado del postor en una etapa a partir de sus fichas.
 *
 * Manda lo peor: un solo requisito incumplido deja fuera la oferta, por
 * muchos que estén bien. Es como funciona la evaluación y como está
 * redactada la regla XXI del prompt.
 */
export function resultadoDeFichas(fichas: FichaRequisito[]): Resultado {
  if (fichas.some((f) => f.resultado === 'no_cumple')) return 'no_cumple';
  if (fichas.some((f) => f.resultado === 'revision_humana')) return 'revision_humana';
  if (fichas.some((f) => f.resultado === 'subsanable')) return 'subsanable';
  return 'cumple';
}

/**
 * Ordena a los postores por puntaje y les pone el número de prelación.
 *
 * Solo entran los que llegaron a la evaluación técnica con puntaje. El
 * empate se deja como empate —dos primeros— porque desempatarlo tiene
 * reglas propias (sorteo, criterios de las bases) que no le tocan
 * decidir a un programa.
 */
export function ordenarPorPuntaje(postores: ResultadoPostor[]): ResultadoPostor[] {
  const conPuntaje = postores.filter((p) => typeof p.puntajeTecnico === 'number');
  const ordenados = [...conPuntaje].sort((a, b) => (b.puntajeTecnico ?? 0) - (a.puntajeTecnico ?? 0));
  let posicion = 0;
  let anterior: number | null = null;
  ordenados.forEach((p, i) => {
    if (anterior === null || p.puntajeTecnico !== anterior) posicion = i + 1;
    p.prelacion = posicion;
    anterior = p.puntajeTecnico ?? null;
  });
  return postores;
}
