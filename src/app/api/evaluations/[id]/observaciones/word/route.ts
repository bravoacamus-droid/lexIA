/**
 * POST /api/evaluations/[id]/observaciones/word
 *
 * El Word con SOLO las observaciones seleccionadas (reunión con César del
 * 27/11/2026): las de la IA con lo que el usuario editó y las que añadió a
 * mano, en el orden en que llegan los ids. Forma del pliego de César
 * (`informe-observaciones.ts`). No cobra.
 *
 * Cuerpo: { ids: string[], caratula?: CaratulaDelWord }
 * Respuesta: el .docx.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cabeceraDescarga, nombreDeArchivo } from '@/lib/descargas/nombre-archivo';
import { cargarEvaluacionDeRequerimiento } from '@/lib/evaluacion/requerimiento/cargar';
import { elegidasParaElWord } from '@/lib/evaluacion/requerimiento/elegidas';
import { CaratulaZ } from '@/lib/evaluacion/requerimiento/esquemas';
import { observacionesADocx } from '@/lib/evaluacion/requerimiento/informe-observaciones';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const Cuerpo = z.object({
  ids: z.array(z.string().regex(/^[\w-]{1,100}$/)).min(1).max(300),
  caratula: CaratulaZ.optional(),
});

export async function POST(req: Request, ctx: { params: { id: string } }) {
  const c = await cargarEvaluacionDeRequerimiento(ctx.params.id);
  if ('error' in c) return c.error;
  const p = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'invalid_payload', message: 'Selecciona al menos una observación.' }, { status: 400 });

  const { observaciones, denominacion, paginasEstimadas } = await elegidasParaElWord(c.ev, p.data.ids);
  // Ninguna de las elegidas se queda fuera en silencio (César, doc 32, §10).
  if (observaciones.length < new Set(p.data.ids).size) {
    return NextResponse.json({ error: 'sin_seleccion', message: 'Alguna de las observaciones elegidas ya no existe. Actualiza la página y vuelve a elegirlas.' }, { status: 409 });
  }

  const buffer = await observacionesADocx({ denominacion, observaciones, caratula: p.data.caratula, paginasEstimadas });
  const nombre = `${nombreDeArchivo(`Observaciones — ${denominacion}`, 'Observaciones al requerimiento', 80)}.docx`;
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': cabeceraDescarga(nombre),
    },
  });
}
