/**
 * PATCH /api/evaluations/[id]/bases/hallazgos/[hid] — «Editar propuesta».
 *   Cuerpo: { campos: Partial<CamposEditablesDeBases> }
 *   Un hallazgo de la IA guarda su edición aparte (el original queda); uno
 *   añadido por el usuario se cambia. Respuesta: { ok: true }.
 *
 * DELETE — borra lo añadido por el usuario, o la edición de un hallazgo de
 *   la IA (vuelve al original). Respuesta: { ok: true }.
 *
 * Con service role después de comprobar el dueño, y con el sello de
 * `guardar` para no pisar otro guardado.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/server';
import { cargarEvaluacionDeBases } from '@/lib/evaluacion/bases/cargar';
import { aplicarBorrado, aplicarEdicion } from '@/lib/evaluacion/bases/del-usuario';
import { CamposParcialesZ } from '@/lib/evaluacion/bases/esquemas-del-usuario';
import { guardar, type ResultadoConObservaciones } from '@/lib/evaluacion/requerimiento/guardar-observaciones';
import type { ResultadoBases } from '@/lib/evaluacion/bases/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const Hid = z.string().regex(/^[\w.-]{1,120}$/);
const Cuerpo = z.object({ campos: CamposParcialesZ });

const comoResultado = (r: ResultadoBases | null) => (r ? { resultado: r as unknown as ResultadoConObservaciones, salida: true } : null);

export async function PATCH(req: Request, ctx: { params: { id: string; hid: string } }) {
  if (!Hid.safeParse(ctx.params.hid).success) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const c = await cargarEvaluacionDeBases(ctx.params.id);
  if ('error' in c) return c.error;
  const p = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!p.success) {
    return NextResponse.json({ error: 'invalid_payload', message: 'Revisa los datos.', detail: p.error.flatten() }, { status: 400 });
  }
  if (Object.keys(p.data.campos).length === 0) {
    return NextResponse.json({ error: 'sin_cambios', message: 'No hay cambios que guardar.' }, { status: 400 });
  }
  const r = await guardar(createAdminClient(), c.ev.id, (actual) =>
    comoResultado(aplicarEdicion(actual as unknown as ResultadoBases, ctx.params.hid, p.data.campos)),
  );
  if (!r.ok) {
    return r.motivo === 'no_aplica'
      ? NextResponse.json({ error: 'no_existe', message: 'Ese hallazgo no existe en la evaluación.' }, { status: 404 })
      : NextResponse.json({ error: r.motivo, message: 'No se pudo guardar. Vuelve a intentarlo.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: { id: string; hid: string } }) {
  if (!Hid.safeParse(ctx.params.hid).success) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const c = await cargarEvaluacionDeBases(ctx.params.id);
  if ('error' in c) return c.error;
  const r = await guardar(createAdminClient(), c.ev.id, (actual) => comoResultado(aplicarBorrado(actual as unknown as ResultadoBases, ctx.params.hid)));
  if (!r.ok) {
    return r.motivo === 'no_aplica'
      ? NextResponse.json({ error: 'no_existe', message: 'No hay nada que borrar con ese id.' }, { status: 404 })
      : NextResponse.json({ error: r.motivo, message: 'No se pudo borrar. Vuelve a intentarlo.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
