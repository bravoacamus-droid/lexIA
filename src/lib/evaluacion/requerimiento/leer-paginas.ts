/**
 * Las páginas del requerimiento en PDF, con las escaneadas transcritas.
 *
 * POR QUÉ (prueba con el CPA 008-2026, 01/12/2026)
 *
 * Las páginas 28 a 46 —los términos de referencia— están escaneadas: de
 * cada una solo sale la cabecera. El evaluador decía que el documento
 * OMITÍA la conformidad, el pago y todo el alcance técnico, cuando no los
 * había leído. La evaluación de bases ya las transcribe (`bases/leer.ts`);
 * aquí se usa lo mismo, con un límite de tiempo.
 *
 * Lo que no se alcance a leer se devuelve en `ilegibles`: con páginas sin
 * leer no se puede afirmar que algo falta.
 */
import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';
import { paginasSinTexto, textoPorPagina } from '@/lib/ai/pdf';
import { transcribirPaginasSueltas } from '@/lib/ai/ocr-pdf';
import { enTramos, porPagina } from '@/lib/evaluacion/bases/leer';

export interface PaginasDelRequerimiento {
  paginas: string[];
  /** Páginas (desde 1) que se leyeron transcribiendo la imagen. */
  transcritas: number[];
  /** Páginas escaneadas que no se pudieron leer. */
  ilegibles: number[];
}

/**
 * Con menos texto que esto y una imagen, la página se transcribe aunque
 * `paginasSinTexto` no la marque. Caso: las hojas 37 a 44 del CPA 008-2026
 * son horizontales y traen otra cabecera, así que parecían tener texto.
 * Si era una hoja corta de verdad, transcribirla no hace daño.
 */
const POCO_TEXTO = 400;

/** Un requerimiento no suele pasar de esto; más no cabe en el tiempo. */
const MAX_ESCANEADAS = 60;

export async function leerPaginasDelRequerimiento(
  buffer: Buffer,
  opciones: {
    limiteMs: number;
    nombre?: string;
    /** Por si hay que probarlo sin Gemini. */
    transcribir?: (buffer: Buffer, desde: number, hasta: number, nombre: string) => Promise<string>;
    conImagen?: (buffer: Buffer, paginas: number[]) => Promise<Set<number>>;
  },
): Promise<PaginasDelRequerimiento> {
  // Copias: pdf.js se queda con el búfer que recibe.
  const paginas = await textoPorPagina(Buffer.from(buffer));
  return completarEscaneadas(paginas, buffer, opciones);
}

/** Aparte de la lectura del PDF, para poder probarlo. */
export async function completarEscaneadas(
  originales: string[],
  buffer: Buffer,
  opciones: Parameters<typeof leerPaginasDelRequerimiento>[1],
): Promise<PaginasDelRequerimiento> {
  const paginas = [...originales];
  const imagenes = opciones.conImagen ?? paginasConImagen;
  const marcadas = new Set(paginasSinTexto(paginas));
  const dudosas = paginas.map((_, i) => i + 1).filter((n) => !marcadas.has(n) && paginas[n - 1].trim().length < POCO_TEXTO);
  if (dudosas.length) {
    for (const n of await imagenes(Buffer.from(buffer), dudosas).catch(() => new Set(dudosas))) marcadas.add(n);
  }
  const escaneadas = [...marcadas].sort((a, b) => a - b);
  if (escaneadas.length === 0) return { paginas, transcritas: [], ilegibles: [] };

  const transcribir = opciones.transcribir ?? transcribirPaginasSueltas;
  const leidas = new Map<number, string>();
  const porLeer = new Set(escaneadas.slice(0, MAX_ESCANEADAS));
  let reloj: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all(
      enTramos([...porLeer]).map(async ([desde, hasta]) => {
        try {
          const t = await transcribir(Buffer.from(buffer), desde, hasta, opciones.nombre ?? 'requerimiento');
          for (const [n, contenido] of porPagina(t)) {
            if (porLeer.has(n) && contenido.length >= 20) leidas.set(n, contenido);
          }
        } catch (e) {
          console.error(`[requerimiento] transcripción ${desde}-${hasta}:`, (e as Error).message.slice(0, 120));
        }
      }),
    ),
    // Se queda con los tramos que hayan llegado.
    new Promise<void>((ok) => {
      reloj = setTimeout(ok, opciones.limiteMs);
    }),
  ]);
  clearTimeout(reloj);

  // Una página corta o en blanco también sale sin texto. Solo es ilegible
  // si tiene una imagen que no se leyó; si no, una hoja en blanco al final
  // impedía reportar cualquier omisión.
  const sinLeer = escaneadas.filter((n) => !leidas.has(n));
  const conImagen = sinLeer.length
    ? await imagenes(Buffer.from(buffer), sinLeer).catch(() => new Set(sinLeer))
    : new Set<number>();
  const transcritas: number[] = [];
  for (const n of escaneadas) {
    const t = leidas.get(n);
    if (!t) continue;
    // La transcripción ya trae la cabecera: reemplaza al poco texto que
    // había, salvo que sea más corta.
    paginas[n - 1] = t.length >= paginas[n - 1].trim().length ? t : `${paginas[n - 1]}\n${t}`;
    transcritas.push(n);
  }
  return { paginas, transcritas, ilegibles: sinLeer.filter((n) => conImagen.has(n)) };
}

async function paginasConImagen(buffer: Buffer, paginas: number[]): Promise<Set<number>> {
  const { OPS } = await getResolvedPDFJS();
  const deImagen = new Set<number>(
    [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat].filter(
      (n): n is number => typeof n === 'number',
    ),
  );
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const salida = new Set<number>();
  for (const n of paginas) {
    const lista = await (await pdf.getPage(n)).getOperatorList();
    if (lista.fnArray.some((f: number) => deImagen.has(f))) salida.add(n);
  }
  return salida;
}
