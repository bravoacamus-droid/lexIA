import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { carpetaDelPliego, guardarOriginal } from '@/lib/archivos/originales';
import { leerArchivoDeConsultas } from '@/lib/consultas/leer-archivo';
import { filaParaGuardar } from '@/lib/consultas/repositorio';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST — crea un pliego desde el Word de una formulación o de una
 * absolución (César, doc 29, 21/12/2026: «cargar el archivo» en vez de
 * transcribir), o desde el Excel que se descarga del SEACE (doc 30,
 * 22/12/2026), que trae las solicitudes de todos los participantes. Para
 * sumar un archivo a un pliego ya abierto está `/[id]/incorporar`.
 *
 * La lectura es por código (`consultas/leer-archivo.ts`): no usa el modelo y
 * no cobra, como crear un pliego vacío. Redactar sí cobra.
 *
 * Multipart: `archivo` (.docx, .xls, .xlsx o .csv) y, opcional, `cara` para
 * forzar el lado cuando el archivo no lo dice.
 */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const datos = await req.formData().catch(() => null);
  const r = await leerArchivoDeConsultas(datos?.get('archivo'));
  if (!r.ok) return NextResponse.json({ error: r.error, detail: r.detail }, { status: r.status });
  const { leido } = r;
  const pedida = datos?.get('cara');
  // Un Word de absolución solo puede ser una absolución: sus celdas son respuestas.
  const yaAbsuelto = !r.enHoja && leido.cara === 'absolucion';
  const cara = !yaAbsuelto && (pedida === 'formulacion' || pedida === 'absolucion') ? pedida : leido.cara;
  const e = leido.encabezado;

  const { data: pliego, error } = await supabase
    .from('pliegos_consultas')
    .insert({
      user_id: user.id,
      cara,
      procedimiento: e.procedimiento.slice(0, 400),
      numero_procedimiento: e.numeroProcedimiento.slice(0, 120),
      objeto: e.objeto.slice(0, 4000),
      participante: (e.participante ?? '').slice(0, 300),
      entidad: (e.entidad ?? '').slice(0, 200),
      referencia_bases: (e.referenciaBases ?? '').slice(0, 300),
      bases_nombre: null,
    } as never)
    .select('id')
    .single();
  if (error || !pliego) return NextResponse.json({ error: 'insert_failed', detail: error?.message }, { status: 500 });
  const id = (pliego as { id: string }).id;

  // En la absolución cada fila dice de quién es; el Word lo trae una sola vez, arriba.
  const filas = leido.filas.map((f) => filaParaGuardar(id, { ...f, participante: f.participante || (cara === 'absolucion' ? e.participante : '') }));
  const { error: errorFilas } = await supabase.from('entradas_consulta').insert(filas as never);
  if (errorFilas) {
    // Sin sus filas el pliego no sirve: se quita para no dejarlo a medias.
    await supabase.from('pliegos_consultas').delete().eq('id', id).eq('user_id', user.id);
    return NextResponse.json({ error: 'insert_failed', detail: errorFilas.message }, { status: 500 });
  }

  const subido = datos?.get('archivo');
  if (subido instanceof File) await guardarOriginal(supabase, carpetaDelPliego(user.id, id), subido);
  return NextResponse.json({ id, filas: filas.length, avisos: leido.avisos });
}
