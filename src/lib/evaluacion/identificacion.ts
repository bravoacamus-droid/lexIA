/**
 * Quién presenta la oferta: un postor solo o un consorcio, con sus
 * integrantes.
 *
 * POR QUÉ
 *
 * En el CP SER-SM-6-2026 (mantenimiento vial, Ayacucho) las cinco ofertas
 * eran de consorcios. El acta las presentó como postores individuales,
 * con el nombre de UNO de los integrantes —el que más se repetía en el
 * texto— y «No aplica» en las columnas de integrantes y porcentaje.
 * César (documento 13, 10/10/2026): «debió haber puesto el nombre del
 * consorcio y no el nombre de uno de los integrantes, asimismo […]
 * quiénes forman parte del consorcio y su porcentaje de participación».
 * Y en admisión, los documentos que corresponden a cada integrante —la
 * representación de quien suscribe, sobre todo— se evalúan integrante
 * por integrante.
 *
 * CÓMO
 *
 * La promesa de consorcio (Anexo N° 4) dice el nombre, los integrantes,
 * su participación y el representante común. Se le da al modelo el
 * comienzo de la oferta y los tramos donde aparecen la promesa y la
 * declaración de datos del postor, y devuelve esa identificación. Si no
 * responde, se cae a la razón social más repetida (`postor.ts`).
 */
