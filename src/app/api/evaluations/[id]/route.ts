import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { eliminarEvaluacion } from '@/lib/evaluacion/papelera';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('evaluations')
    .select(
      // El progreso completo lleva los textos leídos; a la pantalla solo
      // le hace falta su resumen.
      'id, title, status, bases_file_path, offer_files, result, created_at, completed_at, user_id, resumen:progreso->resumen',
    )
    .eq('id', ctx.params.id)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const evalRow = data as { user_id: string };
  if (evalRow.user_id !== user.id) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  return NextResponse.json({ evaluation: data });
}

/**
 * Eliminar: mueve a la papelera la evaluación que tiene resultado y borra
 * la que no. Con `?definitivo=1` borra para siempre una de la papelera.
 */
export async function DELETE(req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const definitivo = new URL(req.url).searchParams.get('definitivo') === '1';
  const r = await eliminarEvaluacion(createAdminClient(), user.id, ctx.params.id, { definitivo });
  if (r.estado === 'error') return NextResponse.json({ error: r.detalle }, { status: 500 });
  if (r.estado === 'no_encontrada') return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (r.estado === 'no_esta_en_papelera') return NextResponse.json({ error: r.estado }, { status: 409 });
  return NextResponse.json({ ok: true, papelera: r.estado === 'papelera' });
}
