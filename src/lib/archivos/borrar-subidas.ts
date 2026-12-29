/**
 * Borrar del almacenamiento los archivos que subió el usuario.
 *
 * Ya no se borran al terminar de procesarse (César, 18/10/2026): se guardan
 * 30 días para volver a descargarlos y los borra el cron (César, 28/12/2026;
 * `plazo-originales.ts` y `originales.ts`). Aquí queda el borrado de lo que
 * se elimina para siempre: una evaluación, un expediente o un pliego.
 *
 * Nunca lanza: un archivo que no se pudo borrar no debe tumbar lo demás.
 * Solo borra dentro de la carpeta del dueño (`<user_id>/…`): las rutas
 * vienen de la base y las escribió el navegador.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export const BUCKET_DE_SUBIDAS = 'uploads';

export async function borrarSubidas(
  cliente: SupabaseClient,
  dueno: string,
  rutas: Array<string | null | undefined>,
  motivo: string,
): Promise<{ borrados: number; error?: string }> {
  const propias = [...new Set(rutas.filter((r): r is string => !!r && r.startsWith(`${dueno}/`)))];
  if (propias.length === 0) return { borrados: 0 };
  let borrados = 0;
  for (let i = 0; i < propias.length; i += 100) {
    const { data, error } = await cliente.storage
      .from(BUCKET_DE_SUBIDAS)
      .remove(propias.slice(i, i + 100))
      .catch((e: Error) => ({ data: null, error: e }));
    if (error) {
      console.error(`[subidas] no se pudieron borrar (${motivo}):`, error.message);
      return { borrados, error: error.message };
    }
    borrados += data?.length ?? 0;
  }
  if (borrados) console.info(`[subidas] ${borrados} archivo(s) borrados: ${motivo}`);
  return { borrados };
}

/**
 * Las rutas que NO están en la carpeta del dueño (`<user_id>/…`).
 * Antes de descargar con service role una ruta que viene de una fila:
 * si la lista no está vacía, no se descarga nada.
 */
export function rutasAjenas(dueno: string, rutas: Array<string | null | undefined>): string[] {
  return rutas.filter((r): r is string => !!r && (!r.startsWith(`${dueno}/`) || r.includes('..')));
}

/** Las rutas de una evaluación: las bases y cada oferta, con sus partes si se subieron partidas. */
export function rutasDeEvaluacion(fila: {
  bases_file_path?: string | null;
  bases_partes?: string[] | null;
  offer_files?: Array<{ path?: string | null; partes?: string[] | null }> | null;
}): string[] {
  return [
    fila.bases_file_path,
    ...(fila.bases_partes ?? []),
    ...(fila.offer_files ?? []).flatMap((o) => [o.path, ...(o.partes ?? [])]),
  ].filter((r): r is string => !!r);
}
