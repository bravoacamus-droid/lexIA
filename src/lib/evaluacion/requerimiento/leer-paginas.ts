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
import { textoPorPagina } from '@/lib/ai/pdf';
import { transcribirLoLegible } from '@/lib/ai/ocr-pdf';
import { enTramos, porPagina, TRAMOS_A_LA_VEZ } from '@/lib/evaluacion/bases/leer';
import { deAPocos } from '@/lib/evaluacion/de-a-pocos';
import { hojaIlegible } from '@/lib/ingestion/legibilidad';
import { paginasPorTranscribir, soloConImagen, type BuscarImagenes } from '@/lib/evaluacion/paginas-escaneadas';

export interface PaginasDelRequerimiento {
  paginas: string[];
  /** Páginas (desde 1) que se leyeron transcribiendo la imagen. */
  transcritas: number[];
  /** Páginas escaneadas que no se pudieron leer. */
  ilegibles: number[];
}

/** Un requerimiento no suele pasar de esto; más no cabe en el tiempo. */
const MAX_ESCANEADAS = 100;

export async function leerPaginasDelRequerimiento(
  buffer: Buffer,
  opciones: {
    limiteMs: number;
    nombre?: string;
    /** Por si hay que probarlo sin Gemini. */
    transcribir?: (buffer: Buffer, desde: number, hasta: number, nombre: string) => Promise<string>;
    conImagen?: BuscarImagenes;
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
  const { escaneadas, deCapa, limpio } = await paginasPorTranscribir(paginas, buffer, opciones.conImagen, MAX_ESCANEADAS);
  if (escaneadas.length === 0) return { paginas, transcritas: [], ilegibles: [] };

  const transcribir =
    opciones.transcribir ?? (async (...a: Parameters<typeof transcribirLoLegible>) => (await transcribirLoLegible(...a)).texto);
  const leidas = new Map<number, string>();
  const porLeer = new Set(escaneadas.slice(0, MAX_ESCANEADAS));
  let reloj: ReturnType<typeof setTimeout> | undefined;
  let seAcabo = false;
  await Promise.race([
    deAPocos(enTramos([...porLeer]), TRAMOS_A_LA_VEZ, async ([desde, hasta]) => {
        if (seAcabo) return;
        try {
          const t = await transcribir(Buffer.from(limpio), desde, hasta, opciones.nombre ?? 'requerimiento');
          for (const [n, contenido] of porPagina(t)) {
            if (porLeer.has(n) && contenido.length >= 20) leidas.set(n, contenido);
          }
        } catch (e) {
          console.error(`[requerimiento] transcripción ${desde}-${hasta}:`, (e as Error).message.slice(0, 120));
        }
    }),
    // Se queda con los tramos que hayan llegado.
    new Promise<void>((ok) => {
      reloj = setTimeout(ok, opciones.limiteMs);
    }),
  ]);
  clearTimeout(reloj);
  seAcabo = true;

  // Una página corta o en blanco también sale sin texto. Solo es ilegible
  // si tiene una imagen que no se leyó; si no, una hoja en blanco al final
  // impedía reportar cualquier omisión.
  // La que tiene el texto del escáner, y se entiende, no queda sin leer.
  const sinLeer = escaneadas.filter((n) => !leidas.has(n) && !(deCapa.has(n) && !hojaIlegible(paginas[n - 1])));
  const ilegibles = await soloConImagen(sinLeer, buffer, opciones.conImagen);
  const transcritas: number[] = [];
  for (const n of escaneadas) {
    const t = leidas.get(n);
    if (!t) continue;
    // La transcripción ya trae la cabecera: reemplaza al poco texto que
    // había, salvo que sea más corta. La del escáner se reemplaza siempre.
    paginas[n - 1] = deCapa.has(n) || t.length >= paginas[n - 1].trim().length ? t : `${paginas[n - 1]}\n${t}`;
    transcritas.push(n);
  }
  return { paginas, transcritas, ilegibles };
}
