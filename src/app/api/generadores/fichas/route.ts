import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { consultarFuentes } from '@/lib/generadores/fichas/consultar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const Body = z.object({
  items: z
    .array(z.object({ id: z.string().min(1).max(40), nombre: z.string().trim().min(3).max(400), cubso: z.string().max(40).optional() }))
    .min(1)
    .max(10),
});

/**
 * POST /api/generadores/fichas — busca cada ítem en las fuentes oficiales.
 *
 * No cobra ni usa IA: son consultas a páginas públicas de Perú Compras, y la
 * verificación va antes de crear (y pagar) el requerimiento. Los ítems van
 * de dos en dos para no cargar el portal.
 */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_payload', detail: 'Escribe el nombre de cada ítem.' }, { status: 400 });
  }

  const resultados: Record<string, Awaited<ReturnType<typeof consultarFuentes>>> = {};
  const { items } = parsed.data;
  for (let i = 0; i < items.length; i += 2) {
    await Promise.all(
      items.slice(i, i + 2).map(async (it) => {
        resultados[it.id] = await consultarFuentes(it);
      }),
    );
  }
  return NextResponse.json({ resultados });
}
