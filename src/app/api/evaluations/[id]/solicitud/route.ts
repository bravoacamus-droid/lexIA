/**
 * Descarga en Word la solicitud a un postor: `?tipo=composicion` (oferta por
 * debajo de la cuantía) o `?tipo=reduccion` (oferta que la supera), con
 * `&postor=`. Se arma desde el resultado guardado (`solicitudes.ts`).
 */
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cabeceraDescarga, nombreDeArchivo } from '@/lib/descargas/nombre-archivo';
import type { ResultadoDelExpediente } from '@/lib/evaluacion/actuaciones';
import { solicitudADocx } from '@/lib/evaluacion/solicitudes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const tipo = q.get('tipo');
  if (tipo !== 'composicion' && tipo !== 'reduccion') return NextResponse.json({ error: 'tipo_invalido' }, { status: 400 });

  const { data } = await supabase.from('evaluations').select('result').eq('id', ctx.params.id).eq('user_id', user.id).is('eliminada_en', null).maybeSingle();
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const r = (data as unknown as { result: Partial<ResultadoDelExpediente> | null }).result;
  const postor = r?.postores?.find((p) => p.postor === q.get('postor'));
  if (!r?.bases || !postor) return NextResponse.json({ error: 'postor_desconocido' }, { status: 404 });
  const corresponde = tipo === 'reduccion' ? r.finales?.negociacion?.postor === postor.postor : r.finales?.rechazo.some((x) => x.postor === postor.postor);
  if (!corresponde) return NextResponse.json({ error: 'no_corresponde', detail: 'Esa solicitud no corresponde a este postor.' }, { status: 409 });

  const buffer = await solicitudADocx({ tipo, bases: r.bases, postor, finales: r.finales, expediente: r.expediente });
  const titulo = tipo === 'composicion' ? 'Solicitud de composición de la oferta' : 'Solicitud de reducción de la oferta';
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': cabeceraDescarga(`${nombreDeArchivo(`${titulo} — ${postor.postor}`, titulo)}.docx`),
    },
  });
}
