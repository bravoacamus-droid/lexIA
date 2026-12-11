import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { restaurarEvaluacion } from '@/lib/evaluacion/papelera';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Saca una evaluación de la papelera. */
export async function POST(_req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const restaurada = await restaurarEvaluacion(createAdminClient(), user.id, ctx.params.id);
    if (!restaurada) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
