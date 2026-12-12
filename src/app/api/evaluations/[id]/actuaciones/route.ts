/**
 * Registra lo que decide o gestiona quien evalúa después del análisis
 * (`lib/evaluacion/actuaciones.ts`) y guarda el resultado recalculado.
 * Prototipo de César, 12/12/2026. No llama a la IA y no cobra créditos.
 */
import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { ActuacionRechazada, aplicarActuacion, EsquemaActuacion, type ResultadoDelExpediente } from '@/lib/evaluacion/actuaciones';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const cuerpo = EsquemaActuacion.safeParse(await req.json().catch(() => null));
  if (!cuerpo.success) return NextResponse.json({ error: 'datos_invalidos', issues: cuerpo.error.issues }, { status: 400 });

  const admin = createAdminClient();
  const { data } = await admin
    .from('evaluations')
    .select('status, result, bases:textos->>bases')
    .eq('id', ctx.params.id)
    .eq('user_id', user.id)
    .is('eliminada_en', null)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const ev = data as unknown as { status: string; result: Partial<ResultadoDelExpediente> | null; bases: string | null };
  const previo = ev.result;
  if (ev.status !== 'done' || previo?.version !== 'etapas-1' || !previo.postores || !previo.bases) {
    return NextResponse.json({ error: 'sin_resultado', detail: 'La evaluación todavía no tiene resultado.' }, { status: 409 });
  }

  let result: ResultadoDelExpediente;
  try {
    result = aplicarActuacion(previo as ResultadoDelExpediente, cuerpo.data, new Date(), ev.bases);
  } catch (e) {
    if (e instanceof ActuacionRechazada) return NextResponse.json({ error: 'no_corresponde', detail: e.message }, { status: 409 });
    throw e;
  }
  // El texto leído de cada oferta se busca por el nombre del postor (la
  // consulta al OECE saca de ahí el RUC): si se corrige, también ahí.
  let textos: unknown;
  if (cuerpo.data.accion === 'identificacion' && cuerpo.data.nombre !== cuerpo.data.postor) {
    const { postor, nombre } = cuerpo.data;
    const { data: t } = await admin.from('evaluations').select('textos').eq('id', ctx.params.id).eq('user_id', user.id).maybeSingle();
    const leidos = (t as unknown as { textos: { ofertas?: Array<{ postor: string | null }> } | null } | null)?.textos;
    if (leidos?.ofertas) textos = { ...leidos, ofertas: leidos.ofertas.map((o) => (o.postor === postor ? { ...o, postor: nombre } : o)) };
    for (const lista of ['transcritas', 'tomos'] as const) {
      const previa = result[lista];
      if (Array.isArray(previa)) result[lista] = previa.map((x) => (x === postor ? nombre : x && typeof x === 'object' && (x as { postor?: string }).postor === postor ? { ...x, postor: nombre } : x));
    }
  }
  // Solo si sigue terminada: una segunda evaluación en curso guarda la suya.
  const { data: guardada, error } = await admin
    .from('evaluations')
    .update({ result, ...(textos ? { textos } : {}) } as never)
    .eq('id', ctx.params.id)
    .eq('user_id', user.id)
    .eq('status', 'done')
    .select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!guardada?.length) return NextResponse.json({ error: 'en_curso', detail: 'La evaluación se está actualizando. Inténtalo al terminar.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
