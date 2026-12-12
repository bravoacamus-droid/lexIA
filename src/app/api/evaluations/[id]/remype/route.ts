/**
 * Registra lo que el comité vio en el portal del REMYPE y rehace la
 * bonificación del 5 %, los puntajes, la prelación y el acta (César,
 * «Consideraciones para bonificaciones», 11/12/2026).
 *
 * El portal exige un código de seguridad en cada consulta: la hace una
 * persona. No llama a la IA y no cobra créditos.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { construirActa, type DatosActa } from '@/lib/evaluacion/acta';
import type { EtapasFinales } from '@/lib/evaluacion/economica';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';
import { recalcular } from '@/lib/evaluacion/impedimento';
import { basesDelExpediente, type DatosDelExpediente } from '@/lib/evaluacion/expediente';
import type { LecturaBases } from '@/lib/evaluacion/motor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const Cuerpo = z.object({
  postor: z.string().min(1).max(400),
  /** null: borra lo registrado. */
  sujetos: z.array(z.object({ nombre: z.string().min(1).max(400), acreditado: z.boolean() })).min(1).max(20).nullable(),
});

export async function POST(req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const cuerpo = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!cuerpo.success) return NextResponse.json({ error: 'datos_invalidos' }, { status: 400 });

  const admin = createAdminClient();
  const { data } = await admin.from('evaluations').select('status, result').eq('id', ctx.params.id).eq('user_id', user.id).is('eliminada_en', null).maybeSingle();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const ev = data as unknown as {
    status: string;
    result: { version?: string; bases?: LecturaBases; postores?: ResultadoPostor[]; finales?: EtapasFinales; rondas?: DatosActa['rondas']; expediente?: DatosDelExpediente | null } | null;
  };
  const previo = ev.result;
  if (ev.status !== 'done' || previo?.version !== 'etapas-1' || !previo.postores || !previo.bases) {
    return NextResponse.json({ error: 'sin_resultado', detail: 'La evaluación todavía no tiene resultado.' }, { status: 409 });
  }

  const { postor, sujetos } = cuerpo.data;
  const p = previo.postores.find((x) => x.postor === postor);
  if (!p?.bonificacion?.mype) return NextResponse.json({ error: 'sin_solicitud', detail: 'Ese postor no solicitó la bonificación MYPE.' }, { status: 409 });
  // En consorcio hace falta el dato de todos: el 5 % es solo si todos son MYPE.
  const nombres = p.consorcio?.length ? p.consorcio.map((c) => c.nombre) : [p.postor];
  if (sujetos && (sujetos.length !== nombres.length || nombres.some((n) => !sujetos.some((s) => s.nombre === n)))) {
    return NextResponse.json({ error: 'faltan_integrantes', detail: 'Registra el resultado de cada integrante del consorcio.' }, { status: 400 });
  }

  const postores = previo.postores.map((x) => (x.postor === postor ? { ...x, remype: sujetos ? { fecha: new Date().toISOString(), sujetos } : undefined } : x));
  const bases = basesDelExpediente(previo.bases, previo.expediente);
  const finales = recalcular(postores, bases, previo.finales);
  const acta = construirActa({ bases, postores, finales, rondas: previo.rondas, expediente: previo.expediente });
  const { data: guardada, error } = await admin
    .from('evaluations')
    .update({ result: { ...previo, postores, finales, acta } } as never)
    .eq('id', ctx.params.id)
    .eq('user_id', user.id)
    .eq('status', 'done')
    .select('id');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!guardada?.length) return NextResponse.json({ error: 'en_curso', detail: 'La evaluación se está actualizando. Inténtalo al terminar.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}
