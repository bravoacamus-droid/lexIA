/**
 * Los dos documentos de la etapa de consultas y observaciones.
 *
 * César entregó el 23/09/2026 dos modelos reales de un concurso público
 * de mantenimiento vial:
 *
 *   · **Formulación de consultas y/u observaciones** — lo que presenta un
 *     participante. Una tabla con ocho columnas y, en la del cuerpo, un
 *     escrito con estructura fija.
 *   · **Absolución de consultas y/u observaciones** — lo que responde el
 *     comité de selección sobre esa misma tabla, añadiendo la columna de
 *     lo que se incorporará a las bases integradas.
 *
 * ## Por qué esto no es texto libre
 *
 * El cuerpo de cada entrada **no** es un párrafo: es un escrito con
 * partes nombradas: qué dicen las bases, qué dice la norma, por qué no se
 * cumple, qué puede pasar y la solicitud (César, documento 32,
 * 28/12/2026; hasta entonces, sustento fáctico y jurídico). Una
 * absolución empieza por el veredicto, enumera sus
 * fundamentos con rótulo y cierra con «En consecuencia…».
 *
 * Si se guardara como un solo texto, ni la pantalla podría enseñarlo
 * ordenado ni el Word saldría con la estructura del modelo, y es
 * exactamente lo que César viene señalando: «los formatos que están en
 * el software aún no están de acuerdo a la estructura alcanzada». Por
 * eso cada parte se guarda aparte y el documento se arma a partir de
 * ellas, igual que el requerimiento se arma desde su plantilla.
 */

/**
 * Una cita que el auditor no pudo respaldar.
 *
 * No se borra del escrito: se marca, y la fila pasa a «Requieren
 * revisión» para que lo mire un abogado. Ver `normativa/citas.ts`.
 */
export interface AvisoDeCita {
  cita: string;
  motivo: string;
}

export type TipoFormulacion = 'consulta' | 'observacion';

/** Sobre qué parte de las bases recae la consulta u observación. */
export interface Ubicacion {
  /** Las bases tienen sección general y sección específica. */
  seccion: 'General' | 'Específica';
  /** «4.4.1», «3.5.1», «19.» — tal como lo numeran las bases. */
  numeral: string;
  /** «A.», «B.1.2.» — vacío cuando el numeral no se desagrega. */
  literal: string;
  /** El folio de las bases. Se cita como página. */
  pagina: string;
  /** «III». El formato del SEACE no lo pide; sirve para ubicarlo (0099). */
  capitulo?: string;
}

/**
 * Un tramo del escrito con su rótulo.
 *
 * Los rótulos no se inventan: son los de César (`TRAMOS_DE_OBSERVACION`
 * y `TRAMOS_DE_CONSULTA`) y se reproducen tal cual.
 */
export interface Tramo {
  /** `null` cuando el tramo va sin rótulo, como el cierre. */
  rotulo: string | null;
  parrafos: string[];
  /**
   * Las normas de «Qué dice la norma» y los fundamentos de una
   * absolución van en lista, cada uno con su nombre en negrita.
   */
  vinetas?: Array<{ titulo?: string; texto: string }>;
}

/** Una consulta u observación presentada por un participante. */
export interface Formulacion {
  id: string;
  numero: number;
  tipo: TipoFormulacion;
  /**
   * Quién la presenta. En la formulación es siempre el mismo y vive en
   * el encabezado; en la absolución cada fila viene de un postor
   * distinto, y la tabla del mockup lo lista por fila.
   */
  participante: string;
  /** El RUC del participante, si lo trae el Excel del SEACE (0099). */
  ruc?: string;
  /** El rótulo corto de la tabla: «Experiencia del personal clave». */
  tema: string;
  ubicacion: Ubicacion;
  /** Los apartados del escrito, desde la referencia hasta la solicitud. */
  cuerpo: Tramo[];
  /**
   * «Artículo y norma que se vulnera». Solo en observaciones: una
   * consulta pide una aclaración, no denuncia una infracción.
   */
  normaVulnerada: string;
  /** Citas de este escrito que el auditor no pudo respaldar. */
  avisos: AvisoDeCita[];
  /**
   * Cuándo la persona marcó que ya la registró en el SEACE, que no tiene
   * API ni carga masiva (doc 29). `null`: falta registrarla.
   */
  registradaEnSeace?: string | null;
  /** Cuándo la persona lo dio por revisado; un cambio lo borra (0099). */
  revisadaEn?: string | null;
}

/** Qué decide el comité sobre una formulación. */
export type Decision = 'acoge' | 'acoge_parcialmente' | 'no_acoge' | 'aclara';

