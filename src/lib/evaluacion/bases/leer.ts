/**
 * Leer las bases que subió el usuario.
 *
 * Del PDF, página a página, para quitar las cabeceras que se repiten
 * (`paginas.ts`) y para saber en qué página está cada cosa: la columna
 * «Página» del formato de consultas y observaciones la pide (documento
 * 14 de César, 16/10/2026). Del Word, con mammoth: trae los párrafos y
 * las tablas en orden y sin cabeceras de página —un Word no tiene
 * páginas fijas, así que de él no sale número de página—.
 *
 * ## Las páginas escaneadas
 *
 * Las bases del CPA 04-2026-MDS/C-2 de la Municipalidad de Socos
 * (estructura metálica) tienen texto en quince de sus 41 páginas; las
 * páginas 9 a 34 —el Capítulo III, con el requerimiento y la definición
 * de servicios similares— están escaneadas y de cada una solo sale la
 * cabecera. La evaluación de bases revisaba un Capítulo III vacío y no
 * podía ver que esas bases aceptaban OBRAS como servicios similares,
 * que es justo lo que César pidió detectar. Esas páginas se transcriben
 * con el modelo (`transcribirLoLegible`, el mismo lector de la evaluación
 * de ofertas) y la transcripción se guarda en la evaluación, para que
 * una reevaluación o el pliego de consultas no la repitan.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { extractText, getDocumentProxy } from 'unpdf';
import { assertHasExtractableText } from '@/lib/ai/pdf';
import { transcribirLoLegible } from '@/lib/ai/ocr-pdf';
import { deAPocos } from '@/lib/evaluacion/de-a-pocos';
import { paginasPorTranscribir, soloConImagen, type BuscarImagenes } from '@/lib/evaluacion/paginas-escaneadas';
import { hojaIlegible } from '@/lib/ingestion/legibilidad';
import { paginasSinCabeceras } from './paginas';

export interface BasesLeidas {
  texto: string;
  origen: 'docx' | 'pdf';
  paginas?: number;
  /**
   * El texto de cada página, ya sin cabeceras. `texto` es exactamente
   * `textoPaginas.join('\n')`: así una posición del texto dice su página.
   */
  textoPaginas?: string[];
  /** El número impreso de cada página, o `null` si no se supo. */
  folios?: Array<number | null>;
  /** Páginas (desde 1) que se leyeron transcribiendo la imagen. */
  transcritas?: number[];
  /** Páginas escaneadas que no se pudieron transcribir. */
  ilegibles?: number[];
}

/** Lo que la evaluación necesita de la lectura (`evaluarBases`). */
export function camposDeLaLectura(l: BasesLeidas) {
  return {
    texto: l.texto,
    origen: l.origen,
    textoPaginas: l.textoPaginas,
    folios: l.folios,
    transcritas: l.transcritas,
    ilegibles: l.ilegibles,
  };
}

/** Más de esto escaneado no cabe en el tiempo de una evaluación de bases. */
const MAX_ESCANEADAS = 120;
/**
 * Páginas por llamada al modelo. Tramos cortos y en paralelo: acaba antes,
 * y si uno falla se pierden menos páginas.
 */
const TRAMO = 4;
/** Cada tramo abre el PDF entero: más a la vez llena la memoria. */
export const TRAMOS_A_LA_VEZ = 10;
/**
 * Una hoja que ya traía texto solo se completa si la transcripción añade
 * al menos esto. Si no, era una hoja corta (una carátula) ya leída, y
 * repetirla confundiría el cotejo con el estándar.
 */
const TEXTO_NUEVO = 200;

/** «=== Página 12 ===\n…» → mapa página → texto. */
export function porPagina(transcrito: string): Map<number, string> {
  const salida = new Map<number, string>();
  for (const trozo of transcrito.split(/(?==== P[áa]gina \d+ ===)/)) {
    const n = Number(/=== P[áa]gina (\d+) ===/.exec(trozo)?.[1]);
    if (!n) continue;
    const t = trozo.replace(/=== P[áa]gina \d+ ===/, '').replace(/\[p[áa]gina sin texto legible\]/gi, '').trim();
    salida.set(n, `${salida.get(n) ?? ''} ${t}`.trim());
  }
  return salida;
}

