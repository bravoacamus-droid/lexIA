/**
 * La revisión de la sección específica, capítulo por capítulo.
 *
 * La sección específica la llena la Entidad: elige factores, fija
 * montos, escribe el requerimiento. Ahí no se busca texto que falte
 * —faltan, con razón, las opciones que no eligió— sino lo que César
 * pide detectar: exigencias no previstas, restricciones injustificadas,
 * instrucciones del estándar que no se cumplieron, inconsistencias.
 *
 * La referencia es el mismo capítulo de la bases estándar, entero: con
 * los corchetes, que a menudo dicen el límite —«MONTO QUE NO PODRÁ SER
 * MAYOR A TRES VECES LA CUANTÍA»—, y con las instrucciones azules para
 * la Entidad —«obligatoriamente deben considerarse mínimo dos factores
 * de evaluación. Estos factores deben sumar 100 puntos»—.
 *
 * Lo que el modelo no pueda citar literal de las bases no se reporta: si
 * la cita no aparece, el hallazgo se descarta.
 */
import { generateText } from 'ai';
import { generatorModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { auditarCitas, type BuscarEnBiblioteca } from '@/lib/normativa/citas';
import { ubicarCita } from '@/lib/evaluacion/mejora/texto';
import { diceQueAlgoFalta } from '@/lib/evaluacion/requerimiento/exigibles';
import type { BuscarSustento } from '@/lib/evaluacion/mejora/sustento';
import type { CapituloDeLasBases } from './capitulos';
import { ubicarEnCapitulo, type PaginasDeLasBases } from './ubicacion';
import type { HallazgoBases, Severidad, TipoHallazgoBases } from './tipos';
import { comprobacionesDelDoc19 } from './doc19';
import type { FactorDelCuadro } from './reglas-fijas';

const TIPOS: TipoHallazgoBases[] = [
  'modificacion_indebida',
  'omision',
  'exigencia_no_prevista',
  'restriccion_injustificada',
  'inconsistencia',
];
const SEVERIDADES: Severidad[] = ['critico', 'alto', 'medio', 'bajo'];

/**
 * Lo que se le da al modelo de cada texto, como mucho: solo frena un
 * documento anómalo. Con 70 mil, en unas bases de obras (LP abreviada
 * 01-2026, Huancavelica, 01/12/2026) no se revisaban los requisitos de
 * calificación: empiezan en el carácter 83 817 del Capítulo III. Y con 32
 * mil se cortaban 19 capítulos del estándar (el más largo tiene 57 376).
 */
export const TOPE_BASES = 200_000;
export const TOPE_ESTANDAR = 70_000;

const FORMA = `
{
  "hallazgos": [
    {
      "tipo": "exigencia_no_prevista" | "restriccion_injustificada" | "modificacion_indebida" | "omision" | "inconsistencia",
      "severidad": "critico" | "alto" | "medio" | "bajo",
      "titulo": "<una línea>",
      "numeral": "<numeral de las bases, p. ej. 3.2 o 2.2.1.1; vacío si no lo tiene>",
      "literal": "<literal dentro del numeral tal como lo rotulan las bases, p. ej. B. o g); varios: g), h) y i); vacío si no lo tiene>",
      "enLasBases": "<texto de las bases copiado literalmente, una o dos oraciones>",
      "enElEstandar": "<lo que dice el estándar o su instrucción en ese punto>",
      "analisis": "<dos a cuatro oraciones: por qué es un problema>",
      "norma": "<la norma que se vulnera o sustenta, o el estándar>",
      "paraElProveedor": { "tipo": "observacion" | "consulta", "solicitud": "<qué se pide al comité>" },
      "paraLaEntidad": "<qué corregir antes de publicar>",
      "terminosClave": ["<2 a 4 expresiones literales y cortas del tema, como aparecerían en un pronunciamiento: p. ej. otras penalidades, experiencia del postor>"]
    }
  ]
}`.trim();

/**
 * Lo que hay que comprobar en cada capítulo, sí o sí.
 *
 * Sin lista, la revisión encontraba cosas distintas cada vez: en dos
 * pasadas sobre las mismas bases del CPA 008-2026, una vio que el factor
 * de integridad daba cinco puntos a quien presenta el ISO 37001 y
 * también a quien no, y la otra no. Esa es justo la clase de error que
 * tiene que salir siempre.
 */
function listaDeComprobacion(titulo: string): string {
  const t = titulo.toUpperCase();
  if (/EVALUACI/.test(t)) {
    return `· Que haya al menos dos factores de evaluación y que sumen cien puntos.
· Que en cada factor quien no presenta, no acredita o no mejora el mínimo reciba 0 puntos, y que el puntaje crezca con la mejora (nunca al revés).
· Que los puntajes máximos respeten los que fija el estándar entre corchetes.
· Que los coeficientes de ponderación sumen 1.00 y estén en los rangos del estándar.
· Que la forma de acreditar cada factor sea la del estándar.`;
  }
  if (/REQUERIMIENTO/.test(t)) {
    return `· Requisitos de calificación: montos de facturación y experiencia dentro de los límites que el estándar fija entre corchetes; medios de acreditación solo los del estándar.
· Exigencias que restrinjan la concurrencia: ubicación geográfica, marcas, antigüedad, certificaciones, licencias o documentos no previstos.
· Penalidades: cada una con su supuesto, su forma de cálculo y su procedimiento de verificación; que la suma no exceda el 10 % del monto vigente. Un porcentaje de la UIT es una base de cálculo válida y objetiva: no observes que no se calcule sobre el monto del contrato.
· Plazo de ejecución determinado y coherente en todo el capítulo.`;
  }
  if (/PROCEDIMIENTO/.test(t)) {
    return `· Documentos para la admisión: solo los del estándar (y los excepcionales que él mismo autoriza).
· Documentos facultativos y bonificaciones previstas por el estándar.
· Documentos para perfeccionar el contrato: solo los del estándar o los sustentados en la estrategia de contratación.
· Plazos y requisitos coherentes con el resto de las bases.`;
  }
  if (/PROFORMA|CONTRATO/.test(t)) {
    return `· Que las cláusulas del estándar estén y que no se hayan alterado sus condiciones.
· Que las penalidades coincidan con las del requerimiento y tengan su cuadro completo.
· Que no queden instrucciones para la Entidad en el texto final.`;
  }
  return `· Que los datos del procedimiento (objeto, cuantía, sistema de contratación, plazo, financiamiento) sean coherentes entre sí.`;
}

// La estrategia, la evidencia de mercado y el pliego absolutorio no se
// suben con las bases (César, 10/12/2026, respuesta 5): la regla 8 lo dice.
function prompt(c: CapituloDeLasBases, procedimiento: string, sustento: string, desdePdf: boolean, sinLeer?: string, doc19?: string): string {
  return `Eres especialista en contratación pública del Perú —Ley N° 32069, Ley
General de Contrataciones Públicas, y su Reglamento aprobado por Decreto
Supremo N° 009-2025-EF—. Revisas el ${c.rotulo} — ${c.titulo} de unas
BASES de ${procedimiento}, comparándolo con el mismo capítulo de las BASES
ESTÁNDAR que aprobó el OECE para ese procedimiento.

Cómo leer el ESTÁNDAR:
· El texto normal es el que debe figurar en las bases.
· Lo que va [ENTRE CORCHETES] lo llena la Entidad; a veces dice el límite
  de lo que puede poner.
· ⟦Instrucción para la Entidad: …⟧ son las reglas que la Entidad debe
  cumplir al llenar el capítulo. No figuran en las bases finales.

Busca SOLO problemas reales, de estos tipos:
· exigencia_no_prevista: las bases piden un documento, requisito o
  condición que ni el estándar ni la normativa prevén en ese sitio.
· restriccion_injustificada: un requisito, factor o condición que limita
  la concurrencia más allá de lo que el estándar permite: montos sobre el
  límite, plazos o experiencia desproporcionados, marcas, certificaciones
  no exigibles.
· modificacion_indebida: se cambió texto que el estándar no deja cambiar,
  o se incumplió una ⟦Instrucción⟧ (por ejemplo, factores que no suman
  cien puntos o menos de dos factores).
· omision: falta contenido que el estándar exige en este capítulo.
· inconsistencia: el capítulo se contradice (plazos, montos, cantidades).

REGLAS QUE NO SE NEGOCIAN
1. Llenar los corchetes, elegir entre las opciones del estándar y quitar
   las instrucciones es lo que la Entidad debe hacer: eso NO es un
   hallazgo. Que falte una opción que la Entidad no eligió, tampoco.
2. "enLasBases" es texto de las BASES copiado literalmente, carácter por
   carácter. Si no puedes copiarlo literal, no reportes el hallazgo. En
   una omisión, "enLasBases" puede ir vacío y "enElEstandar" dice lo que
   falta.
3. Cita normas solo si están en el SUSTENTO, en el ESTÁNDAR o en los
   CONTROLES DEL DOCUMENTO DE REVISIÓN, con
   su forma completa («numeral 44.6 del Reglamento aprobado por Decreto
   Supremo N° 009-2025-EF»). El régimen de la Ley N° 30225 está derogado.
   Los CONTROLES son para ti: no los nombres ni los copies, y nunca van en
   "enElEstandar", que es solo texto del ESTÁNDAR.
4. Menos y ciertos: si no hay problemas, "hallazgos": []. No rellenes.
5. "paraElProveedor": "observacion" si se vulnera la norma o el estándar;
   "consulta" si es algo ambiguo que conviene aclarar. "solicitud" dice
   en una o dos oraciones qué se pide al comité.
6. Severidad (documento de revisión de bases de César, punto 4): critico
   si el defecto puede impedir la participación, invalidar la metodología
   o alterar materialmente la prelación; alto si afecta de forma
   sustantiva la acreditación, la comparabilidad o la ejecución; medio si
   su efecto es limitado; bajo si es un error formal sin impacto material.
7. Solo si el capítulo de las bases tiene menos de 1.500 caracteres, o
   remite expresamente a un documento aparte, trátalo como posiblemente
   incompleto: repórtalo como "consulta" de severidad "medio", pidiendo
   confirmar que el contenido completo forma parte de las bases. Nunca
   como omisión crítica.
8. No afirmes que algo es un derecho, una obligación o una causal de
   nulidad si no lo dicen el ESTÁNDAR, el SUSTENTO o los CONTROLES DEL
   DOCUMENTO DE REVISIÓN. Ante un posible vicio de nulidad, di la regla
   vulnerada y su incidencia, y deja la decisión a la autoridad
   competente: nunca declares nulo el procedimiento.
   La estrategia de contratación, la evidencia de mercado y el pliego
   absolutorio no forman parte de esta revisión: no los pidas ni digas
   que faltan. Si una exigencia solo vale con sustento en la estrategia,
   puedes formular una "consulta" pidiendo confirmar ese sustento.
9. Antes de decir que una exigencia «no está prevista» en el estándar,
   busca si el ESTÁNDAR permite añadirla con una condición: por ejemplo,
   «otros documentos, en caso se haya sustentado en la estrategia de
   contratación» entre los requisitos para perfeccionar el contrato. Si
   la permite, es una "consulta" sobre esa condición, no un pedido de
   eliminarla. Un mismo defecto se reporta una sola vez.
${
    desdePdf
      ? `9. El texto de las BASES se extrajo de un PDF: las tablas pierden su
   forma y sus celdas salen seguidas —el puntaje máximo de un factor puede
   quedar pegado a la primera opción—, los subíndices se pierden (c1 + c2
   sale «c + c») y pueden colarse números de página. Nada de eso es un
   hallazgo. Si un puntaje o un dato de una tabla parece contradictorio,
   repórtalo como "consulta" de severidad "medio" pidiendo confirmarlo,
   nunca como observación crítica.
`
      : ''
  }10. Español del Perú, registro formal. Devuelve ÚNICAMENTE el JSON.

${
    sinLeer
      ? `ATENCIÓN: no se pudieron leer ${sinLeer} de este capítulo (están
escaneadas). No reportes omisiones ni digas que algo falta o está
incompleto: puede estar ahí. Observa solo lo que se lee.

`
      : ''
  }COMPRUEBA EN ESTE CAPÍTULO, UNO POR UNO
${listaDeComprobacion(c.titulo)}
${doc19 ? `
Y LOS CONTROLES DEL DOCUMENTO DE REVISIÓN DE BASES
${doc19}
` : ''}
ESTÁNDAR — ${c.rotulo} ${c.titulo}
${c.estandar.slice(0, TOPE_ESTANDAR)}

BASES — ${c.rotulo} ${c.titulo} (${c.bases.length.toLocaleString('es-PE')} caracteres)
${c.bases.slice(0, TOPE_BASES)}${c.bases.length > TOPE_BASES ? '\n[… el capítulo sigue; se revisó la primera parte]' : ''}

${sustento ? `SUSTENTO NORMATIVO\n${sustento}` : 'No hay sustento normativo adicional: cita solo lo que diga el estándar.'}

FORMA DE LA RESPUESTA
${FORMA}`;
}

const texto = (o: Record<string, unknown>, k: string) => (typeof o[k] === 'string' ? (o[k] as string).trim() : '');

export interface PeticionDeRevision {
  capitulo: CapituloDeLasBases;
  procedimiento: string;
  /** Las bases vienen de un PDF: sus tablas llegan sin forma. */
  desdePdf?: boolean;
  buscarSustento: BuscarSustento;
  buscarEnBiblioteca?: BuscarEnBiblioteca;
  alUsar?: (uso: { entrada: number; salida: number }) => void;
  /** Dónde empieza cada página, para la columna «Página». Sin ella (Word), va vacía. */
  paginas?: PaginasDeLasBases;
  /** Las páginas de este capítulo que no se pudieron leer. */
  sinLeer?: string;
  /** Cuánto puede tardar. Si no llega, el capítulo sale como no revisado. */
  limiteMs?: number;
  /** El estándar (be-N): activa los controles propios del formato (documento 19). */
  estandarId?: string;
  /** Los factores del cuadro resumen, leídos sin modelo: el Capítulo IV recibe solo sus reglas. */
  factores?: Pick<FactorDelCuadro, 'nombre' | 'puntos'>[];
}

/** El modelo no pudo revisar el capítulo (las dos pasadas fallaron). */
export class RevisionFallida extends Error {
  constructor(readonly capitulo: string) {
    super(`No se pudo revisar el ${capitulo}`);
    this.name = 'RevisionFallida';
  }
}

/** Palabras de un texto, para comparar dos hallazgos. */
const palabrasDe = (t: string) =>
  new Set(
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .match(/[a-z0-9]{3,}/g) ?? [],
  );

function parecido(a: string, b: string): number {
  const x = palabrasDe(a);
  const y = palabrasDe(b);
  if (x.size === 0 || y.size === 0) return 0;
  let comunes = 0;
  for (const w of x) if (y.has(w)) comunes++;
  return comunes / Math.min(x.size, y.size);
}

/** ¿Hablan dos hallazgos de lo mismo? Del mismo texto de las bases, o del mismo asunto si son omisiones. */
export function mismoHallazgo(a: HallazgoBases, b: HallazgoBases): boolean {
  if (a.enLasBases && b.enLasBases) return parecido(a.enLasBases, b.enLasBases) >= 0.6;
  return parecido(`${a.titulo} ${a.enElEstandar ?? ''}`, `${b.titulo} ${b.enElEstandar ?? ''}`) >= 0.5;
}

const PESO: Record<Severidad, number> = { critico: 0, alto: 1, medio: 2, bajo: 3 };

/**
 * Dos pasadas por capítulo, en paralelo, y se juntan.
 *
 * Una sola pasada perdía hallazgos de una ejecución a otra; la segunda
 * —con algo más de temperatura— recoge lo que la primera no vio. Lo que
 * sale en las dos se cuenta una vez, con la severidad mayor. La
 * precisión la cuida la cita literal: lo que no esté en las bases se cae
 * en cualquiera de las dos.
 */
const ternas = (t: string) => {
  const w = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9ñ]+/g) ?? [];
  return w.slice(3).map((_, i) => w.slice(i, i + 4).join(' '));
};