export const TEXTO_DECISION: Record<Decision, string> = {
  acoge: 'SE ACOGE',
  acoge_parcialmente: 'SE ACOGE PARCIALMENTE',
  no_acoge: 'NO SE ACOGE',
  aclara: 'SE ACLARA',
};

/**
 * Cómo empieza la respuesta a una consulta. César, doc 30, pregunta 7
 * (22/12/2026): «se aclara, se precisa o se confirma y entre otros términos
 * que se puede combinar de acuerdo al sentido de la pregunta». La decisión
 * sigue siendo «aclara»; esto es solo la palabra con que se dice.
 */
export const TERMINOS_DE_ACLARACION = ['SE ACLARA', 'SE PRECISA', 'SE CONFIRMA', 'SE ACLARA Y SE PRECISA', 'SE CONFIRMA Y SE PRECISA', 'SE ACLARA Y SE CONFIRMA'] as const;

/** «se precisa y confirma» → «SE PRECISA Y CONFIRMA»; vacío si no es un término de estos. */
export function terminoDeAclaracion(texto: unknown): string {
  const t = typeof texto === 'string' ? texto.replace(/[*.:]/g, '').replace(/\s+/g, ' ').trim().toUpperCase() : '';
  return /^SE (?:ACLARA|PRECISA|CONFIRMA)(?:(?:,| Y| E) (?:SE )?(?:ACLARA|PRECISA|CONFIRMA)){0,2}$/.test(t) ? t : '';
}

/**
 * Algo que solo puede definir la entidad —lugar, plazo, colores, medidas— y
 * que A-LexIA pregunta en vez de inventar (César, doc 30, pregunta 9).
 */
export interface PrecisionDeLaEntidad {
  pregunta: string;
  /** Vacía mientras la persona no conteste. */
  respuesta: string;
}

/** El veredicto con que se abre la absolución. */
export const veredictoDe = (a: Pick<Absolucion, 'decision' | 'termino'>): string =>
  a.decision === 'aclara' && a.termino ? a.termino : TEXTO_DECISION[a.decision];

/** La respuesta del comité a una formulación. */
export interface Absolucion {
  id: string;
  /** Apunta a la formulación por su número, como en el modelo. */
  numero: number;
  decision: Decision;
  /** Los fundamentos, cada uno con su rótulo: «Facultad Discrecional…». */
  fundamentos: Tramo[];
  /** El cierre: «En consecuencia, se ratifica…». */
  conclusion: string;
  /**
   * La última columna del modelo: qué se incorpora a las bases
   * integradas. Vacío cuando no se acoge y nada cambia.
   */
  precisionEnBases: string;
  /** Citas de la absolución que el auditor no pudo respaldar. */
  avisos: AvisoDeCita[];
  /** «SE PRECISA Y SE CONFIRMA». Vacío: el texto de la decisión. */
  termino?: string;
  /** Lo que tiene que precisar la entidad, con lo que ya respondió. */
  precisiones?: PrecisionDeLaEntidad[];
}

/** Los rótulos de las líneas del encabezado del Word, para escribirlas (`documento.ts`) y leerlas al importar (`importar.ts`). */
export const ROTULOS_DEL_ENCABEZADO = {
  entidad: 'Entidad contratante',
  referenciaBases: 'Bases de referencia',
  participante: 'Participante',
  fecha: 'Fecha de elaboración',
} as const;

/** La cabecera que comparten los dos documentos. */
export interface Encabezado {
  /** «CONCURSO PÚBLICO PARA SERVICIO DE MANTENIMIENTO VIAL». */
  procedimiento: string;
  /** «Nº 006-2026-GRA-DRTCA/CS-1». */
  numeroProcedimiento: string;
  /** La denominación completa del objeto de la convocatoria. */
  objeto: string;
  /** Quién presenta, en la formulación. Vacío en la absolución. */
  participante?: string;
  /**
   * La entidad contratante y qué bases se cuestionan («Bases
   * administrativas · archivo.pdf»). Se leen de las bases o del Word
   * importado (César, doc 29, 21/12/2026).
   */
  entidad?: string;
  referenciaBases?: string;
  /** Quién absuelve: comité, jurado, oficial de compra o DEC (0099). */
  organoEvaluador?: string;
}

/** Los del prototipo de César; se puede escribir otro. */
export const ORGANOS_EVALUADORES = ['Comité de selección', 'Jurado', 'Oficial de compra', 'Dependencia encargada de las contrataciones (DEC)'] as const;

