/**
 * Descargar el acta de evaluación en Word.
 *
 * Se rehace desde los datos guardados en vez de guardar el .docx: si
 * mañana cambia una tabla del modelo, las actas viejas salen con el
 * modelo nuevo sin migrar nada. Y se compone desde sus piezas, con el
 * formato del modelo de César (`documentos/word.ts`), no desde el
 * Markdown guardado: con él se perdían las celdas combinadas, los anexos
 * apaisados y el cuadro de firmas.
 */
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { actaADocx, type DatosActa } from '@/lib/evaluacion/acta';
import { complementoADocx, NOMBRE_DEL_DOCUMENTO, type DocumentoDeLaEvaluacion } from '@/lib/evaluacion/acta-complementos';
import { nombreDeArchivo, cabeceraDescarga } from '@/lib/descargas/nombre-archivo';
import type { LecturaBases } from '@/lib/evaluacion/motor';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import type { EtapasFinales } from '@/lib/evaluacion/economica';
import type { DatosDelExpediente } from '@/lib/evaluacion/expediente';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `?documento=anexos` o `?documento=reporte`: los otros dos documentos de
 * la evaluación (César, doc 27, 21/12/2026). Sin él, el acta oficial.
 */
export async function GET(req: Request, ctx: { params: { id: string } }) {
  const pedido = new URL(req.url).searchParams.get('documento');
  const documento: DocumentoDeLaEvaluacion = pedido === 'anexos' || pedido === 'reporte' ? pedido : 'acta';
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data } = await supabase
    .from('evaluations')
    .select('user_id, title, result')
    .eq('id', ctx.params.id)
    .maybeSingle();

  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const fila = data as {
    user_id: string;
    title: string | null;
    result: { bases?: LecturaBases; postores?: ResultadoPostor[]; finales?: EtapasFinales; rondas?: DatosActa['rondas']; expediente?: DatosDelExpediente | null } | null;
  };
  if (fila.user_id !== user.id) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const guardado = fila.result;
  if (!guardado?.bases || !guardado.postores) {
    return NextResponse.json(
      { error: 'sin_resultado', detail: 'Esta evaluación todavía no tiene resultado por etapas.' },
      { status: 409 },
    );
  }

  const denominacion = guardado.bases.procedimiento?.denominacion ?? fila.title ?? 'Procedimiento';
  const datos: DatosActa = {
    bases: guardado.bases,
    postores: guardado.postores,
    finales: guardado.finales,
    rondas: guardado.rondas,
    expediente: guardado.expediente,
  };
  const buffer = documento === 'acta' ? await actaADocx(datos) : await complementoADocx(datos, documento);

  const nombre = `${nombreDeArchivo(`${NOMBRE_DEL_DOCUMENTO[documento]} — ${denominacion}`, NOMBRE_DEL_DOCUMENTO[documento])}.docx`;
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': cabeceraDescarga(nombre),
    },
  });
}
