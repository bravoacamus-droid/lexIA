import { NextResponse } from 'next/server';
import { z } from 'zod';
import { estadoDelExpediente, sesion } from '@/lib/ejecucion/api';
import { FINALIDADES } from '@/lib/ejecucion/catalogo';
import { PREGUNTA_DE_LA_RESPUESTA, RESPUESTA_DESTINATARIO, RESPUESTA_FINALIDAD, RESPUESTA_PRECISIONES, type Respuesta } from '@/lib/ejecucion/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * «Datos del caso» del prototipo de César (21/12/2026): los hechos y la
 * decisión solicitada (el pedido), las precisiones técnicas y el
 * destinatario. Solo guarda: no cobra ni vuelve a diagnosticar. La
 * pantalla llama después a `analizar` si el usuario lo pide.
 *
 * Las precisiones y el destinatario van como respuestas del usuario: así
 * llegan al diagnóstico y a la redacción como declaraciones suyas.
 */
const Cuerpo = z.object({
  pedido: z.string().trim().min(3).max(6000).optional(),
  precisiones: z.string().trim().max(4000).optional(),
  destinatario: z.string().trim().max(300).optional(),
  finalidad: z.enum(['proyecto', 'simulacion', 'preventivo']).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string; aid: string } }) {
  const s = await sesion();
  if ('error' in s) return s.error;
  const p = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });

  // RLS: una actuación ajena no se lee, y llega como inexistente.
  const { data: act } = await s.supabase
    .from('expediente_actuaciones')
    .select('respuestas')
    .eq('id', params.aid)
    .eq('expediente_id', params.id)
    .maybeSingle();
  if (!act) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  let respuestas = ((act as { respuestas: Respuesta[] | null }).respuestas ?? []) as Respuesta[];
  const poner = (id: string, valor: string | undefined) => {
    if (valor === undefined) return;
    respuestas = respuestas.filter((r) => r.preguntaId !== id);
    // Vacío es borrar: «si desconoces el dato», el diagnóstico lo marca pendiente.
    if (valor) respuestas.push({ preguntaId: id, pregunta: PREGUNTA_DE_LA_RESPUESTA[id], respuesta: valor, fecha: new Date().toISOString() });
  };
  poner(RESPUESTA_PRECISIONES, p.data.precisiones);
  poner(RESPUESTA_DESTINATARIO, p.data.destinatario);
  if (p.data.finalidad) poner(RESPUESTA_FINALIDAD, FINALIDADES[p.data.finalidad].nombre);

  const cambios: Record<string, unknown> = { respuestas, updated_at: new Date().toISOString() };
  if (p.data.pedido !== undefined) cambios.pedido = p.data.pedido;
  const { error } = await s.supabase.from('expediente_actuaciones').update(cambios).eq('id', params.aid).eq('expediente_id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(await estadoDelExpediente(s.supabase, params.id));
}