/** El documento entero, en cualquiera de sus dos caras. */
export interface Pliego {
  encabezado: Encabezado;
  formulaciones: Formulacion[];
  /** Presentes solo en la absolución, emparejadas por número. */
  absoluciones: Absolucion[];
}

/** Los rótulos del escrito de una consulta, en su orden. */
export const TRAMOS_DE_CONSULTA = [
  'Referencia',
  'Qué dicen las bases',
  'Qué dice la norma',
  // Una consulta no denuncia nada: «A-LexIA no debe inventar
  // incumplimientos para justificar una consulta» (César, documento 32).
  'Por qué conviene aclararlo',
  'Qué puede pasar si queda así',
  'Solicitud',
] as const;

/** Los rótulos del escrito de una observación, en su orden. */
export const TRAMOS_DE_OBSERVACION = [
  'Referencia',
  'Qué dicen las bases',
  'Qué dice la norma',
  'Por qué no se cumple',
  'Qué puede pasar si queda así',
  'Solicitud',
] as const;

/** Las columnas de la tabla, en el orden del modelo. */
export const COLUMNAS_FORMULACION = [
  'N.°',
  'Tipo de formulación',
  'Sección',
  'Numeral',
  'Literal',
  'Pág.',
  'Consulta u observación',
  'Artículo y norma que se vulnera',
] as const;

export const COLUMNAS_ABSOLUCION = [
  'N.°',
  'Tipo de formulación',
  'Sección',
  'Numeral',
  'Literal',
  'Pág.',
  'Consulta u observación',
  'Precisión de aquello que se incorporará en las Bases a integrarse, de corresponder',
] as const;

