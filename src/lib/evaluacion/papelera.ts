/**
 * La papelera de las evaluaciones (prototipos de César, 27/11/2026):
 * «Se moverá a la papelera. Podrás restaurarla con sus selecciones y
 * propuestas editadas.»
 *
 * Solo va a la papelera lo que tiene un resultado que recuperar. Una
 * evaluación que se quedó a medias o falló se borra de una vez, como
 * siempre: no hay nada que restaurar, sus archivos no deben quedarse
 * guardados (César, 18/10/2026) y, si está corriendo, la vuelta en curso se
 * detiene al no encontrar la fila (César, 30/09/2026).
 *
 * Las funciones reciben el cliente con service role y el dueño ya
 * autenticado: cada consulta filtra por `user_id`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { borrarSubidas, rutasDeEvaluacion } from '@/lib/archivos/borrar-subidas';

export type DesenlaceDeEliminar =
  | { estado: 'papelera' }
  | { estado: 'borrada' }
  | { estado: 'no_encontrada' }
  /** Se pidió borrar para siempre una evaluación que no está en la papelera. */
  | { estado: 'no_esta_en_papelera' }
  | { estado: 'error'; detalle: string };

/** Si hay un resultado que valga la pena recuperar. */
export function tieneResultado(e: { status: string; version?: string | null; error?: string | null }): boolean {
  if (e.status === 'done') return true;
  // Segunda evaluación en curso: la primera ya dio su resultado.
  return !!e.version && !e.error;
}

export async function eliminarEvaluacion(
  admin: SupabaseClient,
  dueno: string,
  id: string,
  { definitivo = false }: { definitivo?: boolean } = {},
): Promise<DesenlaceDeEliminar> {
  const { data, error } = await admin
    .from('evaluations')
    .select(
      'status, eliminada_en, bases_file_path, bases_partes, offer_files, subidos:progreso->subidos, version:result->>version, error:result->>error',
    )
    .eq('id', id)
    .eq('user_id', dueno)
    .maybeSingle();
  if (error) return { estado: 'error', detalle: error.message };
  if (!data) return { estado: 'no_encontrada' };
  const fila = data as unknown as {
    status: string;
    eliminada_en: string | null;
    version: string | null;
    error: string | null;
    subidos: string[] | null;
  } & Parameters<typeof rutasDeEvaluacion>[0];

  if (definitivo && !fila.eliminada_en) return { estado: 'no_esta_en_papelera' };

  if (!definitivo && tieneResultado(fila)) {
    const { error: e } = await admin
      .from('evaluations')
      .update({ eliminada_en: fila.eliminada_en ?? new Date().toISOString() } as never)
      .eq('id', id)
      .eq('user_id', dueno);
    return e ? { estado: 'error', detalle: e.message } : { estado: 'papelera' };
  }

  const { error: e } = await admin.from('evaluations').delete().eq('id', id).eq('user_id', dueno);
  if (e) return { estado: 'error', detalle: e.message };
  // Los archivos que aún queden (el requerimiento, los de una evaluación que
  // no terminó o los de una segunda evaluación a medias) se van con ella.
  await borrarSubidas(admin, dueno, [...rutasDeEvaluacion(fila), ...(fila.subidos ?? [])], `evaluación eliminada ${id}`);
  return { estado: 'borrada' };
}

/** Devuelve `false` si no es suya o no estaba en la papelera. */
export async function restaurarEvaluacion(admin: SupabaseClient, dueno: string, id: string): Promise<boolean> {
  const { data, error } = await admin
    .from('evaluations')
    .update({ eliminada_en: null } as never)
    .eq('id', id)
    .eq('user_id', dueno)
    .not('eliminada_en', 'is', null)
    .select('id');
  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0;
}
