/**
 * Cómo queda el expediente de ejemplo con lo que se registra en él
 * (`lib/evaluacion/ejemplo-interactivo.ts`). No lee ni escribe en la base,
 * no llama a la IA y no cobra créditos.
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { ActuacionRechazada } from '@/lib/evaluacion/actuaciones';
import { ejemploCon, EsquemaPaso } from '@/lib/evaluacion/ejemplo-interactivo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const Cuerpo = z.object({ pasos: z.array(EsquemaPaso).min(1).max(100) });

export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const cuerpo = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!cuerpo.success) return NextResponse.json({ error: 'datos_invalidos', detail: 'Revisa los datos escritos.' }, { status: 400 });
  try {
    return NextResponse.json({ resultado: ejemploCon(cuerpo.data.pasos) });
  } catch (e) {
    if (e instanceof ActuacionRechazada) return NextResponse.json({ error: 'no_corresponde', detail: e.message }, { status: 409 });
    throw e;
  }
}