export function enTramos(paginas: number[]): Array<[number, number]> {
  const rangos: Array<[number, number]> = [];
  for (const n of paginas) {
    const ultimo = rangos[rangos.length - 1];
    if (ultimo && n === ultimo[1] + 1 && n - ultimo[0] < TRAMO) ultimo[1] = n;
    else rangos.push([n, n]);
  }
  return rangos;
}

/**
 * Dónde se guarda lo transcrito: página (desde 1) → texto.
 *
 * Va en la columna `textos` de la evaluación (migración 0085, que ya
 * tiene la RLS del dueño). En el almacenamiento no se puede: el bucket
 * `uploads` solo admite PDF, imágenes y Word.
 */
export interface CacheDeTranscripcion {
  leer: () => Promise<Record<string, string> | null>;
  guardar: (transcritas: Record<string, string>) => Promise<void>;
}

/** La caché en la fila de la evaluación de bases. */
export function cacheEnEvaluacion(cliente: SupabaseClient, evaluacionId: string): CacheDeTranscripcion {
  return {
    leer: async () => {
      const { data } = await cliente.from('evaluations').select('textos').eq('id', evaluacionId).maybeSingle();
      const t = (data as { textos: { basesTranscritas?: Record<string, string> } | null } | null)?.textos;
      return t?.basesTranscritas ?? null;
    },
    guardar: async (transcritas) => {
      const { error } = await cliente
        .from('evaluations')
        .update({ textos: { basesTranscritas: transcritas } } as never)
        .eq('id', evaluacionId);
      if (error) console.error('[bases] no se guardó la transcripción:', error.message);
    },
  };
}

type LeerTramo = typeof transcribirLoLegible;

/**
 * Transcribe las páginas escaneadas que falten y devuelve todas las que
 * se tengan. Lo transcrito se guarda aunque una parte falle. El segundo
 * intento es solo con las páginas que faltaron.
 */
async function transcribirEscaneadas(
  ruta: string,
  buffer: Buffer,
  escaneadas: number[],
  cache: CacheDeTranscripcion | undefined,
  opciones: { limiteMs?: number; leerTramo?: LeerTramo },
): Promise<Map<number, string>> {
  const leerTramo = opciones.leerTramo ?? transcribirLoLegible;
  const guardadas = { ...((await cache?.leer().catch(() => null)) ?? {}) };
  const faltan = new Set(escaneadas.filter((n) => !guardadas[String(n)]));
  if (faltan.size > 0) {
    const nombre = (ruta.split('/').pop() ?? 'bases.pdf').replace(/\.pdf$/i, '');
    const nuevas = new Map<number, string>();
    let seAcabo = false;
    const trabajo = deAPocos(enTramos([...faltan]), TRAMOS_A_LA_VEZ, async (tramo) => {
      let pendientes = [tramo];
      for (let intento = 1; intento <= 2 && pendientes.length > 0; intento++) {
        const otraVez: Array<[number, number]> = [];
        for (const [desde, fin] of pendientes) {
          if (seAcabo) return;
          try {
            const r = await leerTramo(buffer, desde, fin, nombre);
            for (const [n, t] of porPagina(r.texto)) {
              if (t.length >= 20 && n >= desde && n <= fin) nuevas.set(n, t);
            }
            // Sin páginas perdidas, una que no llegó está en blanco.
            if (r.fallidas > 0) {
              const perdidas = Array.from({ length: fin - desde + 1 }, (_, i) => desde + i).filter((n) => !nuevas.has(n));
              otraVez.push(...enTramos(perdidas));
            }
          } catch (e) {
            console.error(`[bases] transcripción ${desde}-${fin}, intento ${intento}:`, (e as Error).message.slice(0, 120));
            otraVez.push([desde, fin]);
          }
        }
        pendientes = otraVez;
      }
    });
    let reloj: ReturnType<typeof setTimeout> | undefined;
    await (opciones.limiteMs === undefined
      ? trabajo
      : Promise.race([
          trabajo,
          new Promise<void>((ok) => {
            reloj = setTimeout(ok, opciones.limiteMs);
          }),
        ]));
    clearTimeout(reloj);
    seAcabo = true;
    for (const [n, t] of nuevas) guardadas[String(n)] = t;
    if (nuevas.size > 0) await cache?.guardar(guardadas);
  }
  return new Map(Object.entries(guardadas).map(([k, v]) => [Number(k), v]));
}