/** El escrito en texto corrido, para compararlo, buscar en él o resumirlo. */
export function textoDelEscrito(tramos: Tramo[]): string {
  return tramos
    .map((t) => [t.rotulo ?? '', ...t.parrafos, ...(t.vinetas ?? []).map((v) => `${v.titulo ?? ''} ${v.texto}`)].join(' ').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * De qué trata, para la tabla: el tema escrito o, si no hay, el comienzo de
 * lo que se plantea, sin la referencia (prototipo de César).
 */
export function temaDe(f: Pick<Formulacion, 'tema' | 'cuerpo' | 'ubicacion'>): string {
  if (f.tema.trim()) return f.tema.trim();
  const conTexto = f.cuerpo.filter(tramoTieneTexto);
  const tramo = conTexto.find((t) => t.rotulo && t.rotulo !== 'Referencia') ?? conTexto.find((t) => !t.rotulo) ?? conTexto[0];
  const texto = tramo ? textoDelEscrito([{ ...tramo, rotulo: null }]).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim() : '';
  if (!texto) return f.ubicacion.numeral ? `Numeral ${f.ubicacion.numeral}` : '';
  return texto.length <= 90 ? texto : `${texto.slice(0, 88).replace(/\s\S*$/, '')}…`;
}

/** Un tramo vacío no aporta nada al documento. */
export function tramoTieneTexto(t: Tramo): boolean {
  return (
    t.parrafos.some((p) => p.trim().length > 0) ||
    (t.vinetas ?? []).some((v) => v.texto.trim().length > 0)
  );
}

/**
 * Qué le falta a una entrada para poder presentarse.
 *
 * Se comprueba contra el modelo, no contra el gusto: una observación sin
 * sustento jurídico o sin solicitud no es una observación, y el comité
 * la tiene por no presentada.
 */
export function faltasDeFormulacion(f: Formulacion): string[] {
  const faltas: string[] = [];
  if (!f.ubicacion.numeral.trim()) faltas.push('el numeral de las bases');
  if (!f.ubicacion.pagina.trim()) faltas.push('el folio');

  const rotulos = f.cuerpo.filter(tramoTieneTexto).map((t) => (t.rotulo ?? '').toLowerCase());
  // Los que César marca «cuando corresponda» o «según el hallazgo» no se
  // exigen (documento 32, «Tratamiento diferenciado»).
  const exigidos = f.tipo === 'consulta' ? [TRAMOS_DE_CONSULTA[0], TRAMOS_DE_CONSULTA[5]] : TRAMOS_DE_OBSERVACION.filter((_, i) => i !== 4);
  for (const r of exigidos) {
    if (!rotulos.some((x) => x.includes(r.toLowerCase()))) {
      faltas.push(`el apartado «${r}»`);
    }
  }
  if (f.tipo === 'observacion' && !f.normaVulnerada.trim()) {
    faltas.push('el artículo y la norma que se vulnera');
  }
  for (const a of f.avisos ?? []) faltas.push(`la cita «${a.cita}»`);
  return faltas;
}

/** Lo mismo para una absolución. */
export function faltasDeAbsolucion(a: Absolucion): string[] {
  const faltas: string[] = [];
  if (a.fundamentos.filter(tramoTieneTexto).length === 0) faltas.push('los fundamentos');
  if (!a.conclusion.trim()) faltas.push('la conclusión');
  if (
    (a.decision === 'acoge' || a.decision === 'acoge_parcialmente') &&
    !a.precisionEnBases.trim()
  ) {
    faltas.push('qué se incorpora a las bases integradas');
  }
  for (const p of a.precisiones ?? []) if (!p.respuesta.trim()) faltas.push(`lo que debe precisar la entidad: ${p.pregunta}`);
  for (const aviso of a.avisos ?? []) faltas.push(`la cita «${aviso.cita}»`);
  faltas.push(...cifrasQueNoCuadran(a));
  return faltas;
}

/** «36 meses», «2 años», «1 500 m²», «8 UIT», «10 %», con la unidad normalizada. */
const CIFRA = /(\d[\d.,\s]*\d|\d)\)?\s*(meses|mes|años|año|días|día|m²|m2|metros cuadrados|uit|%|por ciento)(?![a-záéíóúñ])/gi;
const UNIDAD: Record<string, string> = { mes: 'meses', año: 'años', día: 'días', m2: 'm²', 'metros cuadrados': 'm²', 'por ciento': '%' };

function cifras(texto: string): Map<string, Set<string>> {
  const salida = new Map<string, Set<string>>();
  for (const m of (texto ?? '').matchAll(CIFRA)) {
    const unidad = UNIDAD[m[2].toLowerCase()] ?? m[2].toLowerCase();
    // «1,500», «1.500» y «1 500» son mil quinientos: un separador seguido
    // de tres cifras separa miles; si no, es el decimal.
    const crudo = m[1].replace(/\s/g, '');
    const numero = /^\d{1,3}([.,]\d{3})+$/.test(crudo) ? crudo.replace(/[.,]/g, '') : crudo.replace(/,/g, '.');
    if (!salida.has(unidad)) salida.set(unidad, new Set());
    salida.get(unidad)!.add(String(Number(numero)));
  }
  return salida;
}

/**
 * La precisión que entra a las bases integradas tiene que decir lo mismo
 * que la conclusión. En una absolución de los ejemplos del doc 29 de César
 * (21/12/2026) se ratificaba «sesenta (60) meses» y el texto que se
 * incorporaba decía «treinta y seis (36) meses». Solo se compara la misma unidad
 * —meses con meses, m² con m²— y solo avisa: lo decide el comité.
 */
export function cifrasQueNoCuadran(a: Absolucion): string[] {
  if (a.decision === 'no_acoge' || !a.precisionEnBases.trim() || !a.conclusion.trim()) return [];
  const enLaConclusion = cifras(a.conclusion);
  const enLaPrecision = cifras(a.precisionEnBases);
  const faltas: string[] = [];
  for (const [unidad, numeros] of enLaPrecision) {
    const dice = enLaConclusion.get(unidad);
    if (!dice) continue;
    const distintas = [...numeros].filter((n) => !dice.has(n));
    if (distintas.length) {
      faltas.push(`la precisión dice ${distintas.map((n) => `${n} ${unidad}`).join(', ')} y la conclusión ${[...dice].map((n) => `${n} ${unidad}`).join(', ')}`);
    }
  }
  return faltas;
}

/**
 * Cifras de la absolución que no salen de ningún documento del caso.
 *
 * César, doc 30, pregunta 9: «en ninguno de los casos A-LexIA DEBE presumir o
 * inventar una respuesta sin respaldo». El respaldo es lo que presentó el
 * participante, las bases, el informe del área usuaria, lo que precisó la
 * entidad y las fuentes de la biblioteca. Avisa; no borra.
 */
export function cifrasSinRespaldo(a: Pick<Absolucion, 'conclusion' | 'precisionEnBases'>, respaldo: string): AvisoDeCita[] {
  const conocidas = cifras(respaldo);
  const avisos: AvisoDeCita[] = [];
  for (const [unidad, numeros] of cifras(`${a.conclusion}\n${a.precisionEnBases}`)) {
    for (const n of numeros) {
      if (!conocidas.get(unidad)?.has(n)) {
        avisos.push({ cita: `${n} ${unidad}`, motivo: 'la cifra no consta en las bases, en el informe ni en lo que precisó la entidad: confírmala o quítala' });
      }
    }
  }
  return avisos;
}
