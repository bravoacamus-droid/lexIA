/**
 * POST /api/evaluations/[id]/bases/propias — «Añadir consulta» en la
 * evaluación de bases.
 *
 * Cuerpo: { hallazgo: DatosDePropia }  Respuesta: { hallazgo: HallazgoBases }
 *
 * Se guarda en `result.propias` con service role, después de comprobar el
 * dueño (`cargarEvaluacionDeBases`), con el sello de `guardar` para no
 * pisar otro guardado.
 */
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/server';
import { cargarEvaluacionDeBases } from '@/lib/evaluacion/bases/cargar';
import { aplicarPropiaNueva, crearPropia, type DatosDePropia } from '@/lib/evaluacion/bases/del-usuario';
import { PropiaZ } from '@/lib/evaluacion/bases/esquemas-del-usuario';
import { guardar, type ResultadoConObservaciones } from '@/lib/evaluacion/requerimiento/guardar-observaciones';
import type { HallazgoBases, ResultadoBases } from '@/lib/evaluacion/bases/tipos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const TOPE_PROPIAS = 200;
const Cuerpo = z.object({ hallazgo: PropiaZ });

export async function POST(req: Request, ctx: { params: { id: string } }) {
  const c = await cargarEvaluacionDeBases(ctx.params.id);
  if ('error' in c) return c.error;
  const p = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!p.success) {
    return NextResponse.json({ error: 'invalid_payload', message: 'Revisa los datos de la consulta.', detail: p.error.flatten() }, { status: 400 });
  }
  const propia = crearPropia(p.data.hallazgo as DatosDePropia, `propia_${randomUUID().slice(0, 12)}`);
  const r = await guardar<HallazgoBases>(createAdminClient(), c.ev.id, (actual) => {
    const res = actual as unknown as ResultadoBases;
    if ((res.propias?.length ?? 0) >= TOPE_PROPIAS) return null;
    return { resultado: aplicarPropiaNueva(res, propia) as unknown as ResultadoConObservaciones, salida: propia };
  });
  if (!r.ok) {
    return NextResponse.json(
      {
        error: r.motivo,
        message:
          r.motivo === 'no_aplica'
            ? `Llegaste al máximo de ${TOPE_PROPIAS} consultas añadidas en esta evaluación.`
            : 'No se pudo guardar. Vuelve a intentarlo.',
      },
      { status: r.motivo === 'no_aplica' ? 409 : 500 },
    );
  }
  return NextResponse.json({ hallazgo: r.salida });
}
