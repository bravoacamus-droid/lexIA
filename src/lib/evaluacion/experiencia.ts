/**
 * La experiencia del postor en la especialidad, contratación por
 * contratación, con las reglas del Tribunal aplicadas por código.
 *
 * POR QUÉ
 *
 * César, documento 14 (16/10/2026), sobre el servicio de estructura
 * metálica y cobertura de Socos: A-LexIA dio por calificado a ARLETTCONS
 * S.A.C., que acreditó su experiencia con un CONTRATO DE EJECUCIÓN DE OBRA
 * y su acta de recepción. Dos errores:
 *   · El objeto convocado es un SERVICIO, y una obra es un objeto distinto
 *     (Anexo I del Reglamento). El Tribunal declaró la nulidad de
 *     procedimientos de servicios cuyas bases admitían obras como
 *     «servicios similares» (Resoluciones N° 5325-2026-TCP-S6,
 *     8067-2026-TCP-S3 y 7146-2026-TCP-S3; esta última recoge que los
 *     evaluadores no pueden tomar contratos de obra como si fueran de
 *     servicios).
 *   · Aun en obras, el acta de recepción que no dice el monto ejecutado no
 *     acredita la experiencia: hace falta un documento de cierre con el
 *     monto total (Acuerdo de Sala Plena N° 002-2023/TCE), y si el
 *     contrato tuvo adicionales, deductivos o ampliaciones, los documentos
 *     que los sustentan o una liquidación con el monto final.
 *
 * Respuestas de César del 11/12/2026:
 *   · Pregunta 7, contrato modificado: si el documento de conclusión
 *     (liquidación, constancia de prestación, acta de recepción) dice con
 *     claridad el monto final ejecutado, se computa ese monto; solo se
 *     excluye si hubo modificaciones y falta ese documento, «únicamente por
 *     falta de certeza sobre la cifra final, no por el solo hecho de haberse
 *     modificado el contrato».
 *   · Pregunta 8, consorcio anterior: sin la promesa o el contrato de aquel
 *     consorcio con el porcentaje de obligaciones explícito, la experiencia
 *     se excluye y se recalcula. Antes se computaba al 100 %, con tope en
 *     lo declarado.
 *   · Pregunta 6, copia ilegible: no se computa mientras no se lea. Desde el
 *     30/12/2026, si de ella depende llegar a lo exigido, decide el comité con
 *     las dos posiciones del Tribunal (`copia_ilegible`, en
 *     `criterios-resueltos.ts`); antes no se admitía subsanar.
 * Dentro de la lectura general el modelo no hacía esta cuenta. Aquí una
 * consulta corta lista cada contratación con sus documentos y montos, y
 * las reglas las aplica el código.
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { criterioEnTexto, CRITERIOS } from '@/lib/normativa/criterios-resueltos';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import type { ContratacionEvaluada, EstadoDeLaPieza, FichaRequisito, Resultado } from './etapas';
import { aniosDeLaExperiencia, fechaDeReferencia, juzgarAntiguedad, type Antiguedad } from './antiguedad';
import { plano } from './equipos';
import { hayPromesaDeConsorcio } from './identificacion';
import { preguntarALasPaginas, type LectorDePaginas } from './lectura-visual';
import { clasificarObra, NOMBRE_ESPECIALIDAD, exigidaPorLasBases, fraseDelJuicio, juzgarEspecialidad, tramoDeLaEspecialidad, type Exigida } from './especialidades-de-obra';
import { dia } from './dias';
import { numeroEnLetras } from './precio';
import { declaracionQueSobra, reorganizacionDe, type Reorganizacion } from './reorganizacion-societaria';

type Objeto = 'servicio' | 'obra' | 'bien';

/** Qué se contrata, según cómo las Bases definen la experiencia. */
export function objetoDeLasBases(extracto: string, textoBases: string): Objeto {
  const e = plano(extracto);
  if (/servicios iguales o similares|servicios similares/.test(e)) return 'servicio';
  if (/obras? similares|obras iguales/.test(e)) return 'obra';
  if (/bienes iguales o similares|bienes similares/.test(e)) return 'bien';
  if (/ejecucion de obras? en la especialidad/.test(e)) return 'obra';
  const inicio = plano(textoBases.slice(0, 20_000));
  if (/ejecucion de (la )?obra|licitacion publica (abreviada )?(para|de) obras/.test(inicio)) return 'obra';
  if (/servicio/.test(inicio)) return 'servicio';
  return 'bien';
}

/** Si la definición de similares de un servicio admite obras: vicio de las Bases. */
export function similaresIncluyenObras(extracto: string): boolean {
  const e = plano(extracto);
  const similares = e.slice(Math.max(0, e.search(/servicios similares|similares a/)), e.search(/acreditacion/) > 0 ? e.search(/acreditacion/) : undefined);
  return /ejecucion de obras?|obras? (en general|civiles|de edificacion)|edificaciones|obra publica/.test(similares);
}

export interface Contratacion {
  n: string;
  cliente: string;
  objeto: string;
  tipo: Objeto | 'otro';
  folio: string;
  montoDeclarado: number;
  montoQueConsta: number | null;
  documentoDeCierre: string;
  participacion: number;
  /** Se ejecutó en un consorcio y no se acredita el porcentaje con su promesa o contrato. */
  consorcioSinPorcentaje: boolean;
  tieneModificaciones: boolean;
  sustentoModificaciones: string;
  /** Un documento de conclusión dice el monto final ejecutado; null si las lecturas no lo dicen. */
  montoFinalCierto: boolean | null;
  /** Lo que se descartó al revisarla: un cierre ilegible, pagos del SIAF. */
  notas: string[];
  /** Por qué no es seguro que sea similar, o vacío. */
  similarDudoso: string;
  /** Lo que sí es similar de una factura mezclada o de otra clase; sin esto, se computa entera. */
  parteSimilar?: ParteSimilar;
  /** Se descartó entera por una regla de César: su razón ya está en `notas`. */
  descartada: boolean;
  /** El tipo y número del contrato u orden, comprobado en sus páginas (maqueta de César, 22/12/2026). */
  contrato?: string;
  montoDelContrato?: number;
  /** La subespecialidad de la obra según la RD N° 0016-2025-EF/54.01, para el detalle. */
  especialidad?: string;
  /** De qué especialidad es la obra, sea o no la pedida; y lo que César pide ver de cada contrato (28/12/2026). */
  clasificacion?: { especialidad: string; subespecialidad: string };
  fechaInicio?: string;
  fechaTermino?: string;
  participacionDe?: string;
  /** Lo que no cuadra entre los documentos del contrato (César, doc 26). */
  incongruencias: string[];
  /** Un monto que en números y en letras no coincide: el monto que consta no es seguro. */
  montoIncongruente: boolean;
  /** Conformada o pagada antes del período que admiten las Bases (`antiguedad.ts`). */
  antiguedad?: Antiguedad;
  /** El contratista que nombran sus documentos, si no es el postor ni uno de sus integrantes. */
  contratistaAjeno?: string;
  /** Lo que la oferta prueba de la relación entre esa empresa y el postor (César, doc 32, 28/12/2026). */
  reorganizacion?: Reorganizacion;
  /** Su cierre solo dice el monto contratado, no el ejecutado, facturado o pagado. */
  soloContratado?: { monto: number; comprobado: boolean };
  /** Lo que diría su cierre si la copia se leyera: no se computa, y decide el comité. */
  ilegible?: number;
}

const CONTRATADO = /(?:monto|importe|valor|precio)\s+(?:total\s+)?(?:contractual|contratad[oa]|adjudicad[oa]|del?\s+(?:l?a?\s*)?(?:contrato|orden|[íi]tem))(?!\s*(?:final|actualizad|vigente))/i;
const EJECUTADO = /ejecutad|facturad|pagad|cancelad|conforme|conformidad\s+(?:es|asciende|por)|liquida|valorizad|monto\s+(?:total\s+)?de\s+la\s+prestaci/i;

/**
 * Con qué rótulo aparece un monto en los documentos de cierre: «contratado»
 * si TODAS las veces lo precede «monto contractual» o parecido; «ejecutado»
 * si alguna dice que se ejecutó, facturó o pagó; null si no se sabe.
 *
 * César, doc 30, respuesta 12 (22/12/2026): se aplica la Resolución
 * N° 3723-2026-TCP-S4, y reemplaza su regla del 17/10/2026, que aceptaba el
 * monto contractual en una constancia de cumplimiento total.
 */
