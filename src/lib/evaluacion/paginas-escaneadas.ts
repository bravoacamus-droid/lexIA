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
import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import { paginasSinTexto } from '@/lib/ai/pdf';

export type BuscarImagenes = (buffer: Buffer, paginas: number[]) => Promise<Set<number>>;

/**
 * Con menos texto que esto y una imagen, la página se transcribe aunque
 * `paginasSinTexto` no la marque. Si era una hoja corta de verdad (una
 * carátula con su logo), transcribirla no hace daño.
 */
const POCO_TEXTO = 400;

/**
 * Las páginas por transcribir, en orden. En `dudosas`, las que ya traían
 * algo de texto: puede ser solo la cabecera o la hoja entera.
 */
export async function paginasPorTranscribir(
  paginas: string[],
  buffer: Buffer,
  imagenes: BuscarImagenes = paginasConImagen,
): Promise<{ escaneadas: number[]; dudosas: Set<number> }> {
  const sinTexto = new Set(paginasSinTexto(paginas));
  const cortas = paginas.map((_, i) => i + 1).filter((n) => !sinTexto.has(n) && paginas[n - 1].trim().length < POCO_TEXTO);
  // Si no se puede saber, se transcriben: es mejor que no leerlas.
  const dudosas = cortas.length ? await imagenes(Buffer.from(buffer), cortas).catch(() => new Set(cortas)) : new Set<number>();
  return { escaneadas: [...sinTexto, ...dudosas].sort((a, b) => a - b), dudosas };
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