import { generateText } from 'ai';
import { fastModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { razonSocialDeLaOferta } from './postor';

export interface IntegranteConsorcio {
  nombre: string;
  ruc?: string;
  /** «60 %» tal como lo dice la promesa. */
  participacion?: string;
  obligaciones?: string;
}

export interface IdentificacionPostor {
  /** El nombre con que se presenta: el del consorcio o la razón social. */
  nombre: string;
  esConsorcio: boolean;
  ruc?: string;
  integrantes: IntegranteConsorcio[];
  representanteComun?: string;
}

const SISTEMA = `Identificas al postor de una oferta presentada en un procedimiento de selección del Estado peruano.

Devuelve SOLO este JSON, sin markdown:
{"esConsorcio": true|false, "nombre": "", "ruc": "", "integrantes": [{"nombre": "", "ruc": "", "participacion": "", "obligaciones": ""}], "representanteComun": ""}

- Solo la PROMESA DE CONSORCIO para ESTE procedimiento (el Anexo N° 4, dirigido a los evaluadores o al comité) hace consorcio al postor. Un contrato de consorcio de una contratación ANTERIOR —el que el postor adjunta para acreditar su experiencia— NO lo hace consorcio: en ese caso el postor se presenta solo.
- Si es un consorcio: "nombre" es el nombre del consorcio tal como lo escribe la promesa («CONSORCIO MANTENIMIENTO VIAL AYACUCHO»), "integrantes" son TODAS las empresas o personas que lo conforman, con su RUC, su porcentaje de participación («60%») y sus obligaciones copiadas tal como las enumera la promesa (hasta 600 caracteres; de ellas depende si el certificado ISO que aporta cada integrante puntúa), y "representanteComun" el nombre del representante común.
- Si no, "esConsorcio" es false, "nombre" es la razón social del postor y "integrantes" va vacío.
- No confundas al postor con terceros que aparecen en la oferta: clientes de su experiencia, proveedores que le alquilan equipos, bancos, aseguradoras, profesionales.
- Copia nombres, RUC y porcentajes tal como figuran. Si un dato no está, déjalo vacío; no lo inventes.`;

/** Lo que se le da a leer: el comienzo y los tramos de la promesa y del Anexo 1. */
function extracto(texto: string): string {
  const t = texto;
  const trozos: string[] = [t.slice(0, 12_000)];
  const marcas = /PROMESA\s+(?:FORMAL\s+)?DE\s+CONSORCIO|CONTRATO\s+DE\s+CONSORCIO|DATOS\s+DEL\s+POSTOR|ANEXO\s+N[°º.]?\s*0?[14]\b/gi;
  let m: RegExpExecArray | null;
  let n = 0;
  const vistos: number[] = [];
  while ((m = marcas.exec(t)) && n < 8) {
    if (vistos.some((v) => Math.abs(v - m!.index) < 3000)) continue;
    vistos.push(m.index);
    trozos.push(t.slice(Math.max(0, m.index - 500), m.index + 5000));
    n++;
  }
  return trozos.join('\n\n[…]\n\n').slice(0, 50_000);
}

export async function identificarPostor(texto: string): Promise<IdentificacionPostor | null> {
  try {
    const { text } = await generateText({
      model: fastModel,
      system: SISTEMA,
      prompt: extracto(texto),
      temperature: 0,
      maxTokens: 900,
      abortSignal: AbortSignal.timeout(60_000),
    });
    const crudo = parseJsonLoose(text) as Partial<IdentificacionPostor> & { integrantes?: unknown };
    const nombre = String(crudo?.nombre ?? '').replace(/\s+/g, ' ').trim();
    if (!nombre) return null;
    const integrantes = (Array.isArray(crudo.integrantes) ? crudo.integrantes : [])
      .map((x) => {
        const o = x as unknown as Record<string, unknown>;
        const limpio = (v: unknown) => (v ? String(v).replace(/\s+/g, ' ').trim() : '') || undefined;
        return {
          nombre: limpio(o.nombre) ?? '',
          ruc: limpio(o.ruc),
          participacion: limpio(o.participacion),
          obligaciones: limpio(o.obligaciones),
        };
      })
      .filter((x) => x.nombre);
    const esConsorcio = !!crudo.esConsorcio && integrantes.length >= 2 && hayPromesaDeConsorcio(texto);
    if (crudo.esConsorcio && !esConsorcio) {
      // Documento 15 de César (17/10/2026): EDDU CONTRATISTAS S.A.C. se
      // presentó sola y salió como «CONSORCIO EDDU», el consorcio con el que
      // ejecutó en 2023 el contrato que trae como experiencia.
      const propia = razonSocialDeLaOferta(texto);
      const integrante = integrantes.find((i) => propia && plano(i.nombre) === plano(propia));
      return {
        nombre: propia ?? integrante?.nombre ?? nombre.replace(/^CONSORCIO\s+/i, ''),
        esConsorcio: false,
        ruc: integrante?.ruc,
        integrantes: [],
      };
    }
    return {
      nombre: esConsorcio && !/consorcio/i.test(nombre) ? `CONSORCIO ${nombre}` : nombre,
      esConsorcio,
      ruc: crudo.ruc ? String(crudo.ruc).trim() || undefined : undefined,
      integrantes: esConsorcio ? integrantes : [],
      representanteComun: crudo.representanteComun ? String(crudo.representanteComun).trim() || undefined : undefined,
    };
  } catch (e) {
    console.warn('[evaluacion] no se pudo identificar al postor:', (e as Error).message.slice(0, 160));
    return null;
  }
}

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Si la oferta trae una promesa de consorcio para ESTE procedimiento: el
 * Anexo N° 4, que va dirigido a los evaluadores o al comité. Un contrato de
 * consorcio anterior («se procede a la suscripción y formalización del
 * presente contrato de consorcio») no lo es.
 *
 * El propio formato del Anexo N° 4 dice «formalizar el contrato de consorcio
 * en caso de obtener la buena pro»: si el escaneo perdía el «Señores
 * EVALUADORES», la promesa pasaba por contrato antiguo y el consorcio salía
 * con el nombre de un integrante (prueba del 12/12/2026). Con el título del
 * Anexo N° 4 encima y esa oferta a futuro, es la promesa.
 */
export function hayPromesaDeConsorcio(texto: string): boolean {
  for (const m of texto.matchAll(/PROMESA\s+(?:FORMAL\s+)?DE\s+CONSORCIO/gi)) {
    const ventana = texto.slice(Math.max(0, m.index! - 800), m.index! + 1500);
    const titulo = texto.slice(Math.max(0, m.index! - 60), m.index!);
    if (/ANEXO\s+N?[°º.]*\s*0?4\b[^\wáéíóú]*$/i.test(titulo) && /en\s+caso\s+de\s+(?:obtener|resultar|ser)\b[^.;]{0,40}\bbuena\s+pro/i.test(texto.slice(m.index!, m.index! + 1500))) return true;
    if (/formalizaci[óo]n\s+del\s+presente\s+contrato|contrato\s+de\s+consorcio/i.test(ventana) && !/EVALUADORES|COMIT[ÉE]/i.test(ventana)) continue;
    if (/EVALUADORES|COMIT[ÉE]\s+DE\s+SELECCI|Se[ñn]ores|ANEXO\s+N?[°º.]?\s*0?4\b/i.test(ventana)) return true;
  }
  return false;
}

/** Para el prompt de cada etapa: quién es el postor y, si es consorcio, cómo se evalúa. */
export function bloqueDeIdentificacion(id: IdentificacionPostor | null | undefined): string {
  if (!id) return '';
  if (!id.esConsorcio) {
    return `IDENTIFICACIÓN DEL POSTOR: ${id.nombre}${id.ruc ? ` (RUC ${id.ruc})` : ''}, postor individual. Los contratos y promesas de consorcio que haya en su oferta son de contrataciones anteriores: sirven para su experiencia, no para las condiciones de consorcio de este procedimiento.`;
  }
  const lista = id.integrantes
    .map((i) => `  - ${i.nombre}${i.ruc ? ` (RUC ${i.ruc})` : ''}${i.participacion ? ` — ${i.participacion}` : ''}${i.obligaciones ? ` — obligaciones: ${i.obligaciones}` : ''}`)
    .join('\n');
  return `IDENTIFICACIÓN DEL POSTOR: ${id.nombre}, CONSORCIO integrado por:
${lista}${id.representanteComun ? `\nRepresentante común: ${id.representanteComun}` : ''}

Por ser consorcio, los documentos que las Bases piden a CADA integrante —la representación de quien suscribe (vigencia de poder o documento equivalente de cada uno), las declaraciones juradas que cada integrante debe firmar, su inscripción en el RNP, su habilitación— se evalúan INTEGRANTE POR INTEGRANTE: en el hallazgo di, para cada uno, qué presentó y si cumple. Un requisito de este tipo solo se cumple si lo cumplen todos los que deben cumplirlo. Al escribir, llama al postor por el nombre del consorcio, no por el de un integrante.`;
}

const PROMESA_ACTUAL = /promesa\s+(?:formal\s+)?de\s+consorcio|anexo\s*n?[°º.]*\s*0?4\b/i;
const FORMA_DE_LA_PROMESA = /\bfirma|\bsuscri|legaliza|notari|validez/i;

/** Si el texto habla de cómo está firmada la promesa de este consorcio, no la de uno anterior. */
export function esDeLaFirmaDeLaPromesa(t: string): boolean {
  return PROMESA_ACTUAL.test(t) && FORMA_DE_LA_PROMESA.test(t) && !/consorcio\s+anterior|\baquel\b/i.test(t);
}

/**
 * Si la admisión ya observó la firma de la promesa de consorcio.
 *
 * La firma se revisa y se subsana en la admisión. En la prueba del
 * 12/12/2026 la firma sin legalizar de un integrante volvía a salir en la
 * experiencia, el equipamiento y la infraestructura: el comité decidía
 * cuatro veces lo mismo. Si la admisión NO la observó, la calificación sí
 * puede decirlo: callarlo ahí perdería el defecto.
 */
export function firmaObservadaEnAdmision(
  admision: { etapa: string; fichas: Array<{ requisito: string; resultado: string; hallazgo: string }> } | undefined,
): boolean {
  return (
    admision?.etapa === 'admision' &&
    admision.fichas.some((f) => f.resultado !== 'cumple' && PROMESA_ACTUAL.test(f.requisito) && esDeLaFirmaDeLaPromesa(`${f.requisito}. ${f.hallazgo}`))
  );
}

/** Para los prompts de la calificación, cuando la admisión ya observó la firma. */
export const FIRMA_YA_OBSERVADA = `YA OBSERVADO EN LA ADMISIÓN: la firma o la legalización de la promesa de consorcio (Anexo N° 4) de esta oferta. Se subsana allí. No la repitas aquí: no la menciones en el hallazgo ni en las observaciones, tampoco para decir que ya se observó ni que recibiste esta indicación, y no cambies por ella el resultado de ningún requisito de calificación. De la promesa sí usas los integrantes, sus obligaciones y sus porcentajes, y cualquier otro problema se observa como siempre.`;

/** Otra materia en la misma observación: entonces no se quita, aunque nombre la firma. */
const OTRA_MATERIA = /alquiler|compraventa|factura|certificad|constancia|licencia|direcci[óo]n|distrito|ubicaci|\bkm\b|\bm2\b|\bhp\b|t[íi]tulo|vigencia de poder|obligaciones|porcentaje/i;

/**
 * Quita de un ítem de la calificación lo que solo repite la firma de la
 * promesa. Si era lo único que lo dejaba para el comité, el ítem cumple. A
 * uno que no cumple no se le toca nada.
 */
export function sinFirmaDeLaPromesa(item: { resultado: string; observaciones: string[] }): boolean {
  if (item.resultado === 'no_cumple') return false;
  const quedan = item.observaciones.filter((o) => !esDeLaFirmaDeLaPromesa(o) || OTRA_MATERIA.test(o));
  if (quedan.length === item.observaciones.length) return false;
  item.observaciones = quedan;
  if (!quedan.length) item.resultado = 'cumple';
  return true;
}

/** La conclusión que escribió el modelo, sin las oraciones que solo repiten la firma. */
export function textoSinFirmaDeLaPromesa(t: string): string {
  return t
    .split(/(?<=[a-záéíóúñ0-9)\]]{2}\.)\s+(?=[A-ZÁÉÍÓÚÑ])|(?<=[a-záéíóúñ0-9)\]]{2};)\s+/)
    .filter((o) => !esDeLaFirmaDeLaPromesa(o) || OTRA_MATERIA.test(o))
    .join(' ')
    // Si lo quitado iba tras un punto y coma, la oración termina ahí.
    .replace(/;(?=\s+[A-ZÁÉÍÓÚÑ]|$)/g, '.')
    .trim();
}