/**
 * Lo que el modelo copió de nuestras comprobaciones y no del estándar. El
 * 28/12/2026 puso una de ellas en «lo que dicen las bases estándar»: el
 * informe le habría atribuido al OECE un texto que no es suyo.
 */
export function esDeLasComprobaciones(cita: string, comprobaciones: string, estandar: string): boolean {
  const suyas = ternas(cita);
  if (suyas.length === 0) return false;
  const parte = (t: string) => {
    const hay = new Set(ternas(t));
    return suyas.filter((x) => hay.has(x)).length / suyas.length;
  };
  const deAqui = parte(comprobaciones);
  return deAqui >= 0.4 && deAqui > parte(estandar);
}

export async function revisarCapitulo(p: PeticionDeRevision): Promise<HallazgoBases[]> {
  const c = p.capitulo;
  const fin = p.limiteMs === undefined ? undefined : Date.now() + p.limiteMs;
  const sustento = await p.buscarSustento(
    `${c.titulo} bases ${p.procedimiento} ${c.bases.slice(0, 600)}`.slice(0, 900),
  );

  const comprobaciones = comprobacionesDelDoc19(c.titulo, p.estandarId, p.factores);
  const pasadas = await Promise.all(
    [0.1, 0.5].map(async (temperatura) => {
      try {
        const { text, usage } = await generateText({
          model: generatorModel,
          prompt: prompt(c, p.procedimiento, sustento, p.desdePdf ?? true, p.sinLeer, comprobaciones),
          temperature: temperatura,
          ...(fin === undefined ? {} : { abortSignal: AbortSignal.timeout(Math.max(1, fin - Date.now())) }),
        });
        p.alUsar?.({ entrada: usage?.promptTokens ?? 0, salida: usage?.completionTokens ?? 0 });
        const crudo = parseJsonLoose<{ hallazgos?: unknown }>(text);
        return Array.isArray(crudo.hallazgos) ? (crudo.hallazgos as Record<string, unknown>[]) : [];
      } catch (e) {
        console.error('[bases] una pasada de la revisión falló:', c.rotulo, (e as Error).message);
        return null;
      }
    }),
  ).then((ps) => {
    // Si fallan las dos pasadas, el capítulo NO se revisó: no es lo mismo
    // que «sin hallazgos». El 16/10/2026 se acabó el saldo de Gemini a
    // mitad de una prueba y la evaluación salió «sin hallazgos» en la
    // sección específica, como si las bases estuvieran bien.
    if (ps.every((x) => x === null)) throw new RevisionFallida(c.rotulo);
    return ps.map((x) => x ?? []);
  });

  const salida: HallazgoBases[] = [];
  let n = 0;
  for (const h of pasadas.flat()) {
    const tipo = TIPOS.includes(h.tipo as TipoHallazgoBases) ? (h.tipo as TipoHallazgoBases) : null;
    if (!tipo) continue;
    const enLasBases = texto(h, 'enLasBases');
    // La cita tiene que estar en el capítulo: si no, el hallazgo se cae.
    if (enLasBases && !ubicarCita(c.bases, enLasBases)) {
      console.warn('[bases] cita no encontrada, se descarta:', c.rotulo, enLasBases.slice(0, 80));
      continue;
    }
    if (!enLasBases && tipo !== 'omision') continue;
    // Lo que parece faltar puede estar en las páginas que no se leyeron.
    if (p.sinLeer && (tipo === 'omision' || diceQueAlgoFalta(texto(h, 'titulo'), enLasBases))) continue;
    const prov = (h.paraElProveedor ?? {}) as Record<string, unknown>;
    const analisis = texto(h, 'analisis');
    const norma = texto(h, 'norma');
    const candidato: HallazgoBases = {
      id: '',
      tipo,
      severidad: SEVERIDADES.includes(h.severidad as Severidad) ? (h.severidad as Severidad) : 'medio',
      titulo: texto(h, 'titulo') || 'Observación a las bases',
      seccion: 'Específica',
      capitulo: `${c.rotulo} — ${c.titulo}`,
      numeral: texto(h, 'numeral'),
      enLasBases,
      ...(texto(h, 'enElEstandar') && !esDeLasComprobaciones(texto(h, 'enElEstandar'), comprobaciones, c.estandar) ? { enElEstandar: texto(h, 'enElEstandar') } : {}),
      analisis,
      norma,
      paraElProveedor: {
        tipo: prov.tipo === 'consulta' ? 'consulta' : 'observacion',
        solicitud: texto(prov, 'solicitud'),
      },
      paraLaEntidad: texto(h, 'paraLaEntidad'),
      // Para buscar en la biblioteca por palabra clave (27/11/2026).
      terminosClave: (Array.isArray(h.terminosClave) ? (h.terminosClave as unknown[]) : [])
        .filter((t): t is string => typeof t === 'string')
        .map((t) => t.replace(/["«»']/g, '').trim())
        .filter((t) => t.length >= 3 && t.split(/\s+/).length <= 5)
        .slice(0, 4),
      origen: 'revision',
      avisos: [],
    };
    const repetido = salida.findIndex((x) => mismoHallazgo(x, candidato));
    if (repetido >= 0) {
      // Se queda el más grave de los dos.
      if (PESO[candidato.severidad] < PESO[salida[repetido].severidad]) {
        salida[repetido] = { ...candidato, id: salida[repetido].id };
      }
      continue;
    }
    n += 1;
    salida.push({ ...candidato, id: `${c.rotulo.replace(/\s+/g, '-').toLowerCase()}-${n}` });
  }

  // Numeral, literal y página: del texto de las bases, no del modelo. El
  // literal que él proponga solo vale si existe en ese numeral.
  for (const h of salida) {
    const crudo = pasadas.flat().find((x) => texto(x, 'enLasBases') === h.enLasBases && texto(x, 'titulo') === h.titulo);
    const u = ubicarEnCapitulo({
      hallazgo: { ...h, literal: crudo ? texto(crudo, 'literal') : '' },
      capitulo: c.bases,
      desde: c.desde,
      paginas: p.paginas,
    });
    h.numeral = u.numeral;
    h.literal = u.literal;
    if (u.pagina) h.pagina = u.pagina;
    if (u.paginaArchivo) h.paginaArchivo = u.paginaArchivo;
  }

  // Las citas se auditan al final, una vez por hallazgo que queda.
  for (const h of salida) {
    h.avisos = (await auditarCitas(`${h.analisis}\n${h.norma}`, `${sustento}\n${c.estandar}`, p.buscarEnBiblioteca)).avisos;
  }
  return salida;
}
