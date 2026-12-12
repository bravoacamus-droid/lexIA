/**
 * Lo que la evaluación de las ofertas definitivas toma de la subetapa
 * inicial: la lista de precalificados y las Bases ya leídas (art. 70.3 del
 * Reglamento; `precalificacion.ts`). Solo en el servidor.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { EtapasFinales } from './economica';
import type { ResultadoPostor } from './etapas';
import type { DatosDelExpediente } from './expediente';
import type { LecturaBases } from './motor';
import type { PostorPrecalificado } from './precalificacion';

export interface PrecalificacionPrevia {
  titulo: string;
  expediente: DatosDelExpediente | null;
  procedimiento: LecturaBases['procedimiento'];
  postores: PostorPrecalificado[];
  archivo: string;
  bases: { texto: string; lectura: LecturaBases } | null;
}

/** Con `conTexto: false` no trae las Bases: solo lo que muestra la pantalla. */
export async function basesDeLaPrecalificacion(admin: SupabaseClient, dueno: string, id: string, { conTexto = true } = {}): Promise<PrecalificacionPrevia | { rechazo: string }> {
  const { data } = await admin
    .from('evaluations')
    .select(
      `title, status, bases_file_path, lectura:result->bases, postores:result->postores, lista:result->finales->precalificacion, expediente:result->expediente${conTexto ? ', texto:textos->>bases' : ''}`,
    )
    .eq('id', id)
    .eq('user_id', dueno)
    .is('eliminada_en', null)
    .maybeSingle();
  const e = data as unknown as {
    title: string;
    status: string;
    bases_file_path: string;
    lectura: LecturaBases | null;
    postores: ResultadoPostor[] | null;
    lista: EtapasFinales['precalificacion'] | null;
    expediente: DatosDelExpediente | null;
    texto?: string | null;
  } | null;
  if (!e) return { rechazo: 'No se encontró la evaluación de la precalificación.' };
  if (e.status !== 'done' || !e.lista || !e.lectura) return { rechazo: 'Esa evaluación no es de una precalificación terminada.' };
  if (e.lista.porDefinir.length) return { rechazo: `Falta definir si ${e.lista.porDefinir.join(', ')} ${e.lista.porDefinir.length === 1 ? 'precalifica' : 'precalifican'}.` };
  if (!e.lista.precalificados.length) return { rechazo: 'Ningún postor quedó precalificado.' };
  const { postores, lista } = e;
  return {
    titulo: e.title,
    expediente: e.expediente,
    procedimiento: e.lectura.procedimiento,
    postores: (postores ?? []).filter((p) => lista.precalificados.includes(p.postor)).map((p) => ({ postor: p.postor, ...(p.consorcio?.length ? { integrantes: p.consorcio.map((c) => c.nombre) } : {}) })),
    archivo: e.bases_file_path,
    bases: e.texto ? { texto: e.texto, lectura: e.lectura } : null,
  };
}
