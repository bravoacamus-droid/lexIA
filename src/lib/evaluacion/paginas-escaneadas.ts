/**
 * Qué páginas de un PDF hay que transcribir porque están escaneadas.
 *
 * POR QUÉ (pruebas con el CPA 008-2026, 01/12/2026)
 *
 * `paginasSinTexto` descuenta la cabecera que más se repite. Las hojas 37
 * a 44 son horizontales y traen otra, así que parecían tener texto. La
 * evaluación del requerimiento ya lo tenía en cuenta; la de bases no: no
 * las leía y tampoco avisaba. Ahora las dos usan esto.
 */
import { PDFDocument } from 'pdf-lib';
import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import { quitarTextoInvisible } from '@/lib/ai/ocr-pdf';
import { paginasSinTexto } from '@/lib/ai/pdf';
import { hojaIlegible } from '@/lib/ingestion/legibilidad';

export type BuscarImagenes = (buffer: Buffer, paginas: number[]) => Promise<Set<number>>;

/**
 * Con menos texto que esto y una imagen, la página se transcribe aunque
 * `paginasSinTexto` no la marque. Si era una hoja corta de verdad (una
 * carátula con su logo), transcribirla no hace daño.
 */
const POCO_TEXTO = 400;

export interface CapaDelEscaner {
  /** Páginas (desde 1) que son una imagen con un texto invisible debajo. */
  paginas: number[];
  /** El mismo PDF sin ese texto, para que el modelo lea la imagen. */
  limpio: Buffer;
}

/**
 * Las hojas a las que el escáner les puso debajo su propio reconocimiento
 * de letras. César, documento 32 (28/12/2026): en un requerimiento escaneado
 * no salieron la denominación ni el objeto, y se observó que faltaban la
 * finalidad pública y el objetivo, que sí estaban. Esas hojas «tienen
 * texto», así que se usaba el del escáner, lleno de errores, y nadie miraba
 * la imagen. Si el PDF no se puede abrir, no hay capa que quitar.
 */
export async function capaDelEscaner(buffer: Buffer, imagenes: BuscarImagenes = paginasConImagen): Promise<CapaDelEscaner> {
  const sinCapa = { paginas: [], limpio: buffer };
  if (buffer.length === 0) return sinCapa;
  try {
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const conTextoInvisible = doc.getPages().flatMap((hoja, i) => (quitarTextoInvisible(hoja) ? [i + 1] : []));
    if (conTextoInvisible.length === 0) return sinCapa;
    const conImagen = await imagenes(Buffer.from(buffer), conTextoInvisible);
    const paginas = conTextoInvisible.filter((n) => conImagen.has(n));
    return paginas.length ? { paginas, limpio: Buffer.from(await doc.save()) } : sinCapa;
  } catch (e) {
    console.warn('[escaneadas] no se pudo buscar la capa del escáner:', (e as Error).message.slice(0, 120));
    return sinCapa;
  }
}

/**
 * Las páginas por transcribir, en orden. En `dudosas`, las que ya traían
 * algo de texto: puede ser solo la cabecera o la hoja entera. En `deCapa`,
 * las que traen el texto del escáner: se transcriben de `limpio` y lo leído
 * reemplaza a ese texto. Si con ellas se pasa de `maximo`, solo las que
 * salieron hechas un amasijo: el texto del escáner es peor que la imagen,
 * pero mejor que nada.
 */
export async function paginasPorTranscribir(
  paginas: string[],
  buffer: Buffer,
  imagenes: BuscarImagenes = paginasConImagen,
  maximo = Infinity,
): Promise<{ escaneadas: number[]; dudosas: Set<number>; deCapa: Set<number>; limpio: Buffer }> {
  const sinTexto = new Set(paginasSinTexto(paginas));
  const cortas = paginas.map((_, i) => i + 1).filter((n) => !sinTexto.has(n) && paginas[n - 1].trim().length < POCO_TEXTO);
  // Si no se puede saber, se transcriben: es mejor que no leerlas.
  const dudosas = cortas.length ? await imagenes(Buffer.from(buffer), cortas).catch(() => new Set(cortas)) : new Set<number>();
  const capa = await capaDelEscaner(buffer, imagenes);
  const base = new Set([...sinTexto, ...dudosas]);
  const nuevas = capa.paginas.filter((n) => !base.has(n));
  const deCapa = new Set(base.size + nuevas.length <= maximo ? nuevas : nuevas.filter((n) => hojaIlegible(paginas[n - 1])));
  return { escaneadas: [...base, ...deCapa].sort((a, b) => a - b), dudosas, deCapa, limpio: capa.limpio };
}

/**
 * De las que no se leyeron, las que tienen una imagen. Una hoja en blanco
 * también sale sin texto, y no es ilegible.
 */
export async function soloConImagen(
  sinLeer: number[],
  buffer: Buffer,
  imagenes: BuscarImagenes = paginasConImagen,
): Promise<number[]> {
  if (sinLeer.length === 0) return [];
  const conImagen = await imagenes(Buffer.from(buffer), sinLeer).catch(() => new Set(sinLeer));
  return sinLeer.filter((n) => conImagen.has(n));
}

export async function paginasConImagen(buffer: Buffer, paginas: number[]): Promise<Set<number>> {
  const { OPS } = await getResolvedPDFJS();
  const deImagen = new Set<number>(
    [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat].filter(
      (n): n is number => typeof n === 'number',
    ),
  );
  // Una copia: pdf.js se queda con el búfer que recibe.
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const salida = new Set<number>();
  for (const n of paginas) {
    const lista = await (await pdf.getPage(n)).getOperatorList();
    if (lista.fnArray.some((f: number) => deImagen.has(f))) salida.add(n);
  }
  return salida;
}