/**
 * A un postor individual no le aplican la promesa de consorcio ni las
 * condiciones de participación (número de consorciados, porcentajes).
 *
 * ARLETTCONS (Socos, 04-2026-MDS) postula sola y aporta como experiencia un
 * contrato de 2024 de CONSORCIO CUCULIPAMPA, 80 % y 20 %. En una corrida
 * (11/12/2026) el modelo tomó ese 20 % como su participación actual y la
 * daba por descalificada: «mínimo 40 % por consorciado». Se decide aquí,
 * con la identificación del postor, y solo a su favor.
 */
export function sinReglasDeConsorcio<T extends { requisito: string; resultado: string; hallazgo: string }>(
  f: T,
  id: IdentificacionPostor | null | undefined,
): T {
  if (!id || id.esConsorcio || f.resultado === 'cumple') return f;
  const r = f.requisito.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const esDeConsorcio =
    /^\W*(?:[a-z0-9.]{1,6}[.)]\s+)?(?:promesa (?:formal )?de consorcio|(?:condiciones|requisitos)\b.{0,20}consorcio|participacion en consorcio|numero maximo de (?:consorciados|integrantes)|porcentaje minimo de participacion)/.test(r);
  if (!esDeConsorcio) return f;
  return {
    ...f,
    resultado: 'cumple',
    naturalezaDefecto: 'ninguno',
    subsanable: undefined,
    confianza: 'alta',
    verificada: true,
    jurisprudencia: [],
    evidencia: [],
    documentoPresentado: 'No corresponde: el postor se presenta en forma individual.',
    hallazgo: `No aplica: ${id.nombre} se presenta como postor individual, no en consorcio. Los contratos de consorcio que figuran en su oferta corresponden a contrataciones anteriores y se valoran en su experiencia.`,
  } as T;
}