export function rotuloDelMonto(paginas: string[], monto: number): 'contratado' | 'ejecutado' | null {
  const texto = paginas.join('\n').replace(/\s+/g, ' ');
  let contratado = 0;
  let veces = 0;
  for (const m of texto.matchAll(/\d{1,3}(?:[ ,.']\d{3})*(?:[.,]\d{2})?(?!\d)|\d+(?:[.,]\d{2})?(?!\d)/g)) {
    const n = Number(m[0].replace(/[.,](?=\d{2}$)/, '#').replace(/[^\d#]/g, '').replace('#', '.'));
    if (Math.abs(n - monto) > 1) continue;
    veces++;
    const antes = texto.slice(Math.max(0, m.index! - 90), m.index!);
    // Manda el rótulo más cercano al número.
    const ultimo = (rx: RegExp) => Math.max(-1, ...[...antes.matchAll(new RegExp(rx.source, 'gi'))].map((x) => x.index!));
    const c = ultimo(CONTRATADO);
    const e = ultimo(EJECUTADO);
    if (e > c) return 'ejecutado';
    if (c >= 0) contratado++;
  }
  return veces > 0 && contratado === veces ? 'contratado' : null;
}

/**
 * Primer paso: qué contrataciones declara el postor y en qué páginas están
 * sus documentos. Segundo paso: cada contratación por separado, solo con
 * sus páginas. En una sola consulta con cien páginas, la lectura de los
 * montos de Grupo Constructor Ore cambiaba de corrida en corrida (un
 * contrato aparecía y otro se perdía).
 */
const LISTAR = `Lees la parte de una oferta donde el postor acredita su EXPERIENCIA EN LA ESPECIALIDAD. Lista CADA contratación que declara (normalmente en el Anexo de experiencia del postor) y las PÁGINAS («=== Página N ===») donde están SUS documentos: contrato u orden, adendas, conformidades, constancias, actas, liquidaciones, facturas, constancias de pago o de transferencia, estados de cuenta.
Además: "esMype": true si el postor acredita ser micro o pequeña empresa (constancia REMYPE, declaración en el anexo), false si no.
Devuelve SOLO JSON: {"esMype": false, "contrataciones": [{"n": "1", "cliente": "", "objeto": "", "montoDeclarado": 0, "paginas": [12, 13, 14]}]}`;

const REVISAR = `Revisas UNA contratación que un postor presenta como experiencia, con las páginas de sus documentos:
· "tipo": "obra" si es un contrato de ejecución de obra (o su acta de recepción de obra, liquidación de obra, valorizaciones); "servicio" si es un contrato u orden de servicio; "bien" si es una compra de bienes.
· "montoQueConsta": el monto ejecutado, facturado o pagado que dice un documento de CIERRE (conformidad, constancia de prestación o de cumplimiento, acta de recepción que indique el monto, resolución de liquidación). Si ningún documento de cierre dice el monto —por ejemplo, un acta que solo certifica la entrega o la culminación—, null. El monto CONTRATADO («monto contractual», «monto del contrato», «monto adjudicado») NO es monto que consta, tampoco en una constancia que certifica el cumplimiento total: eso va en "montoContratado". Una conformidad parcial (de una entrega) acredita solo el monto de esa entrega.\n· "montoContratado": el monto que un documento de cierre nombra solo como contratado, contractual o adjudicado, sin decir que es el ejecutado, facturado, pagado o conforme; null si no hay.
· "pagosTotal": la SUMA de esos pagos.
· "pagos": CADA comprobante de pago (factura) con el documento que acredita su cancelación: [{"comprobante": "número de la factura", "monto": número, "fecha": "fecha de EMISIÓN del comprobante, dd/mm/aaaa", "pagina": número, "medio": ""}]. "medio" es el documento de la cancelación: "deposito" (constancia de depósito o voucher bancario), "transferencia" (constancia de transferencia emitida por el BANCO), "nota_abono", "estado_cuenta" (reporte o estado de cuenta del banco), "cancelado_en_comprobante" (la factura dice «cancelado» con sello y firma), "retencion" (comprobante de retención electrónico de la SUNAT), "detraccion" (constancia de depósito de la DETRACCIÓN —SPOT— en la cuenta del Banco de la Nación: no es el pago al proveedor), "siaf" (comprobante de pago, constancia o reporte del SIAF de la Entidad, aunque mencione un banco o una «transferencia a cuenta de terceros»), u "otro". No sumes: lista.
· "documentoDeCierre": cuál documento de cierre hay y su página («acta de recepción de obra, página 45, no indica monto»).
· "paginasCierre": las páginas de los documentos de cierre (conformidad, constancia, acta) de los que tomaste "montoQueConsta".
· "fechaCierre": la fecha de EMISIÓN de ese documento de cierre (la conformidad, la constancia o el acta), dd/mm/aaaa; si hay varios, la del que acredita la ejecución total o, si son parciales, la del último. Vacío si no tiene fecha.
· "contrato": el tipo y el número del contrato u orden, copiado literal («Contrato N° 012-2024-ENTIDAD», «Orden de Servicio N° 451»); vacío si no consta.
· "fechaInicio" y "fechaTermino": la fecha en que INICIÓ y la fecha en que TERMINÓ la prestación o la obra, dd/mm/aaaa, tal como constan en sus documentos (orden de inicio, entrega de terreno, contrato con fecha cierta; acta de culminación o de recepción, conformidad, constancia). No las calcules con el plazo ni uses la fecha de emisión de la conformidad si el documento no dice que ese día terminó; vacío si no constan.
· "contratista": el nombre o la razón social del CONTRATISTA que figura en el contrato, la orden o la conformidad (quien ejecutó la prestación), copiado literal; vacío si no consta.
· "enConsorcio": true si el contrato lo ejecutó un CONSORCIO del que el postor (o el integrante que aporta la experiencia) formó parte ANTES —el consorcio que postula ahora, con su promesa del Anexo N° 4, no cuenta—: el contrato, la orden o la conformidad nombran a un «CONSORCIO …» como contratista; false si lo ejecutó solo.
· "participaciones": si se ejecutó EN CONSORCIO, el porcentaje de CADA consorciado de aquel consorcio, según su PROMESA FORMAL o su CONTRATO DE CONSORCIO: [{"integrante": "nombre o razón social", "porcentaje": número, "cita": "frase LITERAL donde consta"}]. Lista vacía si esos documentos no están o no lo dicen.
· "participacion": si se ejecutó EN CONSORCIO, el porcentaje de las obligaciones que tuvo en aquel consorcio el postor o el integrante que la aporta; 100 si la ejecutó solo. "citaParticipacion": la frase LITERAL de la PROMESA FORMAL o del CONTRATO DE CONSORCIO de entonces donde consta ese porcentaje (vacío si esos documentos no están en las páginas o no lo dicen; lo que declara el postor en su anexo de experiencia o una constancia no cuentan).
· "tieneModificaciones": true si hay adicionales, deductivos, reajustes, ampliaciones con mayores costos, adendas que cambian el monto, o un monto final distinto del contratado.
· "sustentoModificaciones": qué documentos sustentan esas modificaciones o el monto final, o vacío.
· "montoFinalCierto": true si un documento de CONCLUSIÓN (resolución de liquidación, constancia de prestación, acta de recepción o conformidad) dice con claridad el monto FINAL total ejecutado o pagado, con las modificaciones incluidas; false si ningún documento de conclusión lo dice.
· "modalidad", según el contrato u orden: "suministro" (bienes entregados de forma periódica, continuada o en entregas sucesivas a lo largo de un período), "periodica" (servicio de ejecución periódica o continuada), "unica" (entrega única de bienes o servicio de ejecución única). "citaModalidad": la frase del contrato que lo muestra.
· "conformidadTotal": true si algún documento de cierre acredita la ejecución TOTAL del contrato u orden; false si solo hay conformidades de entregas o avances parciales.
· "organoConformidad": quién debe otorgar la conformidad según el contrato (literal: «el área usuaria», «el residente, el supervisor y el jefe de infraestructura»…); vacío si no lo dice. "firmantesConformidad": quiénes firman las conformidades presentadas (nombre y cargo). "organoCompleto": true si las firman todos los que el contrato designa —si el contrato dice «área usuaria», basta quien pertenece a ella, por ejemplo el residente o el supervisor de obra—; false si falta alguno de los designados; null si el contrato no lo dice. Esto se evalúa SOLO sobre las CONFORMIDADES: la constancia de prestación o de cumplimiento la emite la entidad —su órgano de contrataciones o abastecimiento— una vez otorgada la conformidad (art. 124 del Reglamento) y vale por sí misma; si el cierre es una constancia, "organoCompleto" es null.
· "esSimilar": true si lo contratado es igual o similar a lo que las Bases definen como similar (se te da la definición; en OBRAS, la especialidad, las subespecialidades y las tipologías que admiten: una obra de otra especialidad —una carretera donde piden edificaciones deportivas— no lo es; en BIENES, si la definición se limita a una clase, forma o presentación —«medicamentos semisólidos y líquidos»—, solo lo es lo de esa clase: las tabletas no); false si claramente no lo es; null si no se puede saber o si la misma factura u orden mezcla bienes similares con otros que no lo son (di en "motivoSimilar" cuáles son y cuánto suman los que sí). "motivoSimilar": por qué.
· "nombreDeLaObra": en obras y consultorías de obra, el nombre de la obra (o de la obra supervisada) COPIADO LITERAL del contrato, el acta de recepción o la liquidación; vacío si no es de obra.
· "montosEnLetras": cada monto que el contrato, el acta, la conformidad, la constancia o la liquidación escriben en números Y en letras: [{"pagina": número, "enNumeros": "S/ 1,234,567.89" tal cual, "enLetras": "un millón doscientos… con 89/100 soles" tal cual}].
· "incongruencias": lo que NO cuadra entre los documentos de esta contratación: el monto o la fecha que el contrato, el acta de recepción, la liquidación, las adendas, los adicionales, los deductivos o la constancia dicen distinto entre sí; un monto en números distinto del de letras; una fecha de recepción anterior al inicio o a la culminación; el contratista, la obra o el número de contrato distintos entre documentos. [{"que": "lo que no cuadra, con las dos cifras o fechas", "paginas": [números]}]. Lista vacía si todo cuadra. Las modificaciones sustentadas (un adicional aprobado que explica el monto final) no son incongruencias.
Copia cifras sin separador de miles. No completes lo que no consta.
Devuelve SOLO JSON: {"nombreDeLaObra": "", "contrato": "", "fechaInicio": "", "fechaTermino": "", "contratista": "", "montosEnLetras": [], "incongruencias": [], "tipo": "obra"|"servicio"|"bien"|"otro", "montoQueConsta": null, "montoContratado": null, "pagosTotal": 0, "pagos": [], "documentoDeCierre": "", "paginasCierre": [], "fechaCierre": "", "enConsorcio": false, "participaciones": [], "participacion": 100, "citaParticipacion": "", "tieneModificaciones": false, "sustentoModificaciones": "", "montoFinalCierto": null, "modalidad": "suministro"|"periodica"|"unica", "citaModalidad": "", "conformidadTotal": false, "organoConformidad": "", "firmantesConformidad": "", "organoCompleto": null, "esSimilar": null, "motivoSimilar": ""}`;

/**
 * Cuándo vale una conformidad PARCIAL, quién debe emitirla y si la
 * experiencia es similar. César, 18/10/2026, sobre el folio 41 de EDDU
 * CONTRATISTAS:
 *   · «si estuviéramos en el SUPUESTO DE EJECUCIÓN ÚNICA, mientras no se
 *     demuestre la ejecución total del contrato, no correspondería reconocer
 *     la ejecución PARCIAL, esto solo puede suceder en una ejecución
 *     periódica, o continuada o suministro de bienes»;
 *   · «se debe evaluar en el contrato quien está a cargo de emitir la
 *     conformidad […] deben ser emitidos por el total del órgano competente
 *     […]. En este caso en particular, solo dice área usuaria, […] se podría
 *     considerar como válido dado que la conformidad está firmado por el
 *     residente y supervisor»;
 *   · determinar el monto ejecutado, «no solo demostrar su entrega», y que
 *     la experiencia esté alineada a lo IGUAL o SIMILAR de las bases.
 * Son juicios del modelo sobre el contrato: una contratación solo se
 * descarta por ellos si las DOS lecturas coinciden.
 */
export function descarteDeCesar(lecturas: Array<Record<string, unknown>>, pagado = 0, declarado = 0): string | null {
  const todas = (f: (l: Record<string, unknown>) => boolean) => lecturas.length > 0 && lecturas.every(f);
  if (todas((l) => l.esSimilar === false)) {
    return `no corresponde ${lecturas.every((l) => l.tipo === 'obra') ? 'a la especialidad y las subespecialidades' : 'a bienes o servicios iguales o similares a los'} que definen las Bases (${String(lecturas[0].motivoSimilar ?? '').trim()})`;
  }
  // Lo de la conformidad parcial y lo de quién la firma son reglas sobre la
  // CONFORMIDAD. Las Bases estándar admiten, en su lugar, «(ii) comprobantes
  // de pago cuya cancelación se acredite documental y fehacientemente»: con
  // la factura pagada entera no hay conformidad que juzgar. En la LP
  // Abreviada 003-2026-REDPUQUIO (13/12/2026) se descartaron así dos
  // facturas con su abono en el estado de cuenta, por «ejecución parcial».
  // El margen es la retención del IGV (3 %) o la detracción (hasta 12 % en
  // servicios): lo que llega a la cuenta es menos que la factura.
  if (pagado > 0 && declarado > 0 && pagado >= declarado * 0.88) return null;
  // Sin ningún documento de cierre tampoco hay conformidad que descartar:
  // la contratación queda como «no consta el monto».
  if (todas((l) => !(Number(l.montoQueConsta) > 0) && !String(l.documentoDeCierre ?? '').trim())) return null;
  if (todas((l) => l.modalidad === 'unica' && l.conformidadTotal === false)) {
    return 'es de ejecución única y solo se acredita una ejecución parcial: mientras no se demuestre la ejecución total del contrato no se reconoce la parcial (solo cabe en el suministro de bienes o en la prestación periódica o continuada)';
  }
  if (todas((l) => l.organoCompleto === false)) {
    const l = lecturas[0];
    return `la conformidad no la emite todo el órgano que designa el contrato (${String(l.organoConformidad ?? '').trim() || 'según el contrato'}; firman: ${String(l.firmantesConformidad ?? '').trim() || 'no consta'})`;
  }
  return null;
}

/**
 * La factura pagada que se comprueba sin el modelo: su importe está en la
 * factura y, como abono, en una página del banco. En la LP Abreviada
 * 003-2026-REDPUQUIO la lectura veía el abono de una factura y no el de la
 * otra, en la misma hoja del estado de cuenta, y cambiaba de corrida en
 * corrida. Con retención del IGV llega el 97 %. Devuelve el importe de la
 * factura, o 0.
 */
export function pagoPorElBanco(paginas: string[], declarado: number): number {
  if (!(declarado > 0)) return 0;
  const cifras = (p: string) =>
    // «1,250.00-» y «S/ -2.60» son cargos, no abonos.
    [...p.matchAll(/(-\s*)?(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(?!\d)(\s?-(?!\s*\d))?/g)].filter((m) => !m[1] && !m[4]).map((m) => Number(`${m[2].replace(/,/g, '')}.${m[3]}`));
  const tiene = (p: string, n: number, margen: number) => cifras(p).some((x) => Math.abs(x - n) <= margen);
  const esFactura = (p: string) => /FACTURA|BOLETA\s+DE\s+VENTA|IMPORTE\s+TOTAL|MONTO\s+NETO/i.test(p);
  const esBanco = (p: string) =>
    /ESTADO\s+DE\s+CUENTA|MOVIMIENTOS?\s+DE\s+(?:LA\s+)?CUENTA|CUENTA\s+CORRIENTE|NOTA\s+DE\s+ABONO|CARGO\s*\/\s*ABONO|VOUCHER|CONSTANCIA\s+DE\s+(?:DEP[ÓO]SITO|TRANSFERENCIA)/i.test(p) &&
    !esFactura(p) &&
    !/\bSIAF\b|NOTA\s+DE\s+PAGO/i.test(p);
  const facturas = paginas.filter((p) => esFactura(p) && tiene(p, declarado, 0.02));
  if (facturas.length === 0) return 0;
  const bancos = paginas.filter(esBanco);
  if (bancos.some((p) => tiene(p, declarado, 0.02))) return declarado;
  const conRetencion = facturas.some((p) => /retenci[óo]n/i.test(p));
  return conRetencion && bancos.some((p) => tiene(p, declarado * 0.97, 1)) ? declarado : 0;
}

/**
 * Si lo comprado es de la clase que las Bases definen como similar, en una
 * pregunta aparte. Entre los veinte datos de REVISAR, el modelo daba por
 * similar una factura de tabletas donde las Bases piden medicamentos
 * semisólidos y líquidos.
 *
 * César (14/12/2026, respuesta 2): las tabletas no son similares ahí, y de
 * una factura que mezcla solo se computa lo que el propio documento permite
 * separar; si el monto es global, no se computa. El modelo dice de qué clase
 * es cada renglón y la cuenta la hace `parteSimilar`.
 */
const SIMILITUD = `Comparas los BIENES de una factura u orden con lo que las Bases de un procedimiento definen como bienes SIMILARES.
Lee la definición palabra por palabra. Si se limita a una clase, forma, presentación, material o uso, solo es similar lo que es de esa clase: «medicamentos semisólidos y líquidos» son cremas, ungüentos, jarabes, suspensiones y soluciones; las tabletas y cápsulas no. Si la definición es general («medicamentos en general»), todo lo del rubro es similar.
"similar": "si" (todos los bienes lo son), "no" (ninguno lo es), "mezcla" (unos sí y otros no), "no_se_sabe" (no constan los bienes).
"motivo": en una frase, qué bienes quedan fuera y por qué según la definición; vacío si todos son similares.
"renglones": solo si es "mezcla", TODOS los renglones de la factura o facturas, también los que no son similares, con su importe copiado tal como está (el importe del renglón, no el precio unitario). Si el documento no trae el importe de cada bien, [].
Devuelve SOLO JSON: {"similar": "si|no|mezcla|no_se_sabe", "motivo": "", "renglones": [{"bien": "", "importe": 0, "similar": true}]}`;

async function lecturaDeSimilitud(definicion: string, documentos: string[]): Promise<Record<string, unknown> | null> {
  try {
    const { text } = await generateText({
      model: chatModel,
      system: SIMILITUD,
      prompt: `DEFINICIÓN DE LAS BASES: ${definicion}

DOCUMENTOS DE LA CONTRATACIÓN:
${documentos.join('\n').slice(0, 60_000)}`,
      temperature: 0,
      maxTokens: 12_000,
      abortSignal: AbortSignal.timeout(90_000),
    });
    const o = parseJsonLoose(text) as Record<string, unknown> | null;
    const s = String(o?.similar ?? '');
    if (s === 'si') return { esSimilar: true };
    return s === 'no' || s === 'mezcla' ? { esSimilar: false, similar: s, motivoSimilar: String(o?.motivo ?? ''), renglones: o?.renglones } : null;
  } catch {
    // Sin esta lectura quedan las otras dos.
    return null;
  }
}

export interface ParteSimilar {
  monto: number;
  /** Los renglones del documento suman su total: la cuenta es exacta. Si no, lo excluido lo confirma el comité cuando decide el resultado. */
  cuadra: boolean;
  nota: string;
}

/**
 * Cuánto de una contratación es similar, o null si lo es entera o no se
 * sabe. Los importes tienen que estar en el documento y sumar lo que consta
 * (con o sin IGV). Cita la 8323-2026-TCP-S1, que es la que no computó un
 * monto global; en la 9380-2026-TCP-S2 el Tribunal sí lo computó, porque los
 * documentos mostraban una sola prestación y era similar. La
 * 8872-2026-TCP-S4 no reconoció «total ni parcialmente» una factura de
 * bienes que no estaban en la definición de las Bases, sin inferir usos que
 * el postor no acreditó (César, 14/12/2026: citar las de la biblioteca que
 * sí traten de la regla).
 */
export function parteSimilar(lectura: Record<string, unknown> | null, consta: number, documentos: string): ParteSimilar | null {
  if (lectura?.esSimilar !== false) return null;
  const motivo = String(lectura.motivoSimilar ?? '').trim().replace(/\.$/, '');
  const porQue = motivo ? ` (${motivo})` : '';
  if (lectura.similar === 'no') {
    return { monto: 0, cuadra: false, nota: `lo contratado no es igual ni similar a lo que definen las Bases${porQue}; no se computa (Resolución N° 8872-2026-TCP-S4)` };
  }
  const cifras = new Set([...documentos.matchAll(/\d[\d.,]*\d|\d/g)].map((m) => Number(m[0].replace(/[,](?=\d{3}(?:\D|$))/g, '').replace(',', '.'))));
  const renglones = (Array.isArray(lectura.renglones) ? (lectura.renglones as Array<Record<string, unknown>>) : []).map((r) => ({
    importe: Number(String(r.importe ?? '').replace(/,(?=\d{3})/g, '')) || 0,
    similar: r.similar === true,
  }));
  const suma = renglones.reduce((s, r) => s + r.importe, 0);
  const cuadraCon = (n: number) => Math.abs(n - consta) <= Math.max(1, consta * 0.001);
  const factor = cuadraCon(suma) ? 1 : cuadraCon(suma * 1.18) ? 1.18 : 0;
  if (!renglones.length || !factor || !renglones.every((r) => r.importe > 0 && cifras.has(r.importe))) {
    return {
      monto: 0,
      cuadra: false,
      nota: `incluye bienes similares y otros que no lo son${porQue}, y sus documentos no permiten separar con certeza el importe de los similares; no se computa (Resolución N° 8323-2026-TCP-S1)`,
    };
  }
  const monto = Math.round(renglones.reduce((s, r) => s + (r.similar ? r.importe : 0), 0) * factor * 100) / 100;
  const S = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return {
    monto,
    cuadra: true,
    nota: `incluye bienes similares y otros que no lo son${porQue}; el documento detalla el importe de cada uno y solo se computan ${S(monto)} de ${S(consta)}, lo que corresponde a los similares`,
  };
}

/**
 * Las lecturas no coinciden en si lo contratado es similar, o ninguna lo
 * puede decir: se computa, pero lo decide el comité. Antes una discrepancia
 * se callaba: en la LP Abreviada 003-2026-REDPUQUIO las Bases definen como
 * similar la «venta de medicamentos semisólidas y líquidas» y se computó una
 * factura de tabletas sin decirlo. Solo cuando las Bases definen lo similar.
 */
export function similarEnDuda(lecturas: Array<Record<string, unknown>>, definicion: string): string {
  if (!definicion || lecturas.length === 0) return '';
  const niegan = lecturas.filter((l) => l.esSimilar === false);
  if (niegan.length === lecturas.length) return '';
  const ninguna = lecturas.every((l) => l.esSimilar === null);
  if (niegan.length === 0 && !ninguna) return '';
  const motivo = String((niegan[0] ?? lecturas[0]).motivoSimilar ?? '').trim().replace(/\.$/, '');
  return `no es seguro que sea igual o similar a lo que definen las Bases${motivo ? ` (${motivo})` : ''}`;
}

/**
 * Los medios con que las Bases estándar admiten acreditar la cancelación
 * de un comprobante: «constancia de depósito, nota de abono, reporte de
 * estado de cuenta, cualquier otro documento emitido por entidad del
 * sistema financiero que acredite el abono o mediante cancelación en el
 * mismo comprobante de pago, o comprobante de retención electrónico
 * emitido por SUNAT».
 *
 * El comprobante del SIAF no está entre ellos. César, documento 15
 * (17/10/2026), sobre EDDU CONTRATISTAS: «el reporte SIAF no es válido
 * dado que este no vendría de una entidad financiera». Antes se aceptaba
 * (documento 13, Grupo Constructor Ore); ahora solo si las Bases lo
 * admiten expresamente.
 */
const MEDIOS_DEL_SISTEMA_FINANCIERO = new Set(['deposito', 'transferencia', 'nota_abono', 'estado_cuenta', 'cancelado_en_comprobante', 'retencion']);

function medioValido(medio: unknown, aceptaSiaf: boolean): boolean {
  const m = String(medio ?? '').toLowerCase();
  if (!m) return true; // lecturas anteriores, sin el dato
  return MEDIOS_DEL_SISTEMA_FINANCIERO.has(m) || (aceptaSiaf && m === 'siaf');
}

/**
 * El criterio es el de César (17/10/2026), sobre las conformidades de EDDU
 * CONTRATISTAS: «no solo es ver el monto de la conformidad, adicional a ello
 * se tiene que ver el contenido y dar fe del contenido integral y que se
 * pueda desprender fehacientemente y de manera indubitable datos de quien
 * emite la conformidad, el cargo, si realmente hace referencia del contrato
 * de donde proviene la conformidad, si la conformidad corresponde a una
 * conformidad parcial o total y entre otros aspectos».
 */
const LEGIBLE = `Lees la IMAGEN de los documentos de cierre (conformidad, constancia de prestación o de cumplimiento, acta) de una contratación que un postor presenta como experiencia. La transcripción automática de un escaneo puede «leer» cifras que en la imagen no se distinguen.
Lista CADA documento de cierre (cada conformidad, constancia o acta; uno por entrega o por pago), con:
· "pagina": la página de la oferta donde está.
· "montoConforme": el monto de la prestación EJECUTADA o CONFORME que acredita ESE documento, sin separador de miles, solo si se lee en la imagen; null si no lo dice o no se distingue. El monto que el documento nombra solo como contratado, contractual o adjudicado no es el conforme: null. Si es la conformidad de UNA entrega de un contrato mayor, es el monto de esa entrega, no el total del contrato.
Las órdenes de compra o de servicio, las facturas, las notas de pago y los comprobantes del SIAF NO son documentos de cierre: no los listes.
Devuelve SOLO JSON: {"documentos": [{"pagina": 0, "montoConforme": null}]}`;

/**
 * La calidad de imagen de UNA página de cierre, en una consulta aparte.
 *
 * Es lo que decide si se puede dar fe de la conformidad. César (17/10/2026),
 * sobre las de EDDU CONTRATISTAS: «no solo es ver el monto […] se tiene que
 * ver el contenido y dar fe del contenido integral y que se pueda
 * desprender fehacientemente y de manera indubitable datos de quien emite
 * la conformidad, el cargo, si realmente hace referencia del contrato […],
 * si la conformidad corresponde a una conformidad parcial o total».
 * Medido el mismo día: preguntado si se «lee», el modelo descifra esas
 * conformidades y dice que sí; preguntado por la calidad de cada página por
 * separado, califica «deficientes» las tres (folios 42, 37 y 32) y
 * «nítidas» las de POZO HCJ y AGUILAR. Juntas en una consulta, solo marcaba
 * una: por eso va página por página.
 */
const CALIDAD = `Evalúas la CALIDAD DE IMAGEN de una página escaneada que es un documento de conformidad o constancia, para saber si un comité puede dar fe de su contenido íntegro. No importa si logras descifrarlo con esfuerzo: importa si un evaluador puede leerlo sin dudas.
"calidad": "nitida" (texto impreso limpio; cada carácter bien formado, incluidos tablas, cifras, sellos y firmas con su nombre y cargo), "aceptable" (algún borrón menor que no afecta ningún dato), "deficiente" (fotocopia borrosa, desvanecida o empastada; cifras, nombres, cargos o el número del contrato se adivinan o se deducen en lugar de leerse).
Devuelve SOLO JSON: {"calidad": "nitida|aceptable|deficiente", "motivo": ""}`;



/**
 * Las páginas que son documentos de cierre: una conformidad, constancia o
 * acta en su asunto o encabezado (las primeras líneas). En el cuerpo del
 * contrato también se habla de «la conformidad de la prestación», y las
 * facturas y notas de pago no son cierre.
 */
const CIERRE = /conformidad|constancia\s+de\s+(?:prestaci|cumplimiento)|acta\s+de\s+recepci/i;
const NO_CIERRE = /NOTA\s+DE\s+PAGO|FACTURA\s+ELECTR|COMPROBANTE\s+DE\s+PAGO|CL[ÁA]USULA\s+(?:PRIMERA|SEGUNDA|TERCERA|NOVENA)/i;
/**
 * Una orden de compra o de servicio tampoco es cierre, aunque traiga al pie
 * un recuadro «CONFORMIDAD» (vacío en las de POZO HCJ, que se tomaron por
 * conformidades ilegibles).
 */
const ES_ORDEN = /ORDEN\s+DE\s+(?:COMPRA|SERVICIO)|GU[ÍI]A\s+DE\s+INTERNAMIENTO/i;
const esCierre = (pagina: string) =>
  CIERRE.test(pagina.slice(0, 1400)) && !NO_CIERRE.test(pagina) && !ES_ORDEN.test(pagina.slice(0, 400));

/**
 * El medio de un pago, por el texto de su página y no por lo que dice el
 * modelo, que en una corrida marcaba como «transferencia» la nota de pago
 * del SIAF de EDDU y en la siguiente como «siaf».
 */
export function medioPorLaPagina(pagina: string | undefined, medio: unknown): unknown {
  if (!pagina) return medio;
  const siaf = /\bSIAF\b|NOTA\s+DE\s+PAGO|Expediente\s+SIAF|REGISTRO\s+SIAF/i.test(pagina);
  const banco = /ESTADO\s+DE\s+CUENTA|VOUCHER|NOTA\s+DE\s+ABONO|CONSTANCIA\s+DE\s+(?:DEP[ÓO]SITO|TRANSFERENCIA\s+(?:BANCARIA|INTERBANCARIA))/i.test(pagina);
  // La constancia de depósito de la detracción es un depósito en el Banco de
  // la Nación, pero no prueba el pago al proveedor: sola no acredita la
  // cancelación (Resolución N° 5482-2025-TCP-S3; matriz del documento 22).
  const detraccion = /DETRACCI[ÓO]N|SISTEMA\s+DE\s+PAGO\s+DE\s+OBLIGACIONES\s+TRIBUTARIAS|\bSPOT\b|D\.?\s*LEG(?:ISLATIVO)?\.?\s*N?[°º]?\s*940/i.test(pagina);
  const abono = /ESTADO\s+DE\s+CUENTA|NOTA\s+DE\s+ABONO|TRANSFERENCIA\s+(?:BANCARIA|INTERBANCARIA)/i.test(pagina);
  if (detraccion && !abono) return 'detraccion';
  return siaf && !banco ? 'siaf' : medio;
}

// La 5325 y la 8067 tratan justamente obras admitidas como «similares» en
// un servicio; la 7146, similares definidos por partidas de servicios u
// obras de mayor alcance. Las tres declararon la nulidad.
const RESOLUCIONES_OBJETO = 'Resoluciones N° 5325-2026-TCP-S6 y N° 8067-2026-TCP-S3';
const RESOLUCIONES_NULIDAD =
  'Resoluciones N° 5325-2026-TCP-S6 y N° 8067-2026-TCP-S3; en el mismo sentido, por similares definidos con partidas de obras de mayor alcance, la N° 7146-2026-TCP-S3';

/** «S/ 250,000.00» → 250000. */
function montoDe(t: string | undefined): number | null {
  if (!t) return null;
  const n = Number(t.replace(/[^\d.,]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(/,/g, '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function montosExigidos(extracto: string): { general: number | null; mype: number | null } {
  // Sin el «S/» solo con separador de miles, «equivalente a 7,014,178.41»:
  // así lo escribe la LP de Obras N° 001-2026-MDP/J; «equivalente a 1 vez
  // la cuantía» no es un monto.
  const m = extracto.match(/equivalente\s+a\s+(?:S\/\.?\s*([\d.,]+)|(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?))/i);
  // «Un monto facturado acumulado de S/ 249,001.25» (supervisión de una obra
  // vial, 17/12/2026): sin «equivalente a», no se leía y la experiencia
  // quedaba sin con qué compararse.
  const directo = m ? null : extracto.match(/monto\s+facturado\s+acumulado\s+(?:de\s+|ascendente\s+a\s+|no\s+menor\s+a\s+|m[ií]nimo\s+de\s+)?S\/\.?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i);
  const general = montoDe(m?.[1] ?? m?.[2] ?? directo?.[1]);
  // «En el caso de postores que declaren … tener la condición de micro y
  // pequeña empresa, se acredita una experiencia de S/ 55,000.00».
  const mype = montoDe(
    extracto.match(/(?:MYPE[s]?|micro\s+y\s+peque[ñn]a\s+empresa)[\s\S]{0,160}?S\/\.?\s*([\d.,]+)/i)?.[1],
  );
  return { general, mype };
}

/**
 * El monto exigido: del texto de las Bases y, si ahí no se reconoce, del
 * requisito ya leído. En la LP Abreviada de Obras N° 01-2026/GOB.REG.HVCA/C-2
 * el requisito decía «equivalente a S/. 1,401,046.62», pero la página venía
 * de un escaneo, no se reconoció en ella y la cuenta quedó sin con qué
 * compararse: a nadie se le podía decir que no llegaba (13/12/2026). Solo si
 * hay un único monto: con varios ítems no se sabe cuál es el suyo.
 */
export function montosDeLasBases(extracto: string, requisitos: Array<{ requisito: string; reglaBases: string }> = []): ReturnType<typeof montosExigidos> {
  const delTexto = montosExigidos(extracto);
  if (delTexto.general) return delTexto;
  const leidos = requisitos
    .map((r) => `${r.requisito} ${r.reglaBases}`)
    .filter((t) => /monto facturado|experiencia del postor/i.test(t))
    .map(montosExigidos)
    .filter((m) => m.general);
  const distintos = new Set(leidos.map((m) => m.general));
  return distintos.size === 1 ? { general: leidos[0].general, mype: delTexto.mype ?? leidos[0].mype } : delTexto;
}

/**
 * Lo que las Bases aceptan como experiencia, para compararlo con cada
 * contratación: el requisito entero, sin su «Acreditación». Entero y no solo
 * las frases con la palabra «similares»: la lista puede ser larga, y en una
 * obra no hay similares sino la especialidad con sus subespecialidades.
 *
 * Hasta el 13/12/2026 esta definición nunca llegaba a la revisión: la
 * expresión que la buscaba tenía un carácter de retroceso donde debía ir
 * `\b`. Sin ella, una carretera pasó por experiencia en espacios deportivos.
 */
export function definicionDeSimilares(extracto: string): string {
  const fin = extracto.search(/Acreditaci[óo]n\s*:/i);
  const requisito = (fin > 0 ? extracto.slice(0, fin) : extracto).replace(/\s+/g, ' ');
  return /similar|ejecuci[óo]n de obras?/i.test(requisito) ? requisito.slice(0, 6000).trim() : '';
}

const DE_EXPERIENCIA =
  // Las constancias de pago del SIAF («transferencia a cuenta de terceros»)
  // acreditan la cancelación de las facturas: sin ellas, a Grupo
  // Constructor Ore no se le computó el contrato N° 22-2024.
  // «O/C» y «orden de compra»: la segunda hoja del Anexo N° 11 de POZO HCJ
  // solo trae filas «O/C N° 1098-2025 …» y se descartaba con dos de sus
  // cinco contrataciones.
  /experiencia del postor|anexo n\S* ?1[01]\b|contrato|orden de servicio|orden de compra|\bO\/[CS]\b|monto facturado|conformidad|constancia de prestaci|constancia de cumplimiento|constancia de pago|transferencia|abono|dep[óo]sito|nota de pago|estado de cuenta|retenci[óo]n|acta de recepci|liquidaci|comprobante|factura|valorizaci|adicional|deductivo|remype|micro y peque/i;

/**
 * Las páginas de la experiencia: desde el anexo de experiencia del postor,
 * las que siguen, que es donde van sus contratos y comprobantes. Con toda
 * la oferta filtrada por palabras, el Consorcio Mega daba 670 000
 * caracteres «pertinentes» y la lectura salía distinta en cada corrida.
 */
function paginasDeLaExperiencia(texto: string): string[] {
  const todas = texto.split(/(?==== P[áa]gina \d+ ===|^=== TOMO \d+)/m);
  const anexo = todas.findIndex(
    (p) => /experiencia del postor en la especialidad/i.test(p) && /anexo/i.test(p) && /monto|importe|facturad/i.test(p),
  );
  if (anexo < 0) return todas.filter((p) => DE_EXPERIENCIA.test(p));
  const ventana = todas.slice(anexo, anexo + 160).filter((p) => DE_EXPERIENCIA.test(p));
  // La constancia REMYPE suele ir antes, con los documentos de admisión.
  const mype = todas.slice(0, anexo).filter((p) => /remype|micro y peque[ñn]a empresa/i.test(p)).slice(0, 3);
  return [...mype, ...ventana];
}

/**
 * Los pagos los suma el código, cada comprobante una vez: sumados por el
 * modelo, los del contrato AY-1108 de Kametsa daban 3,8 millones en una
 * corrida y 2,6 en la siguiente.
 */
function sumaDePagos(r: Record<string, unknown>, aceptaSiaf = true): number {
  const vistos = new Set<string>();
  let total = 0;
  for (const x of Array.isArray(r.pagos) ? (r.pagos as Array<Record<string, unknown>>) : []) {
    if (!medioValido(x.medio, aceptaSiaf)) continue;
    const monto = Number(x.monto) || 0;
    const clave = String(x.comprobante ?? '').replace(/\W/g, '').toUpperCase() || `${monto}@${String(x.pagina ?? '')}`;
    if (monto <= 0 || vistos.has(clave)) continue;
    vistos.add(clave);
    total += monto;
  }
  return total;
}

function evidenciaDe(r: Record<string, unknown>, aceptaSiaf = true): number {
  return Math.max(Number(r.montoQueConsta) || 0, sumaDePagos(r, aceptaSiaf), Number(r.pagosTotal) || 0);
}

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** La hoja del anexo donde el postor declara su experiencia: no es un documento de la contratación. */
const esAnexoDeExperiencia = (p: string) =>
  /anexo\s*n?[°º.]*\s*\d{1,2}\b[^\w]{0,20}(?:declaraci[óo]n jurada\W+)?experiencia\s+del\s+postor/i.test(p.slice(0, 900));

/**
 * La promesa de consorcio de ESTE procedimiento: la que va antes del anexo
 * de experiencia. La de un consorcio anterior se adjunta después, con los
 * documentos de su contratación, y es la que prueba el porcentaje (César,
 * pregunta 8): en dos ofertas reales está en las páginas 416 y 555.
 */
function esPromesaActual(n: number, porNumero: Map<number, string>): boolean {
  const p = porNumero.get(n);
  if (!p || !hayPromesaDeConsorcio(p)) return false;
  const anexo = [...porNumero].filter(([, t]) => esAnexoDeExperiencia(t)).map(([k]) => k);
  return anexo.length > 0 && n < Math.min(...anexo);
}

/**
 * Las páginas de una contratación, sin el anexo de experiencia ni la promesa
 * de consorcio de ESTE procedimiento.
 *
 * Con dos contrataciones la página del anexo no se descartaba por repetida
 * (eso pide tres), el rango empezaba en ella y la página de más a cada lado
 * era la promesa actual: un contrato que el integrante ejecutó solo pasaba
 * por ejecutado en un consorcio anterior sin su porcentaje, y el consorcio
 * quedaba descalificado (prueba del 12/12/2026).
 */
export function paginasDeLaContratacion(
  listadas: unknown,
  comunes: Set<number>,
  porNumero: Map<number, string>,
): { nums: number[]; suyas: string[] } {
  const sinComunes = (Array.isArray(listadas) ? listadas : []).map(Number).filter((n) => Number.isFinite(n) && !comunes.has(n));
  const sinAnexo = sinComunes.filter((n) => !esAnexoDeExperiencia(porNumero.get(n) ?? ''));
  // Si solo señaló el anexo, se lee: así se dice que no hay documento que
  // acredite el monto, en lugar de perder la contratación.
  const nums = sinAnexo.length ? sinAnexo : sinComunes;
  // Todo el rango de sus páginas, sin huecos, y una más a cada lado:
  // la resolución de liquidación del contrato MO-107 de Kametsa tiene
  // el monto en su primera hoja (página 139) y el modelo solo listó la
  // segunda (140).
  const desde = Math.min(...nums) - 1;
  const hasta = Math.min(Math.max(...nums) + 1, desde + 60);
  const suyas = (nums.length ? Array.from({ length: Math.max(0, hasta - desde + 1) }, (_, k) => desde + k) : [])
    .filter((n) => !esPromesaActual(n, porNumero))
    .map((n) => porNumero.get(n))
    .filter((x): x is string => Boolean(x));
  return { nums, suyas };
}

/**
 * Si los documentos propios de la contratación nombran algún consorcio. El
 * que la ejecutó en consorcio lo dice en el contrato o en su conformidad;
 * si ninguno lo nombra, no se excluye por eso (César, pregunta 8, trata de
 * los consorcios anteriores).
 */
export function nombraUnConsorcio(nums: number[], porNumero: Map<number, string>): boolean {
  if (!nums.length) return false;
  for (let n = Math.min(...nums); n <= Math.max(...nums); n++) {
    const p = porNumero.get(n);
    if (p && !esAnexoDeExperiencia(p) && !esPromesaActual(n, porNumero) && /consorcio/i.test(p)) return true;
  }
  return false;
}

/**
 * Lo que piden las Bases de obras y consultorías de obras según la RD N°
 * 0016-2025-EF/54.01: la especialidad y subespecialidad que nombran o, si
 * no las nombran, las de su definición de obras similares. En bienes y
 * servicios no aplica.
 */
export function especialidadExigida(objeto: Objeto, extracto: string, textoBases: string, similares: string): Exigida | null {
  const nombrada = exigidaPorLasBases(tramoDeLaEspecialidad(`${extracto}\n${textoBases}`));
  if (nombrada?.fuente === 'nombrada') return nombrada;
  const deObras = objeto === 'obra' || /consultor[ií]a de obras?/i.test(textoBases.slice(0, 20_000));
  if (!deObras || !similares) return null;
  return exigidaPorLasBases(similares);
}

/** El nombre de la obra que se clasifica: el que copió una lectura del contrato, si está en la oferta; si no, lo que declara el postor. */
export function nombreDeLaObra(lecturas: Array<Record<string, unknown>>, declarado: string, textoPlano: string): string {
  const leido = lecturas.map((l) => String(l.nombreDeLaObra ?? '').trim()).find((n) => n.length >= 15 && textoPlano.includes(plano(n).slice(0, 40)));
  return leido || declarado;
}

const cifra = (t: unknown) => {
  const s = String(t ?? '').replace(/[^\d.,]/g, '');
  // «1,234,567.89» o «1.234.567,89»: el último separador con dos cifras es el decimal.
  const m = s.match(/^(.*?)[.,](\d{2})$/);
  const n = Number((m ? m[1] : s).replace(/[.,]/g, '')) + (m ? Number(m[2]) / 100 : 0);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Los montos que en números y en letras no dicen lo mismo, comprobados por
 * código: las dos formas tienen que estar en la página y la de letras se
 * lee con `numeroEnLetras`. César, doc 26: «incongruencia de montos en
 * número y letras».
 */
export function letrasQueNoCuadran(lecturas: Array<Record<string, unknown>>, paginas: string[]): Array<{ texto: string; enNumeros: number; enLetras: number }> {
  const salida: Array<{ texto: string; enNumeros: number; enLetras: number }> = [];
  const textoDe = new Map(paginas.map((p) => [Number(p.match(/^=== P[áa]gina (\d+) ===/)?.[1]), plano(p)]));
  for (const l of lecturas) {
    for (const x of Array.isArray(l.montosEnLetras) ? (l.montosEnLetras as Array<Record<string, unknown>>) : []) {
      const pagina = Number(x.pagina);
      const hoja = textoDe.get(pagina) ?? '';
      const numeros = String(x.enNumeros ?? '');
      const enLetras = String(x.enLetras ?? '');
      const n = cifra(numeros);
      const v = numeroEnLetras(enLetras);
      if (!hoja || n <= 0 || v === null || Math.abs(n - v) <= 1) continue;
      if (!hoja.includes(plano(enLetras).slice(0, 30)) || !hoja.includes(plano(numeros).replace(/^s /, '').slice(0, 8))) continue;
      if (salida.some((y) => Math.abs(y.enNumeros - n) <= 1 && Math.abs(y.enLetras - v) <= 1)) continue;
      salida.push({
        texto: `en la página ${pagina} el monto dice ${numeros.trim()} en números y «${enLetras.trim()}» en letras (${v.toLocaleString('es-PE', { minimumFractionDigits: 2 })})`,
        enNumeros: n,
        enLetras: v,
      });
    }
  }
  return salida;
}

/** Lo que las lecturas dicen que no cuadra, de las páginas de esa contratación. Sin el monto en letras, que lo comprueba el código. */
export function incongruenciasLeidas(lecturas: Array<Record<string, unknown>>, nums: number[]): string[] {
  const vistas = new Map<string, string>();
  for (const l of lecturas) {
    for (const x of Array.isArray(l.incongruencias) ? (l.incongruencias as Array<Record<string, unknown>>) : []) {
      const que = String(x.que ?? '').trim();
      const paginas = (Array.isArray(x.paginas) ? x.paginas : []).map(Number).filter((n) => n > 0);
      if (que.length < 12 || /letras/i.test(que)) continue;
      if (paginas.length && nums.length && !paginas.every((n) => nums.includes(n))) continue;
      const clave = plano(que).slice(0, 40);
      if (!vistas.has(clave)) vistas.set(clave, `según su lectura, ${que.replace(/\.$/, '')}${paginas.length ? ` (pág. ${paginas.join(', ')})` : ''}`);
    }
  }
  return [...vistas.values()].slice(0, 4);
}

/**
 * El porcentaje del integrante del postor actual, leído por código en el
 * contrato de consorcio de entonces: su nombre —en cualquier orden, «RUIZ
 * PEREZ JUAN» o «JUAN RUIZ PEREZ»— y, a pocas letras, «60%». En la
 * supervisión de una obra vial (18/12/2026) el modelo devolvió el 40 % del
 * otro consorciado aunque la cláusula decía «…, ASUME EL 60%». Null si no
 * aparece o si da dos porcentajes distintos.
 */
/**
 * El tramo habla de utilidades, pérdidas o aportes y no de obligaciones:
 * lo último que nombra antes del porcentaje es eso.
 */
export function deUtilidades(antes: string): boolean {
  const t = antes.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ultima = (rx: RegExp) => Math.max(-1, ...[...t.matchAll(rx)].map((m) => m.index ?? -1));
  return ultima(/utilidad|perdida|ganancia|aporte|beneficio/g) > ultima(/obligacion/g);
}

export function participacionEnLasPaginas(paginas: string[], propios: string[]): { porcentaje: number; integrante: string } | null {
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const texto = norm(paginas.join(' \n '));
  if (!/consorci|participaci/.test(texto)) return null;
  const vistos = new Map<number, string>();
  for (const nombre of propios) {
    const suyas = new Set(norm(nombre).split(/[^a-z]+/).filter((w) => w.length >= 3 && !/^(?:del?|las?|los|consorcio|empresa|sac|eirl|srl)$/.test(w)));
    if (suyas.size < 2) continue;
    const palabras = [...texto.matchAll(/[a-z]+/g)];
    for (let i = 0; i < palabras.length; i++) {
      let j = i;
      while (j < palabras.length && suyas.has(palabras[j][0])) j++;
      if (j - i < Math.min(2, suyas.size) || j - i < Math.ceil(suyas.size / 2)) continue;
      const fin = palabras[j - 1].index! + palabras[j - 1][0].length;
      const m = texto.slice(fin, fin + 50).match(/^[^%\d]{0,40}?(\d{1,3}(?:[.,]\d{1,2})?)\s*%/);
      // El que cuenta es el porcentaje de las OBLIGACIONES; un contrato de
      // consorcio puede repartir también las utilidades o los aportes con
      // otro porcentaje (aviso del RESUMEN de César, 21/12/2026).
      if (m && deUtilidades(texto.slice(Math.max(0, palabras[i].index! - 300), palabras[i].index!))) {
        i = j;
        continue;
      }
      if (m) {
        const pct = Number(m[1].replace(',', '.'));
        if (pct > 0 && pct <= 100) vistos.set(pct, nombre);
      }
      i = j;
    }
  }
  return vistos.size === 1 ? { porcentaje: [...vistos.keys()][0], integrante: [...vistos.values()][0] } : null;
}

const palabrasDelNombre = (t: string) => plano(t).split(' ').filter((w) => w.length >= 4 && !/^(?:consorcio|empresa|sociedad|anonima|cerrada|contratistas?|generales?|servicios|ingenieria|construcciones?|constructora)$/.test(w));
/** Dos nombres son de la misma persona o empresa si comparten dos palabras propias, o todas las de uno. */
export function mismoNombre(a: string, b: string): boolean {
  const x = new Set(palabrasDelNombre(a));
  const y = palabrasDelNombre(b);
  const comunes = y.filter((w) => x.has(w)).length;
  return comunes >= 2 || (comunes >= 1 && comunes === Math.min(x.size, y.length) && y.length > 0);
}

/**
 * El contratista de la contratación, si no es el postor ni uno de sus
 * integrantes: los documentos de cada contrato deben ser del postor o de
 * un integrante (César, doc 27, 21/12/2026).
 * Solo si TODAS las lecturas lo nombran y ninguna lo ve en un consorcio
 * (ahí manda el porcentaje de la promesa). Los nombres se comparan por
 * código y un cambio de razón social no se ve: por eso decide el comité.
 */
/**
 * Las contrataciones que repiten otra anterior de la lista: las mismas
 * páginas, o el mismo cliente, el mismo objeto y el mismo monto declarado
 * (César, doc 27, 21/12/2026: «duplicidades»). No se descartan: dos
 * órdenes mensuales del mismo cliente pueden ser iguales, y unas mismas
 * páginas pueden ser un error de la lectura. Se cuentan y decide el comité.
 */
export function duplicadas(lista: Contratacion[]): Map<Contratacion, string> {
  const salida = new Map<Contratacion, string>();
  lista.forEach((c, i) => {
    const antes = lista.slice(0, i).find(
      (o) =>
        (!!c.folio && c.folio === o.folio) ||
        (c.montoDeclarado > 0 && Math.abs(c.montoDeclarado - o.montoDeclarado) <= 1 && plano(c.cliente) === plano(o.cliente) && plano(c.cliente) !== '' && plano(c.objeto) === plano(o.objeto)),
    );
    if (antes) {
      salida.set(
        c,
        !!c.folio && c.folio === antes.folio
          ? `se acredita con las mismas páginas que la contratación ${antes.n} (${c.folio})`
          : `tiene el mismo cliente, el mismo objeto y el mismo monto declarado que la contratación ${antes.n}`,
      );
    }
  });
  return salida;
}

/** ¿El número que leyó el modelo está escrito en las páginas del contrato? Uno inventado es peor que ninguno. */
export function contratoEnSusPaginas(leido: string, paginas: string[]): boolean {
  const numero = leido.match(/[\w./-]*\d[\w./-]*(?:\s*[-/]\s*[\w./-]+)*/)?.[0] ?? '';
  const junto = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return leido.trim().length <= 120 && junto(numero).length >= 3 && paginas.some((p) => junto(p).includes(junto(numero)));
}

/** La contratación del anexo cuyas páginas no se ubicaron en la oferta. */
export function sinDocumentos(c: Record<string, unknown>): Contratacion {
  return {
    n: String(c.n ?? ''),
    cliente: String(c.cliente ?? ''),
    objeto: String(c.objeto ?? ''),
    tipo: 'otro',
    folio: '',
    montoDeclarado: Number(c.montoDeclarado) || 0,
    montoQueConsta: null,
    documentoDeCierre: 'la declara el anexo de experiencia y no se ubicaron sus documentos en la oferta',
    participacion: 100,
    consorcioSinPorcentaje: false,
    tieneModificaciones: false,
    sustentoModificaciones: '',
    montoFinalCierto: null,
    notas: [],
    similarDudoso: '',
    descartada: false,
    incongruencias: [],
    montoIncongruente: false,
  };
}

export function contratistaAjeno(lecturas: Array<Record<string, unknown>>, propios: string[]): string | null {
  if (!lecturas.length || !propios.length) return null;
  const nombres = lecturas.map((l) => String(l.contratista ?? '').trim());
  if (nombres.some((n) => palabrasDelNombre(n).length === 0)) return null;
  if (lecturas.some((l) => l.enConsorcio === true || /consorcio/i.test(String(l.contratista ?? '')))) return null;
  if (nombres.some((n) => propios.some((p) => mismoNombre(p, n)))) return null;
  return nombres[0];
}

/** Una fecha del contrato si las lecturas que la traen dicen la misma; si no coinciden, no se muestra ninguna. */
export function fechaQueCoincide(lecturas: Array<Record<string, unknown>>, campo: string): string {
  const leidas = lecturas.map((l) => String(l[campo] ?? '').trim()).filter(Boolean);
  const dias = new Set(leidas.map((f) => dia(f)?.getTime()));
  return leidas.length && dias.size === 1 && !dias.has(undefined) ? leidas[0] : '';
}

/**
 * De quién es la experiencia (César, 28/12/2026: «indicar el nombre de la
 * empresa o persona natural a quién pertenece»): el integrante que nombran los
 * documentos o, si el postor va solo, el postor.
 */
export function quienAporta(lecturas: Array<Record<string, unknown>>, propios: string[], ajeno: string | null): string {
  if (ajeno) return ajeno;
  const nombres = lecturas.map((l) => String(l.contratista ?? '').trim()).filter(Boolean);
  const suyos = propios.filter((p) => nombres.some((n) => mismoNombre(p, n)));
  return suyos.length === 1 ? suyos[0] : propios.length === 1 ? propios[0] : '';
}

/**
 * El porcentaje del integrante del postor actual en un consorcio anterior:
 * de las participaciones que las lecturas copiaron con su cita, la del
 * consorciado cuyo nombre es el del postor o el de uno de sus integrantes.
 * Null si ninguna lo nombra o si dan porcentajes distintos.
 */
export function participacionDelPostor(lecturas: Array<Record<string, unknown>>, propios: string[], textoPlano: string): { porcentaje: number; integrante: string } | null {
  const palabras = (t: string) => plano(t).split(' ').filter((w) => w.length >= 4 && !/^(?:consorcio|empresa|sociedad|anonima|cerrada|contratistas?|generales?)$/.test(w));
  const esDelPostor = (nombre: string) =>
    propios.some((p) => {
      const a = new Set(palabras(p));
      const b = palabras(nombre);
      const comunes = b.filter((w) => a.has(w)).length;
      return comunes >= 2 || (comunes >= 1 && comunes === Math.min(a.size, b.length) && b.length > 0);
    });
  const halladas = lecturas.flatMap((l) => (Array.isArray(l.participaciones) ? (l.participaciones as Array<Record<string, unknown>>) : []))
    .map((x) => ({ integrante: String(x.integrante ?? '').trim(), porcentaje: Number(x.porcentaje), cita: plano(String(x.cita ?? '')) }))
    .filter((x) => x.integrante && x.porcentaje > 0 && x.porcentaje <= 100 && x.cita.length >= 8 && textoPlano.includes(x.cita.slice(0, 25)) && x.cita.includes(String(Math.round(x.porcentaje))))
    .filter((x) => !deUtilidades(x.cita))
    .filter((x) => esDelPostor(x.integrante));
  const distintos = [...new Set(halladas.map((x) => x.porcentaje))];
  return distintos.length === 1 ? { porcentaje: distintos[0], integrante: halladas[0].integrante } : null;
}

export const SIN_CUENTA =
  'No se pudo revisar la experiencia contratación por contratación: el comité debe comprobar la suma con los documentos.';
export const conAvisoDeCuenta = (hallazgo: string) => (hallazgo.includes(SIN_CUENTA) ? hallazgo : `${hallazgo} ${SIN_CUENTA}`.trim());

export async function verificarExperiencia(args: {
  ficha: FichaRequisito;
  textoOferta: string;
  extracto: string;
  textoBases: string;
  /** Los requisitos de calificación tal como se leyeron de las Bases. */
  requisitos?: Array<{ requisito: string; reglaBases: string }>;
  nombrePostor: string;
  /** Si la oferta es un escaneo, para mirar la imagen de los documentos de cierre. */
  lector?: LectorDePaginas;
  /** El postor y, si es consorcio, sus integrantes: para saber qué porcentaje de un consorcio anterior es el suyo. */
  propios?: string[];
  /** Los RUC del postor o de sus integrantes. */
  rucs?: string[];
}): Promise<FichaRequisito> {
  const { ficha, extracto } = args;
  if (!extracto) return { ...ficha, hallazgo: conAvisoDeCuenta(ficha.hallazgo), confianza: 'media' };
  const objeto = objetoDeLasBases(extracto, args.textoBases);
  const { general, mype } = montosDeLasBases(extracto, args.requisitos);
  const aceptaSiaf = /SIAF/i.test(extracto);
  // Lo que las Bases definen como similar, para que la revisión lo compare.
  const similares = definicionDeSimilares(extracto);
  const exigida = especialidadExigida(objeto, extracto, args.textoBases, similares);
  // La ventana de antigüedad que fijan las Bases y desde cuándo se cuenta.
  const anios = aniosDeLaExperiencia(extracto);
  const referencia = anios ? fechaDeReferencia(args.textoBases, args.textoOferta) : null;

  // Las páginas que tratan la experiencia: el anexo y los documentos de
  // cada contratación.
  const paginas = paginasDeLaExperiencia(args.textoOferta);
  const { text } = await generateText({
    model: chatModel,
    system: LISTAR,
    prompt: `POSTOR: ${args.nombrePostor}
LO QUE PIDEN LAS BASES:
${extracto}

PÁGINAS DE LA OFERTA:
${paginas.join('\n').slice(0, 450_000)}`,
    temperature: 0,
    maxTokens: 6000,
    abortSignal: AbortSignal.timeout(180_000),
  });
  const o = parseJsonLoose(text) as { esMype?: unknown; contrataciones?: Array<Record<string, unknown>> } | null;
  const textoPlano = plano(args.textoOferta);
  const porNumero = new Map<number, string>();
  for (const p of paginas) {
    const n = Number(p.match(/^=== P[áa]gina (\d+) ===/)?.[1]);
    if (Number.isFinite(n) && !porNumero.has(n)) porNumero.set(n, p);
  }
  let fallidas = 0;
  const declaradas = (o?.contrataciones ?? []).slice(0, 20);
  const veces = new Map<number, number>();
  for (const c of declaradas) {
    for (const n of new Set((Array.isArray(c.paginas) ? c.paginas : []).map(Number))) veces.set(n, (veces.get(n) ?? 0) + 1);
  }
  const comunes = new Set(
    declaradas.length >= 3 ? [...veces].filter(([, k]) => k >= Math.ceil(declaradas.length / 2)).map(([n]) => n) : [],
  );
  const lista: Contratacion[] = (
    await Promise.all(
      declaradas.map(async (c): Promise<Contratacion | null> => {
        // Sin las páginas comunes a casi todas (el anexo): Kametsa listó la
        // página del anexo en sus cinco contrataciones, el rango de cada una
        // empezaba ahí y todas terminaban leyendo los documentos de la
        // primera.
        const { nums, suyas } = paginasDeLaContratacion(c.paginas, comunes, porNumero);
        // Declarada en el anexo y sin páginas propias: antes desaparecía de la
        // cuenta en silencio. El anexo y los documentos deben tener las
        // mismas contrataciones (César, doc 27, 21/12/2026): queda a la
        // vista y, si de ella depende el monto, decide el comité.
        if (suyas.length === 0) return sinDocumentos(c);
        try {
          // Con la lista de pagos la respuesta puede ser larga: cortada, el
          // JSON no se lee y la contratación se perdía en silencio (Kametsa
          // quedó una vez en S/ 0). Se reintenta; si no, se cuenta la falla.
          const leerUnaVez = async (): Promise<Record<string, unknown> | null> => {
            for (let intento = 1; intento <= 2; intento++) {
              try {
                const { text: t2 } = await generateText({
                  model: chatModel,
                  system: REVISAR,
                  prompt: `CONTRATACIÓN ${String(c.n ?? '')}: ${String(c.objeto ?? '')} — cliente ${String(c.cliente ?? '')} — monto declarado ${String(c.montoDeclarado ?? '')}
${similares ? `
SIMILARES SEGÚN LAS BASES: ${similares}
` : ''}
PÁGINAS DE SUS DOCUMENTOS:
${suyas.join('\n').slice(0, 120_000)}`,
                  temperature: 0,
                  maxTokens: 12_000,
                  abortSignal: AbortSignal.timeout(150_000),
                });
                const r = parseJsonLoose(t2) as Record<string, unknown> | null;
                if (r) return r;
              } catch {
                // se reintenta
              }
            }
            return null;
          };
          // Dos lecturas y la de más evidencia. Con documentos confusos (las
          // actas sin monto y las decenas de comprobantes del contrato
          // AY-1108 de Kametsa), una sola lectura a veces no veía los pagos
          // y el postor caía por debajo del monto exigido. Lo computable
          // queda topado por lo declarado, así que elegir la lectura con más
          // evidencia no infla nada.
          const lecturas = (await Promise.all([leerUnaVez(), leerUnaVez()])).filter(
            (x): x is Record<string, unknown> => x !== null,
          );
          if (lecturas.length === 0) {
            fallidas++;
            return null;
          }
          for (const l of lecturas) {
            for (const x of Array.isArray(l.pagos) ? (l.pagos as Array<Record<string, unknown>>) : []) {
              x.medio = medioPorLaPagina(porNumero.get(Number(x.pagina)), x.medio);
            }
          }
          const r = lecturas.sort((a, b) => evidenciaDe(b, aceptaSiaf) - evidenciaDe(a, aceptaSiaf))[0];
          const pagos = sumaDePagos(r, aceptaSiaf);
          const listados = Array.isArray(r.pagos) ? (r.pagos as Array<Record<string, unknown>>) : [];
          // Un comprobante con su abono y además su detracción está pagado:
          // la detracción no lo invalida, solo no basta sola.
          const conAbono = new Set(listados.filter((x) => medioValido(x.medio, aceptaSiaf)).map((x) => String(x.comprobante ?? '').replace(/\W/g, '').toUpperCase()).filter(Boolean));
          const noValidos = listados.filter((x) => !medioValido(x.medio, aceptaSiaf) && !conAbono.has(String(x.comprobante ?? '').replace(/\W/g, '').toUpperCase()));
          // El total que suma el modelo solo vale si todos sus pagos tienen un
          // medio admitido: si no, incluiría los del SIAF.
          const pagosTotal = noValidos.length === 0 ? Number(r.pagosTotal) || 0 : 0;
          // En un escaneo, el monto del documento de cierre se confirma en la
          // imagen: la conformidad de EDDU CONTRATISTAS (página 43) apenas se
          // lee y la transcripción la devolvió con montos nítidos.
          let cierre = Number(r.montoQueConsta) || 0;
          let notaCierre = '';
          let sinLeer = 0;
          // Las que el modelo dio y las que por su texto son conformidades,
          // constancias o actas de esta contratación (no facturas ni notas
          // de pago): EDDU tiene tres conformidades, una por entrega, y la
          // lectura solo nombró una.
          const delTexto = suyas.filter(esCierre).map((p) => Number(p.match(/^=== P[áa]gina (\d+) ===/)?.[1]));
          const paginasCierre = [
            ...new Set(
              [...delTexto, ...(Array.isArray(r.paginasCierre) ? r.paginasCierre : [])]
                .map(Number)
                // Solo las de esta contratación: con la página de más a cada
                // lado entraban las constancias de las vecinas (POZO HCJ).
                .filter((n) => Number.isFinite(n) && n >= Math.min(...nums) && n <= Math.max(...nums) && porNumero.has(n) && esCierre(porNumero.get(n)!)),
            ),
          ].slice(0, 8);
          if (cierre > 0 && args.lector && paginasCierre.length) {
            const orden = [...paginasCierre].sort((x, y) => x - y);
            // La calidad, página por página; los montos, en una consulta.
            const [calidades, v] = await Promise.all([
              Promise.all(
                orden.map(async (n) => {
                  const q = await preguntarALasPaginas({ lector: args.lector, paginas: [n], sistema: CALIDAD, pregunta: 'Califica la calidad de imagen de esta página.', nombre: args.nombrePostor, maxTokens: 300 });
                  return { pagina: n, deficiente: String(q?.calidad ?? '').toLowerCase() === 'deficiente', motivo: String(q?.motivo ?? '').trim() };
                }),
              ),
              preguntarALasPaginas({
                lector: args.lector,
                paginas: orden,
                sistema: LEGIBLE,
                pregunta: `Contratación ${String(c.n ?? '')}: ${String(c.objeto ?? '').slice(0, 200)} — cliente ${String(c.cliente ?? '')}.`,
                nombre: args.nombrePostor,
                maxTokens: 1500,
              }),
            ]);
            const deficientes = calidades.filter((q) => q.deficiente);
            // El modelo a veces cita la hoja del PDF («página 7») y no la de la oferta.
            const paginaDe = (x: Record<string, unknown>) => {
              const n = Number(x.pagina);
              return orden.includes(n) ? n : n >= 1 && n <= orden.length ? orden[n - 1] : n;
            };
            const documentos = (Array.isArray(v?.documentos) ? (v!.documentos as Array<Record<string, unknown>>) : []).map((x) => ({
              pagina: paginaDe(x),
              montoConforme: Number(x.montoConforme) || 0,
            }));
            // Una entrega suele tener dos documentos con el mismo monto —el
            // informe del residente y la conformidad del subgerente (EDDU:
            // 283 774,20 en las páginas 48 y 49)—: se cuenta una vez.
            const legibles = documentos
              .filter((x) => x.montoConforme > 0 && !deficientes.some((q) => q.pagina === x.pagina))
              .filter((x, i, todos) => todos.findIndex((y) => Math.abs(y.montoConforme - x.montoConforme) <= 1) === i);
            const leido = Math.round(legibles.reduce((s2, x) => s2 + x.montoConforme, 0) * 100) / 100;
            const notas2: string[] = [];
            if (deficientes.length) {
              notas2.push(
                `${deficientes.length === 1 ? 'la conformidad de la página' : 'las conformidades de las páginas'} ${deficientes.map((q) => q.pagina).join(', ')} ${deficientes.length === 1 ? 'es una copia' : 'son copias'} de calidad deficiente (${deficientes.map((q) => q.motivo).filter(Boolean).join('; ').slice(0, 400)}): no permite${deficientes.length === 1 ? '' : 'n'} dar fe de quién la emite, su cargo, el contrato al que se refiere, si es parcial o total ni su monto, y no acredita${deficientes.length === 1 ? '' : 'n'} la prestación; el postor responde por la legibilidad de su oferta y el comité no debe adivinar su contenido`,
              );
            }
            // Solo baja, y solo si alguna página es deficiente: que la
            // consulta no saque el monto de una constancia nítida (la de la
            // página 47 de POZO HCJ cubre varias órdenes) no es razón para
            // descontarla; manda la lectura del texto.
            if (deficientes.length > 0 && leido < cierre - 1) {
              notas2.push(
                leido > 0
                  ? `con las conformidades que sí se leen (${legibles.map((x) => `página ${x.pagina}: ${soles(x.montoConforme)}`).join('; ')}) consta ${soles(leido)}, no ${soles(cierre)}`
                  : 'ninguna conformidad se puede leer con certeza',
              );
              sinLeer = cierre - leido;
              cierre = leido;
            }
            notaCierre = notas2.join('; ');
          }
          // Una constancia que solo dice el monto contratado no acredita el
          // ejecutado (César, doc 30, respuesta 12). Si lo leyó el modelo y
          // el texto no lo confirma, lo decide el comité.
          const delCierre = paginasCierre.map((n) => porNumero.get(n) ?? '');
          const nombrado = Number(r.montoContratado) || 0;
          let soloContratado: Contratacion['soloContratado'];
          if (cierre > 0 && rotuloDelMonto(delCierre, cierre) === 'contratado') {
            soloContratado = { monto: cierre, comprobado: true };
            cierre = 0;
          } else if (cierre === 0 && nombrado > 0 && !notaCierre) {
            const rotulo = rotuloDelMonto(delCierre, nombrado);
            if (rotulo !== 'ejecutado') soloContratado = { monto: nombrado, comprobado: rotulo === 'contratado' };
          }
          // Con muchos comprobantes el modelo lista solo algunos; su total
          // suele ser más completo. Se toma lo mayor: lo computable queda
          // topado por lo que el postor declara, así que el riesgo es
          // quedarse corto, no pasarse.
          const declarado = Number(c.montoDeclarado) || 0;
          const banco = pagoPorElBanco(suyas, declarado);
          const descarteLeido = descarteDeCesar(lecturas, Math.max(pagos, pagosTotal, banco), declarado);
          // La especialidad y subespecialidad según la RD N° 0016-2025-EF/54.01
          // (César, doc 26). Si el código y las dos lecturas no coinciden,
          // decide el comité: ni las palabras de la RD ni el modelo descartan solos.
          const obra = nombreDeLaObra(lecturas, String(c.objeto ?? ''), textoPlano);
          const juicio = exigida && obra ? juzgarEspecialidad(obra, exigida) : null;
          const fraseRD = juicio && exigida ? fraseDelJuicio(juicio, exigida) : null;
          const porSimilitud = !!descarteLeido && lecturas.every((l) => l.esSimilar === false);
          const descarte = porSimilitud && juicio?.estado === 'corresponde' ? null : descarteLeido;
          const dudaRD =
            descarteLeido && !descarte
              ? `las lecturas la dieron por no similar (${String(lecturas[0].motivoSimilar ?? '').trim() || 'sin motivo'}), pero ${fraseRD}: el comité decide`
              : !descarte && fraseRD && juicio && juicio.estado !== 'corresponde'
                ? `${fraseRD}: el comité decide si es similar`
                : '';
          const consta = descarte ? 0 : Math.max(cierre, pagos, pagosTotal, banco);
          const letras = letrasQueNoCuadran(lecturas, suyas);
          const incongruencias = [...letras.map((x) => x.texto), ...incongruenciasLeidas(lecturas, nums)];
          const similitud = !descarte && consta > 0 && objeto === 'bien' && similares ? await lecturaDeSimilitud(similares, suyas) : null;
          const parte = parteSimilar(similitud, consta, suyas.join('\n'));
          const notas = [
            descarte ?? '',
            notaCierre,
            noValidos.length
              ? `${noValidos.length === 1 ? 'el pago' : 'los pagos'} ${noValidos.map((x) => `${String(x.comprobante ?? '').trim() || 's/n'}${x.pagina ? ` (página ${x.pagina})` : ''}`).join(', ')} ${noValidos.length === 1 ? 'se acredita' : 'se acreditan'} solo con ${noValidos.some((x) => String(x.medio) === 'siaf') ? 'el comprobante del SIAF de la Entidad, que no es un documento emitido por una entidad del sistema financiero' : noValidos.some((x) => String(x.medio) === 'detraccion') ? 'la constancia de depósito de la detracción, que no prueba el pago al proveedor (Resolución N° 5482-2025-TCP-S3)' : 'un documento que no es de los que admite la «Acreditación»'}; no se ${noValidos.length === 1 ? 'computa' : 'computan'}`
              : '',
          ].filter(Boolean);
          // El porcentaje de un consorcio anterior solo se aplica con su
          // cita literal en la oferta. Sin ella, si las dos lecturas ven un
          // consorcio, la contratación se excluye (César, pregunta 8).
          // El porcentaje de QUIÉN: el modelo tomaba a veces el del otro
          // consorciado (40 % en vez de 60 %, en dos contratos de la misma
          // oferta, 18/12/2026), y eso decidía si llegaba al monto. Si la
          // cita nombra a un integrante del postor actual, decide el código.
          const propios = args.propios?.length ? args.propios : [args.nombrePostor];
          const paginasDelConsorcio = nums.filter((n) => !esPromesaActual(n, porNumero) && !esAnexoDeExperiencia(porNumero.get(n) ?? '')).map((n) => porNumero.get(n) ?? '');
          const delPostor = participacionEnLasPaginas(paginasDelConsorcio, propios) ?? participacionDelPostor(lecturas, propios, textoPlano);
          const cita = plano(String(r.citaParticipacion ?? ''));
          const pctLeido = Number(r.participacion);
          const conCitaLeida = pctLeido > 0 && pctLeido <= 100 && cita.length >= 8 && textoPlano.includes(cita.slice(0, 25)) && cita.includes(String(Math.round(pctLeido)));
          const pct = delPostor?.porcentaje ?? pctLeido;
          const conCita = !!delPostor || conCitaLeida;
          const participacion = conCita && pct < 100 ? pct : 100;
          const consorcioSinPorcentaje = !conCita && lecturas.every((l) => l.enConsorcio === true) && nombraUnConsorcio(nums, porNumero);
          const ajeno = contratistaAjeno(lecturas, propios);
          const reorganizacion = ajeno
            ? reorganizacionDe({
                ajeno,
                propios,
                rucs: args.rucs,
                textoOferta: args.textoOferta,
                textoBases: args.textoBases,
                contrato: { contrato: String(r.contrato ?? ''), objeto: String(c.objeto ?? ''), cliente: String(c.cliente ?? '') },
              })
            : null;
          const antiguedad = juzgarAntiguedad({ lecturas, anios, referencia, pagoValido: (x) => medioValido(x.medio, aceptaSiaf) });
          const finales = lecturas.map((l) => l.montoFinalCierto);
          const montoFinalCierto = finales.some((x) => x === true) ? true : finales.every((x) => x === false) ? false : null;
          const clases = juicio?.estado === 'corresponde' ? [juicio.clase] : obra ? clasificarObra(obra) : [];
          const inicio = fechaQueCoincide(lecturas, 'fechaInicio');
          const termino = fechaQueCoincide(lecturas, 'fechaTermino');
          const aporta = delPostor?.integrante ?? quienAporta(lecturas, propios, ajeno);
          return {
            n: String(c.n ?? ''),
            cliente: String(c.cliente ?? ''),
            objeto: String(c.objeto ?? ''),
            tipo: (['obra', 'servicio', 'bien'].includes(String(r.tipo)) ? String(r.tipo) : 'otro') as Contratacion['tipo'],
            folio: nums.length ? `páginas ${Math.min(...nums)} a ${Math.max(...nums)}` : '',
            montoDeclarado: Number(c.montoDeclarado) || 0,
            // Lo que acredita el cierre o, si es más, lo pagado con constancia.
            montoQueConsta: consta > 0 ? consta : null,
            // Sin conformidad, lo que lo acredita es el pago: decía «consta
            // S/ 13,907.00 ()».
            documentoDeCierre: String(r.documentoDeCierre ?? '').trim() || (consta > 0 && consta !== cierre ? 'comprobante de pago con su cancelación' : ''),
            participacion,
            consorcioSinPorcentaje,
            tieneModificaciones: r.tieneModificaciones === true,
            sustentoModificaciones: String(r.sustentoModificaciones ?? '').trim(),
            montoFinalCierto,
            notas,
            descartada: !!descarte,
            ...(parte ? { parteSimilar: parte } : {}),
            similarDudoso: [dudaRD, descarte || parte || dudaRD ? '' : similarEnDuda(similitud ? [...lecturas, similitud] : lecturas, similares)].filter(Boolean).join('; '),
            ...(contratoEnSusPaginas(String(r.contrato ?? ''), nums.map((x) => porNumero.get(x) ?? '')) ? { contrato: String(r.contrato).trim() } : {}),
            ...(Number(r.montoContratado) > 0 ? { montoDelContrato: Number(r.montoContratado) } : {}),
            ...(juicio?.estado === 'corresponde' ? { especialidad: juicio.clase.subespecialidad } : {}),
            ...(clases.length ? { clasificacion: { especialidad: [...new Set(clases.map((x) => NOMBRE_ESPECIALIDAD[x.especialidad]))].join(' / '), subespecialidad: [...new Set(clases.map((x) => x.subespecialidad))].join(' / ') } } : {}),
            ...(inicio ? { fechaInicio: inicio } : {}),
            ...(termino ? { fechaTermino: termino } : {}),
            ...(aporta ? { participacionDe: aporta } : {}),
            incongruencias,
            montoIncongruente: consta > 0 && letras.some((x) => [x.enNumeros, x.enLetras].some((m) => Math.abs(m - consta) <= 1)),
            ...(antiguedad ? { antiguedad } : {}),
            ...(ajeno ? { contratistaAjeno: ajeno } : {}),
            ...(reorganizacion ? { reorganizacion } : {}),
            ...(soloContratado && !(consta > 0) && !descarte ? { soloContratado } : {}),
            // Si los pagos cubren lo que el cierre no deja leer, no falta nada.
            ...(sinLeer > 0 && !descarte && cierre + sinLeer - consta > 1 ? { ilegible: Math.round((cierre + sinLeer - consta) * 100) / 100 } : {}),
          };
        } catch {
          return null;
        }
      }),
    )
  ).filter((x): x is Contratacion => x !== null);
  if (lista.length === 0) {
    // Que la cuenta no se hizo se dice: callado, el acta daba por revisada
    // una experiencia que solo tuvo la lectura general (12/12/2026).
    return declaradas.length === 0 ? ficha : { ...ficha, hallazgo: conAvisoDeCuenta(ficha.hallazgo), confianza: 'media' };
  }

  return cuentaDeLaExperiencia({ ficha, lista, extracto, objeto, esMype: o?.esMype === true, general, mype, fallidas, declaracionSuelta: declaracionQueSobra(args.textoOferta) });
}

/**
 * La cuenta de la experiencia con las contrataciones ya leídas: qué se
 * computa de cada una, la conclusión y las tarjetas de cada contrato. Va
 * aparte de la lectura para probarla sin IA.
 */
export function cuentaDeLaExperiencia(args: {
  ficha: FichaRequisito;
  lista: Contratacion[];
  extracto: string;
  objeto: Objeto;
  esMype: boolean;
  general: number | null;
  mype: number | null;
  fallidas: number;
  /** La página de una declaración jurada de reorganización societaria. */
  declaracionSuelta?: number | null;
}): FichaRequisito {
  const { ficha, lista, extracto, objeto, esMype, general, mype, fallidas } = args;
  const repetidas = duplicadas(lista);
  const exigido = esMype && mype ? mype : general;
  const incluyeObras = objeto === 'servicio' && similaresIncluyenObras(extracto);

  const observaciones: string[] = [];
  let computable = 0;
  // Lo declarado en contrataciones de servicio donde no se halló el monto.
  let sinMontoHallado = 0;
  const porRevisar: string[] = [];
  // Las que solo acreditan el monto contratado, y cuánto suman.
  const soloContratados: string[] = [];
  let montoContratado = 0;
  // Las que tienen el cierre en una copia que no se lee, y cuánto sumarían.
  const ilegibles: string[] = [];
  let montoIlegible = 0;
  // Lo computado de contrataciones cuya similitud no es segura.
  let dudoso = 0;
  const dudosas: string[] = [];
  // Las que se cuentan con un monto que en números y en letras dice otra cosa.
  const montosEnDuda: string[] = [];
  // Lo que se dejó fuera por no ser similar sin una cuenta que cuadre.
  let excluido = 0;
  const excluidas: string[] = [];
  const fmt = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const porContrato = new Map<(typeof lista)[number], { obs: string[]; estado: EstadoDeLaPieza; importe: number }>();
  const deUnContrato = new Set<string>();
  // Las que pueden estar fuera del período de antigüedad, sin certeza.
  const fueraDeFecha: string[] = [];
  // Las de un contratista que no es el postor ni un integrante.
  const deOtro: string[] = [];
  // Las que parecen repetir otra del anexo.
  const duplicadasEnDuda: string[] = [];
  for (const c of lista) {
    const nombre = `Contratación ${c.n}${c.cliente ? ` (${c.cliente}` : ''}${c.folio ? `${c.cliente ? ', ' : ' ('}${c.folio}` : ''}${c.cliente || c.folio ? ')' : ''}`;
    // Lo de cada contratación también va a su tarjeta (César, doc 27).
    const fila = { obs: [] as string[], estado: 'computa' as EstadoDeLaPieza, importe: 0 };
    porContrato.set(c, fila);
    const anota = (t: string) => {
      const o = `${nombre}: ${t}`;
      observaciones.push(o);
      deUnContrato.add(o);
      fila.obs.push(t.replace(/\.$/, '') + '.');
    };
    // De quién es la experiencia va primero y siempre, aunque el contrato
    // caiga por otra cosa: el Tribunal anuló una calificación porque el acta
    // observó la falta del anexo en unos contratos y en otros iguales no
    // (Resolución N° 9097-2026-TCP-S3; César, 29/12/2026).
    if (c.reorganizacion) anota(`${c.reorganizacion.nota}.`);
    if (objeto === 'servicio' && c.tipo === 'obra') {
      // Aun si las Bases admiten obras como similares, su «Acreditación»
      // de servicios (contratos u órdenes de servicio con conformidad, o
      // comprobantes de pago) no prevé el acta de recepción ni la
      // liquidación de obra: es lo que la Resolución N° 5325-2026-TCP-S6
      // recoge como inconsistencia de las reglas.
      const sinFormaDeAcreditar = !/acta de recepci|liquidaci[oó]n de obra/i.test(extracto.slice(extracto.search(/Acreditaci[óo]n/i)));
      anota(
        `es un contrato de ejecución de OBRA y el objeto convocado es un SERVICIO; la obra es un objeto contractual distinto y no se computa como servicio similar (${RESOLUCIONES_OBJETO}).${
          sinFormaDeAcreditar
            ? ' Además, la «Acreditación» de las Bases solo admite contratos u órdenes de servicio con su conformidad o comprobantes de pago cancelados, no actas de recepción ni liquidaciones de obra.'
            : ''
        }`,
      );
      fila.estado = 'no_computa';
      continue;
    }
    if (objeto === 'bien' && c.tipo === 'obra') {
      anota(`es un contrato de obra y el objeto convocado es un bien; no se computa.`);
      fila.estado = 'no_computa';
      continue;
    }
    // Solo si no cae por otra razón: la fecha, el consorcio o la titularidad.
    if (c.ilegible && c.antiguedad?.estado !== 'fuera' && !c.consorcioSinPorcentaje && c.reorganizacion?.efecto !== 'no_computa') {
      const propio = (c.ilegible * c.participacion) / 100;
      const yaCuenta = ((c.montoQueConsta ?? 0) * c.participacion) / 100;
      ilegibles.push(nombre);
      montoIlegible += c.montoDeclarado ? Math.max(0, Math.min(propio, c.montoDeclarado - yaCuenta)) : propio;
      if (c.montoQueConsta === null) {
        anota(`${c.notas.join('; ').replace(/\.$/, '')}; mientras no se lea, su monto no se computa.`);
        fila.estado = 'por_verificar';
        continue;
      }
    }
    if (c.montoQueConsta === null && c.soloContratado) {
      anota(
        `${c.documentoDeCierre || 'el documento de cierre'} solo consigna el monto contratado (${fmt(c.soloContratado.monto)}), no el ejecutado, facturado o pagado; ese monto no acredita la experiencia (Resolución N° 3723-2026-TCP-S4) y no se computa. Si el comité conoce otra resolución que admita el monto contractual en un caso igual, debe exponer las dos posiciones y motivar cuál aplica.`,
      );
      soloContratados.push(nombre);
      montoContratado += c.soloContratado.monto * (c.participacion / 100);
      fila.estado = c.soloContratado.comprobado ? 'no_computa' : 'por_verificar';
      continue;
    }
    if (c.montoQueConsta === null && c.tipo !== 'obra') {
      // La que se descarta por no ser similar sí puede traer su monto: decir
      // que no consta era falso (28/12/2026).
      if (c.notas.length === 1 && /^no corresponde a /.test(c.notas[0])) anota(`${c.notas[0].replace(/[\s.]+\)$/, ')')}; no se computa.`);
      else anota(
        `no consta el monto con la conformidad, la constancia de prestación o el comprobante de pago cancelado que pide la «Acreditación» de las Bases (${c.documentoDeCierre || 'sin documento de cierre'})${c.notas.length ? `: ${c.notas.join('; ')}` : ''}; no se computa.`,
      );
      // Si se descartó por algo comprobado —un cierre ilegible, pagos solo
      // con el SIAF—, no es que no se hallara: no va al comité por eso.
      // El SIAF tampoco va al comité: César lo confirmó el 17/10/2026,
      // «aplicar siempre, dado que el reporte SIAF no proviene o no es
      // emitido de una entidad financiera», aun sabiendo que así el
      // Consorcio Mega (CP SER-SM-6-2026) no alcanza el monto.
      fila.estado = 'no_computa';
      if (c.notas.length === 0) {
        sinMontoHallado += (c.montoDeclarado * 1) || 0;
        porRevisar.push(nombre);
        fila.estado = 'por_verificar';
      }
      continue;
    }
    if (c.notas.length) anota(`${c.notas.join('; ').replace(/\.$/, '')}.`);
    if (c.incongruencias.length) {
      anota(`no cuadra entre sus documentos —${c.incongruencias.join('; ')}—; el comité debe revisarlo.`);
      fila.estado = 'por_verificar';
    }
    // Una carretera donde piden coliseos se excluye por eso: el acta decía
    // además que no presentó la liquidación, y sí la presentó (14/12/2026).
    if (c.descartada) {
      fila.estado = 'no_computa';
      continue;
    }
    // Conformada o pagada antes del período que admiten las Bases.
    if (c.antiguedad?.estado === 'fuera') {
      anota(`${c.antiguedad.nota}.`);
      fila.estado = 'no_computa';
      continue;
    }
    if (c.montoQueConsta === null) {
      anota(
        `ningún documento de cierre indica el monto ejecutado o facturado (${c.documentoDeCierre || 'no presenta documento de cierre'}); un acta que solo certifica la recepción o la culminación no acredita el monto (Acuerdo de Sala Plena N° 002-2023/TCE; Resoluciones N° 3723-2026-TCP-S4 y N° 2931-2025-TCP-S1). Debió presentar, por ejemplo, la resolución de liquidación.`,
      );
      fila.estado = 'no_computa';
      continue;
    }
    // Contrato modificado (César, pregunta 7): se excluye solo si no hay
    // certeza de la cifra final; las lecturas anteriores, sin el dato, con
    // la regla de antes.
    const sinCifraFinal =
      c.montoFinalCierto === false || (c.montoFinalCierto === null && !c.sustentoModificaciones && Math.abs(c.montoQueConsta - c.montoDeclarado) > 1);
    if (c.tieneModificaciones && sinCifraFinal) {
      anota(
        `el contrato tuvo modificaciones (adicionales, deductivos, reajustes o adendas) y no se presenta la liquidación, la constancia de prestación o el acta de recepción con el monto final ejecutado; no se computa por falta de certeza sobre la cifra final, no por haberse modificado el contrato (Resoluciones N° 5897-2025-TCP-S2, N° 1111-2026-TCP-S1 y N° 6601-2026-TCP-S3).`,
      );
      fila.estado = 'no_computa';
      continue;
    }
    if (c.consorcioSinPorcentaje) {
      anota(
        `se ejecutó en un consorcio y no se adjunta la promesa formal o el contrato de aquel consorcio con el porcentaje de obligaciones del integrante; lo que declara el postor no lo sustituye. Se excluye y se recalcula la experiencia.`,
      );
      fila.estado = 'no_computa';
      continue;
    }
    if (c.tieneModificaciones) {
      anota(
        `el contrato tuvo modificaciones y el documento de conclusión precisa el monto final ejecutado: se computa ese monto (Resoluciones N° 893-2025-TCE-S5, N° 3597-2025-TCP-S5 y N° 9005-2026-TCP-S4).`,
      );
    }
    // La experiencia de otra empresa sin la declaración jurada que piden las
    // Bases no se cuenta ni se subsana; si las demás alcanzan, cumple igual
    // (César, doc 32, 28/12/2026).
    if (c.reorganizacion?.efecto === 'no_computa') {
      fila.estado = 'no_computa';
      continue;
    }
    // En un consorcio anterior se computa la parte del integrante (Consorcio
    // Mega: 49 % de S/ 3 498 236,72), nunca más de lo que el postor declara.
    const propioDe = (monto: number) => {
      const propio = (monto * c.participacion) / 100;
      return Math.min(propio, c.montoDeclarado || propio);
    };
    // De lo periódico, solo lo conformado o pagado dentro del período; si
    // además solo una parte es similar, lo menor.
    const dentro = c.antiguedad?.estado === 'parte' ? c.antiguedad.parte ?? 0 : null;
    const base = c.parteSimilar ? c.parteSimilar.monto : c.montoQueConsta;
    const suyo = propioDe(dentro !== null ? Math.min(dentro, base) : base);
    // El 60 % de un contrato de S/ 400,000.00 son los S/ 240,000.00 que se
    // declaran: no hay diferencia que explicar (28/12/2026).
    const declaraSuParte = c.participacion < 100 && Math.abs(c.montoDeclarado - (c.montoQueConsta * c.participacion) / 100) <= Math.max(1, c.montoQueConsta * 0.005);
    // El anexo y los documentos, campo por campo (César, doc 27): un monto
    // declarado que no es el de los documentos se dice. En una supervisión
    // de obra (21/12/2026) el anexo decía S/ 10,769.00 y el contrato y su
    // liquidación S/ 107,690.00: se computaba lo declarado sin explicarlo.
    if (c.montoDeclarado > 0 && Math.abs(c.montoDeclarado - c.montoQueConsta) > Math.max(1, c.montoQueConsta * 0.005) && !c.tieneModificaciones && !declaraSuParte) {
      anota(
        `el anexo de experiencia declara ${fmt(c.montoDeclarado)} y sus documentos acreditan ${fmt(c.montoQueConsta)}${c.montoDeclarado < c.montoQueConsta ? '; se computa como máximo lo declarado' : ''}.`,
      );
    }
    if (c.antiguedad) anota(`${c.antiguedad.nota}.`);
    computable += suyo;
    fila.importe = suyo;
    if (c.parteSimilar) {
      anota(`${c.parteSimilar.nota}.`);
      if (!c.parteSimilar.cuadra) {
        excluido += propioDe(c.montoQueConsta);
        excluidas.push(nombre);
        fila.estado = 'por_verificar';
      }
    }
    const igual = repetidas.get(c);
    if (igual) {
      dudoso += suyo;
      duplicadasEnDuda.push(nombre);
      anota(`${igual}; si es la misma, se computa una sola vez.`);
      fila.estado = 'por_verificar';
    } else if (c.contratistaAjeno && c.reorganizacion?.efecto !== 'computa') {
      dudoso += suyo;
      deOtro.push(nombre);
      if (!c.reorganizacion) anota(`sus documentos nombran como contratista a «${c.contratistaAjeno}», que no es el postor ni uno de sus integrantes; la experiencia de un tercero no se computa, salvo que se acredite que es la misma persona (cambio de denominación, fusión o escisión).`);
      fila.estado = 'por_verificar';
    } else if (c.antiguedad?.estado === 'duda') {
      dudoso += suyo;
      fueraDeFecha.push(nombre);
      fila.estado = 'por_verificar';
    } else if (c.similarDudoso) {
      dudoso += suyo;
      dudosas.push(nombre);
      anota(`${c.similarDudoso}.`);
      fila.estado = 'por_verificar';
    } else if (c.montoIncongruente) {
      // El monto que se computa es justo el que no cuadra en números y letras.
      dudoso += suyo;
      montosEnDuda.push(nombre);
      fila.estado = 'por_verificar';
    }
  }

  if (incluyeObras) {
    observaciones.push(
      `Advertencia sobre las Bases: el objeto es un servicio y la definición de servicios similares admite la ejecución de obras. El Tribunal ha declarado la nulidad de procedimientos de servicios por esa misma regla (${RESOLUCIONES_NULIDAD}); el comité debe evaluarlo.`,
    );
  }

  if (args.declaracionSuelta && !lista.some((c) => c.contratistaAjeno)) {
    observaciones.push(
      `La oferta trae una declaración jurada de reorganización societaria (página ${args.declaracionSuelta}), pero los contratos son del propio postor o de sus integrantes: no hacía falta, no cambia el resultado y no se piden documentos de esa reorganización (Resolución N° 9047-2026-TCP-S1).`,
    );
  }

  let resultado: Resultado;
  let conclusion: string;
  if (exigido) {
    resultado = computable >= exigido ? 'cumple' : 'no_cumple';
    // Si no alcanza SOLO porque en contrataciones de servicio no se halló
    // el documento con el monto, y con ellas alcanzaría, decide el comité:
    // en ofertas con decenas de comprobantes la lectura de esos documentos
    // no es segura (la experiencia de Kametsa salió 3,98 millones en una
    // corrida y 7,58 en la siguiente).
    if (resultado === 'no_cumple' && porRevisar.length > 0 && computable + sinMontoHallado >= exigido) {
      resultado = 'revision_humana';
      observaciones.push(
        `Sin esas contrataciones se acreditan ${fmt(computable)}; con lo que el postor declara en ellas se alcanzaría lo exigido. El comité debe verificar sus documentos de pago o de cierre: ${porRevisar.join('; ')}.`,
      );
    }
    // Si alcanza solo contando lo que no es seguro que sea similar, lo
    // decide el comité; si alcanza sin ello, basta con dejarlo dicho.
    if (resultado === 'cumple' && dudoso > 0 && computable - dudoso < exigido) {
      resultado = 'revision_humana';
      const que = [
        dudosas.length ? `si ${dudosas.join('; ')} ${dudosas.length === 1 ? 'es similar' : 'son similares'} según las Bases` : '',
        montosEnDuda.length ? `qué monto vale en ${montosEnDuda.join('; ')}, que no dice lo mismo en números y en letras` : '',
        fueraDeFecha.length ? `si ${fueraDeFecha.join('; ')} se ${fueraDeFecha.length === 1 ? 'conformó o pagó' : 'conformaron o pagaron'} dentro del período que admiten las Bases` : '',
        deOtro.length ? `si ${deOtro.join('; ')} ${deOtro.length === 1 ? 'es experiencia' : 'son experiencia'} del postor o de un integrante` : '',
        duplicadasEnDuda.length ? `si ${duplicadasEnDuda.join('; ')} ${duplicadasEnDuda.length === 1 ? 'es otra contratación' : 'son otras contrataciones'} y no la misma declarada dos veces` : '',
      ].filter(Boolean);
      observaciones.push(`Sin ${dudosas.length + montosEnDuda.length + fueraDeFecha.length + deOtro.length + duplicadasEnDuda.length === 1 ? 'esa contratación' : 'esas contrataciones'} se acreditan ${fmt(computable - dudoso)}, menos de lo exigido: el comité debe decidir ${que.join(' y ')}.`);
    }
    // La regla es de César; que el documento no separe los importes, o que
    // el bien sea de otra clase, lo leyó el modelo. Si de eso depende que
    // cumpla, el comité lo confirma antes de descalificar.
    if (resultado === 'no_cumple' && excluido > 0 && computable + excluido >= exigido) {
      resultado = 'revision_humana';
      observaciones.push(
        `Con ${excluidas.length === 1 ? 'esa contratación' : 'esas contrataciones'} se alcanzaría lo exigido: el comité debe confirmar en ${excluidas.join('; ')} que lo vendido no es similar o que sus documentos no separan los importes. Si lo confirma, el postor no cumple.`,
      );
    }
    // Si de eso depende que cumpla, lo decide el comité a la vista de las
    // posiciones: «a fin de que el usuario pueda determinar alguna».
    if (resultado === 'no_cumple' && soloContratados.length > 0 && computable + montoContratado >= exigido) {
      resultado = 'revision_humana';
      observaciones.push(
        `Con el monto contratado de ${soloContratados.join('; ')} se alcanzaría lo exigido. Según la Resolución N° 3723-2026-TCP-S4 no se computa y el postor no cumple; el comité debe confirmarlo en ${soloContratados.length === 1 ? 'ese documento' : 'esos documentos'} o motivar otra posición.`,
      );
    }
    // La copia que no se lee: el Tribunal tiene dos posiciones sobre si se
    // subsana, y César pidió mostrarlas las dos (30/12/2026).
    if (resultado === 'no_cumple' && ilegibles.length > 0 && computable + montoIlegible >= exigido) {
      resultado = 'revision_humana';
      const c = CRITERIOS.find((x) => x.id === 'copia_ilegible')!;
      observaciones.push(
        `Sin ${ilegibles.length === 1 ? 'el documento ilegible' : 'los documentos ilegibles'} de ${ilegibles.join('; ')} se acreditan ${fmt(computable)}; si se ${ilegibles.length === 1 ? 'leyera' : 'leyeran'}, se alcanzaría lo exigido. ${criterioEnTexto(c)} El comité decide cuál aplica y lo motiva.`,
      );
    }
    conclusion = `Conclusión: ${resultado === 'cumple' ? 'cumple' : resultado === 'revision_humana' ? 'queda para el comité' : 'NO CUMPLE'} — monto computable ${fmt(computable)} frente a ${fmt(exigido)} exigidos${esMype && mype ? ' (monto para MYPE)' : ''}.`;
  } else {
    // Sin el monto exigido no se decide por código: se deja lo que concluyó
    // la lectura general, con las observaciones a la vista.
    // Si en alguna no se halló el monto, tampoco se da por incumplido: no
    // se sabe ni cuánto se exige ni cuánto acredita.
    resultado = observaciones.length && computable === 0 ? (porRevisar.length ? 'revision_humana' : 'no_cumple') : ficha.resultado;
    conclusion = `Monto computable: ${fmt(computable)} (no se pudo leer el monto exigido de las Bases).`;
  }

  if (fallidas > 0 && resultado === 'no_cumple') {
    resultado = 'revision_humana';
    observaciones.push(`No se pudo revisar ${fallidas} contratación(es); el comité debe completar la cuenta.`);
  }
  const detalle = lista
    .map((c) => `${c.n}. ${c.objeto.slice(0, 120)} — ${c.tipo}${c.especialidad ? ` (${c.especialidad}, RD N° 0016-2025-EF/54.01)` : ''}; declarado ${fmt(c.montoDeclarado)}; ${c.descartada ? 'no se computa' : `consta ${c.montoQueConsta ? fmt(c.montoQueConsta) : 'sin monto'}`}${c.participacion < 100 ? ` (participación ${c.participacion} %)` : ''}${c.documentoDeCierre ? ` (${c.documentoDeCierre})` : ''}`)
    .join(' | ');
  const contrataciones: ContratacionEvaluada[] = lista.map((c) => {
    const f = porContrato.get(c) ?? { obs: [], estado: 'no_computa' as EstadoDeLaPieza, importe: 0 };
    return {
      n: c.n,
      cliente: c.cliente,
      objeto: c.objeto,
      folios: c.folio,
      ...(c.contrato ? { contrato: c.contrato } : {}),
      ...(c.montoDelContrato ? { montoDelContrato: c.montoDelContrato } : {}),
      ...(c.especialidad ? { especialidad: c.especialidad } : {}),
      ...(c.clasificacion ? { clasificacion: c.clasificacion } : {}),
      ...(c.fechaInicio ? { fechaInicio: c.fechaInicio } : {}),
      ...(c.fechaTermino ? { fechaTermino: c.fechaTermino } : {}),
      ...(c.participacionDe ? { participacionDe: c.participacionDe } : {}),
      ...(c.reorganizacion ? { titularidad: c.reorganizacion.datos } : {}),
      montoDeclarado: c.montoDeclarado,
      montoQueConsta: c.montoQueConsta,
      participacion: c.participacion,
      importe: Math.round(f.importe * 100) / 100,
      documentoDeCierre: c.documentoDeCierre,
      estado: f.estado,
      observaciones: f.obs,
    };
  });
  const generales = observaciones.filter((o) => !deUnContrato.has(o));
  const hallazgo = [conclusion, observaciones.join(' '), `Contrataciones revisadas: ${detalle}`].filter(Boolean).join(' ');
  return {
    ...ficha,
    resultado,
    subsanable: resultado === 'no_cumple' ? false : ficha.subsanable,
    naturalezaDefecto: resultado === 'cumple' ? 'ninguno' : 'sustancial',
    hallazgo,
    sustentoBreve: [conclusion, generales.join(' ')].filter(Boolean).join(' '),
    largoDelHallazgo: hallazgo.length,
    contrataciones,
    montosDeLaExperiencia: {
      exigido: exigido || null,
      declarado: Math.round(lista.reduce((t, c) => t + (c.montoDeclarado || 0), 0) * 100) / 100,
      computable: Math.round(computable * 100) / 100,
    },
    confianza: resultado === 'cumple' ? ficha.confianza : 'media',
    verificada: true,
    // Para el factor que puntúa el monto: solo si la cuenta quedó cerrada.
    ...(porRevisar.length === 0 && fallidas === 0 && dudoso === 0 && excluido === 0 && montoIlegible === 0 ? { montoComputable: Math.round(computable * 100) / 100 } : {}),
  };
}
