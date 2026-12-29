/**
 * La papelera de los expedientes de ejecución y de los pliegos de consultas
 * (prototipos de César, 21/12/2026: «Se ocultará… Podrás restaurarlo desde
 * la papelera, incluidos sus documentos»). Es la de las evaluaciones
 * (`lib/evaluacion/papelera.ts`) con otra tabla: eliminar la mueve a la
 * papelera, de ahí se restaura o se borra para siempre, y a los 30 días la
 * borra el cron con sus archivos (`plazo-papelera.ts`).
 *
 * Reciben un cliente que puede escribir la fila —el de la sesión, con RLS,
 * o el de servicio en el cron— y el dueño: cada consulta filtra por
 * `user_id`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { borrarSubidas } from '@/lib/archivos/borrar-subidas';
import { archivosBajo, carpetaDelPliego } from '@/lib/archivos/originales';
import { corteDePapelera } from '@/lib/evaluacion/plazo-papelera';

export type TablaConPapelera = 'expedientes' | 'pliegos_consultas';

export type DesenlaceDeEliminar =
  | { estado: 'papelera' }
  | { estado: 'borrado' }
  | { estado: 'no_encontrado' }
  /** Se pidió borrar para siempre algo que no está en la papelera. */
  | { estado: 'no_esta_en_papelera' }
  | { estado: 'error'; detalle: string };

/** Los archivos subidos que se van con la fila al borrarla para siempre. */
async function rutasDe(db: SupabaseClient, tabla: TablaConPapelera, dueno: string, id: string): Promise<string[]> {
  if (tabla === 'expedientes') {
    const { data } = await db.from('expediente_documentos').select('ruta').eq('expediente_id', id);
    return ((data ?? []) as Array<{ ruta: string | null }>).map((d) => d.ruta).filter((r): r is string => !!r);
  }
  const { data } = await db.from('pliegos_consultas').select('bases_storage_path').eq('id', id).maybeSingle();
  const ruta = (data as { bases_storage_path: string | null } | null)?.bases_storage_path;
  // Las bases, el informe y los Excel que se cargaron en él.
  const suyos = await archivosBajo(db, carpetaDelPliego(dueno, id)).catch(() => []);
  return [...(ruta ? [ruta] : []), ...suyos.map((a) => a.ruta)];
}

const NOMBRE: Record<TablaConPapelera, string> = { expedientes: 'expediente', pliegos_consultas: 'pliego de consultas' };

export async function eliminarRegistro(
  db: SupabaseClient,
  tabla: TablaConPapelera,
  dueno: string,
  id: string,
  { definitivo = false, eliminadoAntesDe }: { definitivo?: boolean; /** Solo si está en la papelera desde antes de esta fecha. */ eliminadoAntesDe?: string } = {},
): Promise<DesenlaceDeEliminar> {
  const { data, error } = await db.from(tabla).select('eliminado_en').eq('id', id).eq('user_id', dueno).maybeSingle();
  if (error) return { estado: 'error', detalle: error.message };
  if (!data) return { estado: 'no_encontrado' };
  const enPapelera = !!(data as { eliminado_en: string | null }).eliminado_en;

  if (!definitivo) {
    if (enPapelera) return { estado: 'papelera' };
    const { error: e } = await db
      .from(tabla)
      .update({ eliminado_en: new Date().toISOString() } as never)
      .eq('id', id)
      .eq('user_id', dueno);
    return e ? { estado: 'error', detalle: e.message } : { estado: 'papelera' };
  }
  if (!enPapelera) return { estado: 'no_esta_en_papelera' };

  // Las rutas se leen antes: al borrar la fila se van sus documentos.
  const rutas = await rutasDe(db, tabla, dueno, id);
  // Si el dueño lo restaura entre la lectura y el borrado, no se borra.
  let borrado = db.from(tabla).delete().eq('id', id).eq('user_id', dueno).not('eliminado_en', 'is', null);
  if (eliminadoAntesDe) borrado = borrado.lt('eliminado_en', eliminadoAntesDe);
  const { data: borrados, error: e } = await borrado.select('id');
  if (e) return { estado: 'error', detalle: e.message };
  if (!borrados?.length) return { estado: 'no_esta_en_papelera' };
  await borrarSubidas(db, dueno, rutas, `${NOMBRE[tabla]} eliminado ${id}`);
  return { estado: 'borrado' };
}

/** Devuelve `false` si no es suyo o no estaba en la papelera. */
export async function restaurarRegistro(db: SupabaseClient, tabla: TablaConPapelera, dueno: string, id: string): Promise<boolean> {
  const { data, error } = await db
    .from(tabla)
    .update({ eliminado_en: null } as never)
    .eq('id', id)
    .eq('user_id', dueno)
    .not('eliminado_en', 'is', null)
    .select('id');
  if (error) throw new Error(error.message);
  return (data?.length ?? 0) > 0;
}

/** Borra para siempre lo que lleva más de 30 días en la papelera, de todos los usuarios. */
export async function vaciarPapeleraDe(
  admin: SupabaseClient,
  tabla: TablaConPapelera,
  { ahora = new Date(), limite = 200, dueno }: { ahora?: Date; limite?: number; /** Solo los de este usuario: para las pruebas. */ dueno?: string } = {},
): Promise<{ vencidos: number; borrados: number; fallidos: number; error?: string }> {
  const corte = corteDePapelera(ahora);
  let consulta = admin.from(tabla).select('id, user_id').lt('eliminado_en', corte).order('eliminado_en').limit(limite);
  if (dueno) consulta = consulta.eq('user_id', dueno);
  const { data, error } = await consulta;
  if (error) return { vencidos: 0, borrados: 0, fallidos: 1, error: error.message };
  const filas = (data ?? []) as unknown as Array<{ id: string; user_id: string }>;
  const r: { vencidos: number; borrados: number; fallidos: number; error?: string } = { vencidos: filas.length, borrados: 0, fallidos: 0 };
  for (const f of filas) {
    const d = await eliminarRegistro(admin, tabla, f.user_id, f.id, { definitivo: true, eliminadoAntesDe: corte });
    if (d.estado === 'borrado') r.borrados++;
    else if (d.estado === 'error') {
      r.fallidos++;
      r.error = d.detalle;
    }
  }
  return r;
}