export async function leerBases(
  admin: SupabaseClient,
  ruta: string,
  opciones: {
    cache?: CacheDeTranscripcion;
    /**
     * `false`: no transcribir nada nuevo, usar solo lo guardado. Para
     * ubicar hallazgos ya hechos (el pliego de una evaluación anterior),
     * donde basta saber dónde empieza cada página.
     */
    transcribir?: boolean;
    /** Cuánto puede tardar la transcripción. Lo que no llegue queda en `ilegibles`. */
    limiteMs?: number;
    /** Para probarlo sin Gemini. */
    leerTramo?: LeerTramo;
    conImagen?: BuscarImagenes;
  } = {},
): Promise<BasesLeidas> {
  const { cache, transcribir = true } = opciones;
  const { data, error } = await admin.storage.from('uploads').download(ruta);
  if (error || !data) throw new Error(`No se pudieron descargar las bases: ${error?.message ?? 'sin datos'}`);
  const buffer = Buffer.from(await data.arrayBuffer());

  if (/\.docx$/i.test(ruta)) {
    const mammoth = (await import('mammoth')).default;
    const { value } = await mammoth.extractRawText({ buffer });
    return { texto: value, origen: 'docx' };
  }

  // Una copia: pdf.js se queda con el búfer que recibe.
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const crudas = ((await extractText(pdf, { mergePages: false })).text as string[]).map(String);

  const { escaneadas, dudosas, deCapa, limpio } = await paginasPorTranscribir(crudas, buffer, opciones.conImagen, MAX_ESCANEADAS);
  const transcritas: number[] = [];
  let ilegibles: number[] = [];
  if (escaneadas.length > 0 && escaneadas.length <= MAX_ESCANEADAS) {
    const leidas = transcribir
      ? await transcribirEscaneadas(ruta, Buffer.from(limpio), escaneadas, cache, opciones)
      : new Map(Object.entries((await cache?.leer().catch(() => null)) ?? {}).map(([k, v]) => [Number(k), v]));
    const sinLeer: number[] = [];
    for (const n of escaneadas) {
      const t = leidas.get(n);
      if (t) {
        if (dudosas.has(n) && t.length < crudas[n - 1].trim().length + TEXTO_NUEVO) continue;
        // Se conserva lo que traía la capa de texto —la cabecera— delante:
        // así la cabecera se sigue quitando igual que en las demás hojas.
        // El texto del escáner, en cambio, se reemplaza: repetiría la hoja mal leída.
        crudas[n - 1] = deCapa.has(n) ? t : `${crudas[n - 1]}\n${t}`;
        transcritas.push(n);
      } else if (!deCapa.has(n) || hojaIlegible(crudas[n - 1])) {
        sinLeer.push(n);
      }
    }
    ilegibles = await soloConImagen(sinLeer, buffer, opciones.conImagen);
  } else if (escaneadas.length > MAX_ESCANEADAS) {
    ilegibles = escaneadas;
  }

  const { paginas, folios } = paginasSinCabeceras(crudas);
  const texto = paginas.join('\n');
  // Un escaneo sin capa de texto que tampoco se pudo transcribir no se
  // puede cotejar: mejor decirlo.
  assertHasExtractableText(texto, pdf.numPages);
  return {
    texto,
    origen: 'pdf',
    paginas: pdf.numPages,
    textoPaginas: paginas,
    folios,
    ...(transcritas.length ? { transcritas } : {}),
    ...(ilegibles.length ? { ilegibles } : {}),
  };
}
