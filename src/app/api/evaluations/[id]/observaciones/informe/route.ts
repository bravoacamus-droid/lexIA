/**
 * POST /api/evaluations/[id]/observaciones/informe
 *
 * El proyecto de informe de la DEC a su jefe inmediato superior, con el
 * Anexo N.° 1 (César, documento 24, 14/12/2026). No cobra ni guarda los
 * datos del informe.
 *
 * Cuerpo: { ids: string[], datos?: DatosDelInforme }
 * Respuesta: el .docx.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cabeceraDescarga, nombreDeArchivo } from '@/lib/descargas/nombre-archivo';
import { cargarEvaluacionDeRequerimiento } from '@/lib/evaluacion/requerimiento/cargar';
import { elegidasParaElWord } from '@/lib/evaluacion/requerimiento/elegidas';
import { DatosDelInformeZ } from '@/lib/evaluacion/requerimiento/esquemas';
import { informeADocx } from '@/lib/evaluacion/requerimiento/informe-de-la-dec';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const Cuerpo = z.object({
  ids: z.array(z.string().regex(/^[\w-]{1,100}$/)).min(1).max(300),
  datos: DatosDelInformeZ.optional(),
});

export async function POST(req: Request, ctx: { params: { id: string } }) {
  const c = await cargarEvaluacionDeRequerimiento(ctx.params.id);
  if ('error' in c) return c.error;
  const p = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'invalid_payload', message: 'Revisa los datos del informe.' }, { status: 400 });

  const { observaciones, denominacion, paginasEstimadas } = await elegidasParaElWord(c.ev, p.data.ids);
  // Ninguna de las elegidas se queda fuera en silencio (César, doc 32, §10).
  if (observaciones.length < new Set(p.data.ids).size) {
    return NextResponse.json({ error: 'sin_seleccion', message: 'Alguna de las observaciones elegidas ya no existe. Actualiza la página y vuelve a elegirlas.' }, { status: 409 });
  }
  const buffer = await informeADocx({
    denominacion,
    tipoDeDocumento: c.ev.result.tipo_documento,
    objeto: c.ev.objeto_contratacion,
    observaciones,
    datos: p.data.datos,
    paginasEstimadas,
  });
  const nombre = `${nombreDeArchivo(`Proyecto de informe — ${denominacion}`, 'Proyecto de informe', 80)}.docx`;
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': cabeceraDescarga(nombre),
    },
  });
}
