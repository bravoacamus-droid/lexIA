import { NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { BUCKET_DE_SUBIDAS } from '@/lib/archivos/borrar-subidas';
import { nombreDeArchivo } from '@/lib/descargas/nombre-archivo';
import { requerimientoADocx } from '@/lib/generadores/documento';
import { ensamblarRequerimiento, normalizarRespuestas, type RespuestasRequerimiento } from '@/lib/generadores/ensamblador';
import { paraEvaluar } from '@/lib/generadores/evaluar-lo-generado';
import { obtenerPlantilla } from '@/lib/generadores/plantillas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST /api/generadores/requerimientos/[id]/evaluar
 *
 * Deja el Word del requerimiento generado donde se suben los que se van a
 * evaluar y devuelve con qué llenar la ventana de «Nueva evaluación». Antes
 * había que descargarlo, ir al otro módulo y volverlo a subir.
 *
 * No evalúa ni cobra: eso ocurre al pulsar «Evaluar», con el consumo a la
 * vista, por la misma ruta de siempre (`/api/evaluations`). Si no se llega a
 * evaluar, el archivo se borra solo a los 30 días como cualquier otro.
 */
export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data } = await supabase
    .from('requerimientos_plantilla')
    .select('user_id, plantilla_id, denominacion, cuantia, respuestas')
    .eq('id', ctx.params.id)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const fila = data as {
    user_id: string;
    plantilla_id: string;
    denominacion: string;
    cuantia: number | null;
    respuestas: Partial<RespuestasRequerimiento> | null;
  };
  if (fila.user_id !== user.id) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const plantilla = obtenerPlantilla(fila.plantilla_id);
  if (!plantilla) return NextResponse.json({ error: 'plantilla_desconocida' }, { status: 409 });

  const doc = ensamblarRequerimiento(plantilla, normalizarRespuestas(fila.respuestas, fila.denominacion, plantilla), {
    cuantia: fila.cuantia ?? undefined,
  });
  const archivo = await requerimientoADocx(doc.piezas, plantilla);
  const nombre = `${nombreDeArchivo(`Requerimiento — ${fila.denominacion}`, 'Requerimiento', 70)}.docx`;
  // La fecha al comienzo del nombre es la que cuenta los 30 días.
  const limpio = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_');
  const path = `${user.id}/tdr-audit/${Date.now()}-${limpio}`;
  const { error } = await createAdminClient()
    .storage.from(BUCKET_DE_SUBIDAS)
    .upload(path, archivo, { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  if (error) {
    console.error('[evaluar lo generado] no se pudo guardar el Word:', error.message);
    return NextResponse.json({ error: 'no_guardado', message: 'No se pudo preparar el documento. Vuelve a intentarlo en un momento.' }, { status: 500 });
  }

  return NextResponse.json({ archivo: { name: nombre, path, size: archivo.length }, titulo: fila.denominacion, ...paraEvaluar(plantilla) });
}
