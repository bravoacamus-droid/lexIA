import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { BUCKET_DE_SUBIDAS } from '@/lib/archivos/borrar-subidas';
import { originalesDe, pesoDelOriginal } from '@/lib/archivos/originales';
import { subidoEn, venceEn } from '@/lib/archivos/plazo-originales';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const Pedido = z.object({
  de: z.enum(['evaluacion', 'expediente', 'pliego', 'requerimiento']),
  id: z.string().uuid(),
  n: z.coerce.number().int().min(0).max(500).optional(),
});

/** El enlace de descarga vale lo justo para que empiece la descarga. */
const VIGENCIA_S = 300;

/**
 * GET ?de=&id= — los archivos originales que se subieron y hasta cuándo están
 * (César, 28/12/2026). Con `n`, los enlaces para bajar ese archivo: varios si
 * el PDF se subió partido; el navegador lo vuelve a unir.
 */
export async function GET(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = Pedido.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!p.success) return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
  const { de, id, n } = p.data;
  const admin = createAdminClient();
  const originales = await originalesDe(supabase, admin, user.id, de, id);
  if (!originales) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  if (n !== undefined) {
    const o = originales[n];
    if (!o) return NextResponse.json({ error: 'not_found', detail: 'Ese archivo ya no está.' }, { status: 404 });
    const enlaces = await Promise.all(o.rutas.map((r) => admin.storage.from(BUCKET_DE_SUBIDAS).createSignedUrl(r, VIGENCIA_S, { download: o.nombre })));
    if (enlaces.some((e) => e.error || !e.data)) {
      return NextResponse.json({ error: 'not_found', detail: 'El archivo ya se borró: se guardan 30 días.' }, { status: 404 });
    }
    return NextResponse.json({ nombre: o.nombre, enlaces: enlaces.map((e) => e.data!.signedUrl) });
  }

  const ahora = Date.now();
  const pesos = await Promise.all(originales.map((o) => pesoDelOriginal(admin, o)));
  const archivos = originales
    .map((o, i) => ({ n: i, nombre: o.nombre, peso: pesos[i], vence: venceEn(subidoEn(o.rutas[0]) ?? ahora) }))
    .filter((a) => a.peso !== null && a.vence > ahora);
  return NextResponse.json({ archivos, hubo: originales.length > 0 });
}
